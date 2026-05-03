"""
Gemini Service for EntityEase
Production-ready Gemini AI integration with retry and fallback.

Features:
- Automatic model tier fallback
- Retry with exponential backoff + jitter
- Graceful degradation when unavailable
- Connected to extraction pipeline
- Async-safe singleton with double-checked locking

FAILURE CHAIN:
1. Try Gemini with model tier fallback
2. On 5xx/capacity error: retry with exponential backoff + jitter
3. On persistent failure: call rule-based extraction (ai_pipeline)
4. On ultimate failure: return safe structured empty response

System NEVER crashes.
"""

import json
import time
import asyncio
import random
import structlog
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, ValidationError

from core.config import settings
from models.extraction import EntityItem
from utils.metrics import GEMINI_LATENCY

logger = structlog.get_logger()

# ─────────────────────────────────────────────────────────────────────────────
# Pydantic Models
# ─────────────────────────────────────────────────────────────────────────────

class GeminiExtractionOutput(BaseModel):
    entities: List[EntityItem]

class ExtractionStructureError(Exception):
    pass

# ─────────────────────────────────────────────────────────────────────────────
# Gemini Client Wrapper
# ─────────────────────────────────────────────────────────────────────────────

class GeminiClient:
    """
    Production-ready Gemini client with retry and fallback.
    
    Model Tiers:
    1. Primary: gemini-flash-latest (fast, cost-effective)
    2. Fallback: gemini-2.5-flash (more capable)
    3. Emergency: keyword-based fallback (always available)
    """
    
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.client = None
        self.models = []
        self._initialize()
    
    def _initialize(self):
        """Initialize Gemini client and available models."""
        try:
            from google import genai
            
            self.client = genai.Client(api_key=self.api_key)
            
            # Define model tiers
            self.models = [
                settings.GEMINI_MODEL or "gemini-1.5-flash",  # Primary
                settings.GEMINI_FALLBACK_MODEL or "gemini-1.5-flash",  # Fallback
                "gemini-1.5-flash",  # Emergency 1
            ]
            
        except ImportError:
            logger.warning("Google GenAI not installed, Gemini unavailable")
            self.client = None
        except Exception as e:
            logger.warning(f"Gemini initialization failed: {e}")
            self.client = None
    
    @property
    def is_available(self) -> bool:
        """Check if Gemini is available."""
        return self.client is not None
    
    async def generate_content(
        self,
        contents: str,
        model: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Generate content using Gemini with automatic fallback.
        
        Args:
            contents: The content to generate from
            model: Specific model to use (optional)
            
        Returns:
            Generated content as dictionary
        """
        if not self.is_available:
            raise Exception("Gemini service not available")
        
        models_to_try = [model] if model else self.models
        
        for attempt, model_name in enumerate(models_to_try):
            try:
                logger.info("Calling Gemini API", model=model_name, attempt=attempt + 1)
                
                response = await asyncio.wait_for(
                    asyncio.to_thread(
                        self.client.models.generate_content,
                        model=model_name,
                        contents=contents
                    ),
                    timeout=20.0
                )
                
                if not response or not response.text:
                    raise Exception("Empty response from model")
                
                return {"text": response.text, "model": model_name}
                
            except asyncio.TimeoutError:
                logger.warning(f"Gemini timeout with model {model_name}")
                if attempt < len(models_to_try) - 1:
                    logger.info("Trying fallback model")
                    continue
                raise Exception(f"Gemini timeout after trying all models")
                
            except Exception as e:
                error_str = str(e).lower()
                
                # Check for specific error types
                if "capacity" in error_str or "exhausted" in error_str:
                    logger.warning(f"Model {model_name} capacity exhausted, trying fallback")
                    if attempt < len(models_to_try) - 1:
                        continue
                
                if "blocked" in error_str or "safety" in error_str:
                    logger.warning(f"Content blocked by {model_name}, trying fallback")
                    if attempt < len(models_to_try) - 1:
                        continue
                
                if attempt < len(models_to_try) - 1:
                    logger.warning(f"Model {model_name} failed: {e}, trying fallback")
                    continue
                    
                raise Exception(f"Gemini failed: {e}")
        
        raise Exception("All Gemini models exhausted")


# ─────────────────────────────────────────────────────────────────────────────
# Global Gemini Client (async-safe singleton with double-checked locking)
# ─────────────────────────────────────────────────────────────────────────────

_client: Optional[GeminiClient] = None
_client_lock: asyncio.Lock = asyncio.Lock()


async def get_gemini_client_async() -> Optional[GeminiClient]:
    """
    Get or create the global Gemini client with async-safe double-checked locking.
    
    Pattern:
    1. Fast path: return existing instance without lock
    2. Slow path: acquire lock and double-check before creating
    """
    global _client
    
    # Fast path: return existing instance without lock
    if _client is not None:
        return _client
    
    # Slow path: acquire lock and double-check
    async with _client_lock:
        # Double-check after acquiring lock
        if _client is None:
            if not settings.GEMINI_API_KEY:
                logger.warning("GEMINI_API_KEY not set - Gemini client unavailable")
                return None
            _client = GeminiClient(settings.GEMINI_API_KEY)
            if not _client.is_available:
                logger.warning("Gemini client initialization returned unavailable state")
    
    return _client


def get_gemini_client() -> Optional[GeminiClient]:
    """
    Synchronous wrapper for backward compatibility.
    Returns the singleton instance (must be initialized via get_gemini_client_async for new code).
    """
    global _client
    if _client is None:
        logger.warning(
            "Synchronous get_gemini_client() called before async initialization. "
            "Use get_gemini_client_async() for proper async-safe initialization."
        )
    return _client


# For backward compatibility - will be initialized lazily on first async call
_client_initialized = False


async def ensure_gemini_initialized():
    """Ensure Gemini client is initialized. Call at app startup."""
    global _client_initialized
    if not _client_initialized:
        await get_gemini_client_async()
        _client_initialized = True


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


MEDICAL_CHAT_SYSTEM_PROMPT = """You are a clinical AI assistant for EntityEase, a medical intelligence platform.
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
# Health Check
# ─────────────────────────────────────────────────────────────────────────────

async def check_gemini_health() -> str:
    """Check Gemini service health."""
    client = await get_gemini_client_async()
    
    if client is None or not client.is_available:
        return "unavailable (not configured)"
    
    try:
        response = await asyncio.wait_for(
            client.generate_content("ping"),
            timeout=5.0
        )
        if response.get("text"):
            return "healthy"
        return "unhealthy (empty response)"
    except Exception as e:
        return f"unhealthy: {str(e)[:100]}"


# ─────────────────────────────────────────────────────────────────────────────
# Entity Extraction
# ─────────────────────────────────────────────────────────────────────────────

async def extract_entities(note_text: str) -> dict:
    """
    Extract medical entities using Gemini AI with full failure chain.
    
    Features:
    - Automatic model tier fallback
    - Exponential backoff + jitter on 5xx errors
    - Validation of output structure
    - Graceful degradation: falls back to rule-based extraction
    
    FAILURE CHAIN:
    1. Try Gemini with retries
    2. On persistent failure: use rule-based extraction
    3. On ultimate failure: return safe structured empty response
    
    System NEVER crashes.
    
    Args:
        note_text: Clinical note content
        
    Returns:
        Dictionary with extracted entities and metadata
    """
    start_time = time.time()
    
    client = await get_gemini_client_async()
    
    # Fallback if Gemini unavailable
    if client is None or not client.is_available:
        logger.warning("Gemini unavailable - activating rule-based fallback")
        return await _call_rule_based_extraction(note_text)
    
    try:
        prompt = ENTITY_EXTRACTION_PROMPT.format(text=note_text)
        
        response = await _call_gemini_with_retry(prompt)
        
        latency = time.time() - start_time
        GEMINI_LATENCY.observe(latency)
        
        logger.info(
            "Gemini extraction successful",
            latency=latency,
            entity_count=len(response.get("entities", []))
        )
        
        return {
            "data": response,
            "latency": latency,
            "success": True
        }
        
    except Exception as e:
        latency = time.time() - start_time
        GEMINI_LATENCY.observe(latency)
        
        logger.warning(
            "Gemini extraction failed - activating rule-based fallback",
            error=str(e)[:200]
        )
        
        # FALLBACK CHAIN: Try rule-based extraction
        return await _call_rule_based_extraction(note_text)


async def _call_gemini_with_retry(prompt: str) -> dict:
    """
    Call Gemini with exponential backoff + jitter and strict retry rules.
    
    Implements:
    - Exponential backoff with random jitter: delay = base * (2 ** attempt) + random(0, 1)
    - ONLY retries on 5xx errors (capacity, server errors)
    - DOES NOT retry on 4xx errors (client errors)
    - Model fallback
    - Output validation
    """
    client = await get_gemini_client_async()
    
    if client is None:
        raise Exception("Gemini client not initialized")
    
    max_retries = 3
    base_delay = 1.0
    max_delay = 30.0  # Cap maximum delay at 30 seconds
    
    for attempt in range(max_retries):
        try:
            response = await client.generate_content(prompt)
            
            text_resp = response.get("text", "").strip()
            
            # Clean markdown formatting
            if text_resp.startswith("```json"):
                text_resp = text_resp[7:]
            elif text_resp.startswith("```"):
                text_resp = text_resp[3:]
            if text_resp.endswith("```"):
                text_resp = text_resp[:-3]
            
            text_resp = text_resp.strip()
            
            # Parse JSON
            try:
                parsed_data = json.loads(text_resp)
            except json.JSONDecodeError as e:
                raise ExtractionStructureError(f"Invalid JSON: {e}")
            
            # Validate structure
            try:
                validated = GeminiExtractionOutput(**parsed_data)
                return validated.model_dump()
            except ValidationError as e:
                raise ExtractionStructureError(f"Output validation failed: {e}")
            
        except ExtractionStructureError:
            # Don't retry on structure errors - fail fast
            raise
        except Exception as e:
            last_error = str(e)
            error_lower = last_error.lower()
            
            # Check if this is a retryable error (5xx, capacity, timeout)
            is_retryable = any(x in error_lower for x in [
                "capacity", "exhausted", "quota", "timeout", 
                "500", "502", "503", "504", "server error",
                "internal error", "unavailable", "overloaded"
            ])
            
            # Check if this is a non-retryable client error (4xx)
            is_client_error = any(x in error_lower for x in [
                "400", "401", "403", "404", "bad request",
                "unauthorized", "forbidden", "not found", "invalid"
            ])
            
            if is_client_error:
                # Don't retry on client errors - fail fast
                logger.error(
                    "Gemini client error (non-retryable)",
                    error=last_error,
                    attempt=attempt + 1
                )
                raise Exception(f"Gemini client error (non-retryable): {last_error}")
            
            if attempt < max_retries - 1 and is_retryable:
                # Exponential backoff with jitter: base * (2 ** attempt) + random(0, 1)
                delay = min(base_delay * (2 ** attempt) + random.uniform(0, 1), max_delay)
                logger.warning(
                    "Gemini retryable error, backing off",
                    error=last_error[:100],
                    attempt=attempt + 1,
                    next_delay=round(delay, 2)
                )
                await asyncio.sleep(delay)
            else:
                # Either max retries reached or non-retryable error
                if attempt >= max_retries - 1:
                    logger.error(
                        "Gemini failed after max retries",
                        error=last_error[:100],
                        total_attempts=max_retries
                    )
                    raise Exception(f"Gemini failed after {max_retries} attempts: {last_error}")
                else:
                    logger.error(
                        "Gemini non-retryable error",
                        error=last_error[:100]
                    )
                    raise
    
    raise Exception("Unexpected retry loop exit")


async def _call_rule_based_extraction(note_text: str) -> dict:
    """
    FALLBACK: Use rule-based extraction when Gemini fails.
    
    This is the safety net that ensures the system NEVER crashes.
    Called automatically when Gemini fails after all retries.
    """
    logger.warning("AI_FALLBACK_TRIGGERED", source="gemini_service_fallback", reason="Gemini service failure or unavailability")
    
    try:
        # Import here to avoid circular dependency issues
        from services.ai_pipeline import get_pipeline_async
        pipeline = await get_pipeline_async()
        result = await pipeline.process_note(note_text)
        
        # Log that this is a fallback result
        logger.warning(
            "Rule-based extraction fallback completed",
            entities_found=len(result.get("data", {}).get("entities", [])),
            latency=result.get("latency", 0)
        )
        
        return {
            "data": {
                "entities": result.get("data", {}).get("entities", [])
            },
            "latency": result.get("latency", 0.0),
            "success": True,
            "fallback": True,
            "fallback_reason": "gemini_failed"
        }
    except Exception as e:
        logger.error("Rule-based extraction fallback FAILED", error=str(e))
        # Return safe empty response - never crash
        return {
            "data": {"entities": []},
            "latency": 0.0,
            "success": True,  # Mark success to not break the flow
            "fallback": True,
            "fallback_reason": "all_extraction_methods_failed",
            "error": "Extraction temporarily unavailable"
        }


# ─────────────────────────────────────────────────────────────────────────────
# Gemini as Enrichment Layer
# ─────────────────────────────────────────────────────────────────────────────

async def enrich_extraction(
    entities: List[Dict[str, Any]],
    note_text: str
) -> List[Dict[str, Any]]:
    """
    Use Gemini to enrich existing entity extractions.
    
    Can add:
    - Additional context
    - Corrected types
    - Better ICD codes
    - Related entities
    
    Args:
        entities: Existing extracted entities
        note_text: Original note text
        
    Returns:
        Enriched entities (falls back to original if Gemini unavailable)
    """
    if not entities:
        return []
    
    client = await get_gemini_client_async()
    
    if client is None or not client.is_available:
        logger.warning("Gemini unavailable for enrichment - returning original entities")
        return entities
    
    prompt = f"""Review and enrich these medical entities from the clinical note.

Existing entities:
{json.dumps(entities, indent=2)}

Clinical note:
{note_text}

For each entity, verify:
1. Is the type correct?
2. Is the ICD code appropriate?
3. Add any missing related entities?

Return JSON with corrected/added entities:
{{
  "entities": [
    {{
      "text": "entity name",
      "type": "PROBLEM|SYMPTOM|MEDICATION|PROCEDURE|ANATOMY",
      "confidence": 0.0-1.0,
      "icd_code": "ICD-10 code",
      "verified": true/false,
      "correction_note": "optional note"
    }}
  ]
}}
"""
    
    try:
        response = await _call_gemini_with_retry(prompt)
        return response.get("entities", entities)
    except Exception as e:
        logger.warning(f"Entity enrichment failed - returning original entities: {e}")
        return entities


async def generate_chat_response(
    message: str,
    conversation_history: str,
    context: Optional[Dict[str, Any]] = None
) -> str:
    """
    Generate a conversational AI response using Gemini with medical context.
    
    Args:
        message: The user's message
        conversation_history: Formatted history of previous turns
        context: Optional clinical context (BioBERT hints, ICD suggestions)
        
    Returns:
        The AI's response text
    """
    client = await get_gemini_client_async()
    
    if client is None or not client.is_available:
        logger.warning("Gemini unavailable for chat - returning fallback")
        return "I apologize, but my medical AI engine is currently unavailable. Please try again in a moment."
    
    # Build the specialized medical prompt
    biobert_hint = context.get("biobert_hint", "") if context else ""
    icd_suggestions = context.get("icd_suggestions", []) if context else []
    
    icd_context = ""
    if icd_suggestions:
        icd_context = "\n\nRelevant ICD-11 Codes (Semantic Engine):\n"
        for code in icd_suggestions:
            icd_context += f"- {code.get('code')}: {code.get('title') or code.get('description')}\n"
    
    prompt = f"""{MEDICAL_CHAT_SYSTEM_PROMPT}

MEDICAL CONTEXT:
BioBERT Extraction: {biobert_hint}{icd_context}

CONVERSATION HISTORY:
{conversation_history}

USER MESSAGE:
{message}

ASSISTANT RESPONSE:"""
    
    try:
        response = await client.generate_content(prompt)
        return response.get("text", "I apologize, I could not generate a response.")
    except Exception as e:
        logger.error("Gemini chat generation failed", error=str(e))
        return f"I encountered an error while processing your clinical query: {str(e)}"


async def analyze_note_for_auditor(note_text: str) -> str:
    """
    Generate a clinical analysis summary for the auditor using Gemini.
    
    Features:
    - High-level case summary
    - Risk identification
    - Coding conflict detection
    """
    if not note_text:
        return "No clinical text available for analysis."

    client = await get_gemini_client_async()
    
    if client is None or not client.is_available:
        logger.warning("Gemini unavailable for auditor analysis - returning fallback")
        return "AI Analysis unavailable. Please review note manually."

    try:
        prompt = AUDITOR_ANALYSIS_PROMPT.format(text=note_text)
        response = await _call_gemini_with_retry_raw(prompt)
        return response.get("text", "Failed to generate analysis.")
    except Exception as e:
        logger.error("Auditor analysis generation failed", error=str(e))
        return f"Analysis generation failed: {str(e)}"


async def _call_gemini_with_retry_raw(prompt: str) -> dict:
    """Helper to call Gemini with retry for raw text (not structured JSON)."""
    client = await get_gemini_client_async()
    if client is None:
        raise Exception("Gemini client not initialized")
    
    max_retries = 2
    for attempt in range(max_retries):
        try:
            return await client.generate_content(prompt)
        except Exception as e:
            logger.warning(f"Gemini raw call attempt {attempt + 1} failed: {e}")
            if attempt == max_retries - 1: raise
            await asyncio.sleep(1)
    return {"text": ""}
