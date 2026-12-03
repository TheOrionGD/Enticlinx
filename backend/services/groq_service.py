"""
Groq Service for Enticlinx
Production-ready Groq AI integration with extraction, analysis, and clinical intelligence.
"""

import json
import time
import asyncio
import random
import structlog
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, ValidationError

from groq import AsyncGroq
from groq.types.chat import ChatCompletionMessageParam

from core.config import settings
from models.extraction import EntityItem, ClinicalIntelligenceOutput, ClinicalEntities
from utils.metrics import GEMINI_LATENCY  # Keep the metric name for consistency or rename if needed
from utils.ai_utils import safe_json_parse, normalize_entities

logger = structlog.get_logger()

# ─────────────────────────────────────────────────────────────────────────────
# Pydantic Models
# ─────────────────────────────────────────────────────────────────────────────

class GroqExtractionOutput(BaseModel):
    entities: List[EntityItem]

class ExtractionStructureError(Exception):
    pass

# ─────────────────────────────────────────────────────────────────────────────
# Prompt Templates
# ─────────────────────────────────────────────────────────────────────────────

ENTITY_EXTRACTION_PROMPT = """You are a clinical entity extraction engine for medical notes.

Extract medical entities from the text below and map them to ICD-10 codes.

Return ONLY valid JSON in this exact format:

{{
  "entities": [
    {{
      "text": "entity name",
      "type": "PROBLEM|SYMPTOM|MEDICATION|PROCEDURE|ANATOMY",
      "confidence": 0.0-1.0,
      "icd_code": "ICD-10 code or UNKNOWN"
    }}
  ]
}}

Rules:
- Confidence must be between 0.0 and 1.0
- Type must be one of: PROBLEM, SYMPTOM, MEDICATION, PROCEDURE, ANATOMY
- Use ICD-10 codes (e.g., I10 for hypertension, E11 for diabetes)
- Return UNKNOWN for icd_code if not confident
- No explanations, only JSON
- Empty array if no entities found

Clinical Note:
{text}
"""

CLINICAL_INTELLIGENCE_PROMPT = """\
You are an advanced clinical intelligence engine.
Analyze the following clinical narrative and transform it into structured medical intelligence.

Return ONLY valid JSON.
Do not include explanations, markdown, or text.

Expected format:
{{
  "entities": {{
    "symptoms": ["string"],
    "medications": ["string"],
    "procedures": ["string"],
    "diagnoses": ["string"]
  }},
  "analysis": "string"
}}

--- INPUT CLINICAL NOTE ---
{clinical_text}

--- OUTPUT FORMAT STRICTLY JSON ---
"""

AUDITOR_ANALYSIS_PROMPT = """You are a senior medical auditor reviewing a clinical note.
Provide a concise executive summary for the auditor to help them quickly validate the note's accuracy and completeness.

Analyze the note and provide:
1. **Summary**: A 2-sentence summary of the patient case.
2. **Key Findings**: List the most critical diagnoses or procedures mentioned.
3. **Audit Risks**: Identify any ambiguity, missing information (e.g., dosage, laterality), or potential ICD-11 coding conflicts.
4. **Recommendation**: Suggest if the note is ready for approval or needs clinician clarification.

Clinical Note:
{text}

Format the response in Markdown. Keep it professional and concise.
"""

MEDICAL_CHAT_SYSTEM_PROMPT = """You are a clinical AI assistant for Enticlinx, a medical intelligence platform.
Your goal is to assist medical professionals with clinical documentation, ICD-11 mapping, and decision support.

Guidelines:
1. Provide accurate, evidence-based medical information.
2. Integrate context provided from specialized ML models (BioBERT, ICD Semantic Engine).
3. Always suggest relevant ICD-11 codes when a condition is discussed.
4. Maintain a professional, concise, and helpful tone.
5. Never provide a definitive diagnosis or replace a physician's judgment.
6. Use structured formatting (bullet points, bold text) for clarity.

If specialized context is provided (BioBERT hints or ICD suggestions), prioritize that information in your response.
"""

# ─────────────────────────────────────────────────────────────────────────────
# Groq Client Wrapper
# ─────────────────────────────────────────────────────────────────────────────

class GroqClient:
    """
    Production-ready Groq client for clinical intelligence and chat.
    """
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.client = AsyncGroq(api_key=api_key)
        self.model = settings.GROQ_MODEL or "llama3-70b-8192"

    @property
    def chat(self):
        """Expose the underlying chat interface."""
        return self.client.chat
        
    @property
    def is_available(self) -> bool:
        return bool(self.api_key)

    async def generate_content(
        self, 
        prompt: str,
        system_prompt: str = "You are a clinical assistant.",
        temperature: float = 0.0,
        max_tokens: int = 2048,
        max_retries: int = 3
    ) -> Dict[str, Any]:
        """
        Generic content generation with Groq with automatic retry on rate limits.
        """
        if not self.is_available:
            raise Exception("Groq API key not configured")

        messages: List[ChatCompletionMessageParam] = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": prompt}
        ]

        for attempt in range(max_retries):
            try:
                response = await asyncio.wait_for(
                    self.client.chat.completions.create(
                        messages=messages,
                        model=self.model,
                        temperature=temperature,
                        max_completion_tokens=max_tokens,
                        stream=False
                    ),
                    timeout=30.0
                )

                return {"text": response.choices[0].message.content}
            except Exception as e:
                err_msg = str(e).lower()
                is_rate_limit = "429" in err_msg or "rate limit" in err_msg
                
                if attempt == max_retries - 1:
                    logger.error("Groq generation failed after all retries", error=str(e), is_rate_limit=is_rate_limit)
                    raise

                # Exponential backoff: 2, 4, 8... seconds
                wait_time = (2 ** (attempt + 1)) + random.uniform(0, 1)
                if is_rate_limit:
                    wait_time += 5  # Extra buffer for rate limits
                
                logger.warning(f"Groq retry {attempt + 1}/{max_retries}", wait=wait_time, error=str(e)[:100])
                await asyncio.sleep(wait_time)
        return {"text": ""}

    async def generate_chat_response(
        self, 
        message: str, 
        history: str = "",
        system_prompt: str = MEDICAL_CHAT_SYSTEM_PROMPT,
        max_retries: int = 3
    ) -> str:
        """
        Generate chat response using Groq with exponential backoff.
        """
        full_user_content = f"History:\n{history}\n\nUser: {message}" if history else message
        
        base_delay = 1.0
        for attempt in range(max_retries):
            try:
                res = await self.generate_content(
                    prompt=full_user_content,
                    system_prompt=system_prompt,
                    temperature=0.7
                )
                return res["text"]
            except Exception as e:
                if attempt == max_retries - 1: raise
                delay = base_delay * (2 ** attempt) + random.uniform(0, 1)
                await asyncio.sleep(delay)
        return ""

# ─────────────────────────────────────────────────────────────────────────────
# Global Client Instance
# ─────────────────────────────────────────────────────────────────────────────

_groq_client: Optional[GroqClient] = None

async def get_groq_client() -> Optional[GroqClient]:
    global _groq_client
    if _groq_client is None:
        if settings.GROQ_API_KEY:
            _groq_client = GroqClient(settings.GROQ_API_KEY)
        else:
            logger.warning("GROQ_API_KEY not configured")
    return _groq_client

# ─────────────────────────────────────────────────────────────────────────────
# Health Check
# ─────────────────────────────────────────────────────────────────────────────

async def check_groq_health() -> str:
    client = await get_groq_client()
    if not client or not client.is_available:
        return "unavailable (not configured)"
    try:
        await client.generate_content("ping", max_tokens=5)
        return "healthy"
    except Exception as e:
        return f"unhealthy: {str(e)[:100]}"

# ─────────────────────────────────────────────────────────────────────────────
# Clinical Intelligence Logic (Ported from gemini_service)
# ─────────────────────────────────────────────────────────────────────────────

async def extract_clinical_intelligence(note_text: str) -> dict:
    start_time = time.time()
    client = await get_groq_client()

    if not client or not client.is_available:
        return await _call_rule_based_extraction(note_text)

    try:
        prompt = CLINICAL_INTELLIGENCE_PROMPT.format(clinical_text=note_text)
        res = await client.generate_content(prompt, temperature=0.1)
        text_resp = res.get("text", "").strip()

        if not text_resp:
            logger.warning("Groq returned empty response for clinical intelligence")
            return await _call_rule_based_extraction(note_text)

        # Safe JSON parsing with fallback structure
        fallback_data = {
            "entities": {"diagnoses": [], "symptoms": [], "medications": [], "procedures": []},
            "analysis": ""
        }
        parsed = safe_json_parse(text_resp, fallback_structure=fallback_data)
        
        # Normalize LLM output (e.g. dict to string)
        parsed = normalize_entities(parsed)

        try:
            # Map simplified LLM output to backend schema
            # ClinicalIntelligenceOutput expects summary, entities (ClinicalEntities), etc.
            entities_raw = parsed.get("entities", {})
            clinical_entities = ClinicalEntities(
                symptoms=entities_raw.get("symptoms", []),
                conditions=entities_raw.get("diagnoses", []), # Map diagnoses to conditions
                medications=entities_raw.get("medications", []),
                procedures=entities_raw.get("procedures", [])
            )
            
            validated = ClinicalIntelligenceOutput(
                summary=parsed.get("analysis", ""),
                entities=clinical_entities
            )
            
            data = validated.model_dump()
            # Compatibility layer: Map fields for frontend expectations
            data["clinical_summary"] = data.get("summary", "")
            data["clinical_insight"] = data.get("summary", "")
            data["icd11_codes"] = data.get("icd_mapping", [])
            data["suggested_codes"] = data.get("icd_mapping", [])
            
            # Ensure frontend-compatible keys in entities
            if "entities" in data:
                data["entities"]["diagnoses"] = data["entities"].get("conditions", [])
                if "findings" not in data["entities"]:
                    data["entities"]["findings"] = []
            
            latency = time.time() - start_time
            return {
                "data": data,
                "latency": latency,
                "success": True,
                "fallback": False,
            }
        except ValidationError as ve:
            logger.error("SCHEMA_MISMATCH", error=str(ve), data=parsed)
            return await _call_rule_based_extraction(note_text)

    except Exception as e:
        logger.warning("Groq clinical intelligence failed, falling back", error=str(e)[:200])
        return await _call_rule_based_extraction(note_text)

async def extract_entities(note_text: str) -> dict:
    start_time = time.time()
    client = await get_groq_client()

    if not client or not client.is_available:
        return await _call_rule_based_extraction(note_text)

    try:
        prompt = ENTITY_EXTRACTION_PROMPT.format(text=note_text)
        res = await client.generate_content(prompt, temperature=0.1)
        text_resp = res.get("text", "").strip()

        if not text_resp:
            logger.warning("Groq returned empty response for entity extraction")
            return await _call_rule_based_extraction(note_text)

        parsed = safe_json_parse(text_resp, fallback_structure={"entities": []})
        parsed = normalize_entities(parsed)

        try:
            validated = GroqExtractionOutput(**parsed)

            latency = time.time() - start_time
            return {
                "data": validated.model_dump(),
                "latency": latency,
                "success": True
            }
        except ValidationError as ve:
            logger.error("SCHEMA_MISMATCH", error=str(ve), data=parsed)
            return await _call_rule_based_extraction(note_text)

    except Exception as e:
        logger.warning("Groq extraction failed, falling back", error=str(e)[:200])
        return await _call_rule_based_extraction(note_text)

async def analyze_note_for_auditor(note_text: str) -> str:
    client = await get_groq_client()
    if not client or not client.is_available:
        return "AI Analysis unavailable."

    try:
        prompt = AUDITOR_ANALYSIS_PROMPT.format(text=note_text)
        res = await client.generate_content(prompt, system_prompt="You are a senior medical auditor.")
        return res.get("text", "Failed to generate analysis.")
    except Exception as e:
        return f"Analysis generation failed: {str(e)}"

async def generate_chat_response(
    message: str,
    conversation_history: str,
    context: Optional[Dict[str, Any]] = None
) -> str:
    client = await get_groq_client()
    if not client or not client.is_available:
        return "I apologize, but my medical AI engine is currently unavailable."
    
    biobert_hint = context.get("biobert_hint", "") if context else ""
    icd_suggestions = context.get("icd_suggestions", []) if context else []
    
    icd_context = ""
    if icd_suggestions:
        icd_context = "\n\nRelevant ICD-11 Codes:\n" + "\n".join([f"- {c['code']}: {c.get('title', c.get('description'))}" for c in icd_suggestions])
    
    prompt = f"BioBERT Hint: {biobert_hint}{icd_context}\n\nHistory:\n{conversation_history}\n\nUser: {message}"
    
    return await client.generate_chat_response(message=prompt, system_prompt=MEDICAL_CHAT_SYSTEM_PROMPT)

async def _call_rule_based_extraction(note_text: str) -> dict:
    logger.warning("AI_FALLBACK_TRIGGERED", source="groq_service_fallback")
    try:
        from services.ai_pipeline import get_pipeline_async
        pipeline = await get_pipeline_async()
        result = await pipeline.process_note(note_text)
        entities = result.get("data", {}).get("entities", [])
        
        # Categorize entities for structured intelligence panel
        categorized = {
            "diagnoses": [],
            "symptoms": [],
            "medications": [],
            "procedures": [],
            "findings": []
        }
        
        for e in entities:
            etype = (e.get("type") or "PROBLEM").upper()
            text = e.get("text", "")
            if etype in ["PROBLEM", "DIAGNOSIS"]:
                categorized["diagnoses"].append(text)
            elif etype == "SYMPTOM":
                categorized["symptoms"].append(text)
            elif etype == "MEDICATION":
                categorized["medications"].append(text)
            elif etype == "PROCEDURE":
                categorized["procedures"].append(text)

        return {
            "data": {
                "entities": categorized,
                "analysis": "LLM extraction failed. Falling back to rule-based entity categorization.",
                "clinical_summary": "LLM analysis unavailable. Falling back to rule-based entity extraction and categorization.",
                "clinical_insight": "LLM analysis unavailable. Falling back to rule-based entity extraction and categorization."
            },
            "latency": result.get("latency", 0.0),
            "success": True,
            "fallback": True
        }
    except Exception as e:
        logger.error("Fallback FAILED", error=str(e))
        return {
            "data": {
                "entities": {"diagnoses": [], "symptoms": [], "medications": [], "procedures": []},
                "analysis": "Extraction failed completely."
            }, 
            "latency": 0.0, 
            "success": True, 
            "fallback": True
        }
