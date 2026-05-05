"""
LLM Extraction Service

Supports multiple AI providers (Gemini, OpenAI, Anthropic) plus an optional
custom ML microservice reachable via VITE_ML_SERVICE_URL.

All API keys and URLs are sourced exclusively from the centralised settings
object — no hardcoded values.

SECURITY: API keys are used in request headers/URLs only; never logged.
"""
import os
import json
import structlog
from typing import List, Dict, Any
from enum import Enum

import httpx
from tenacity import (
    retry,
    stop_after_attempt,
    wait_exponential,
    retry_if_exception_type,
)

from core.config import settings

logger = structlog.get_logger()


class LLMProvider(Enum):
    GROQ = "groq"
    OPENAI = "openai"
    ANTHROPIC = "anthropic"
    ML_SERVICE = "ml_service"


class LLMExtractionService:
    def __init__(self) -> None:
        self.provider = LLMProvider.GROQ  # Default provider
        if not settings.GROQ_API_KEY:
            logger.warning(
                "VITE_GROQ_API_KEY is not set. Groq extraction will fail."
            )

    @retry(
        stop=stop_after_attempt(3),
        wait=wait_exponential(multiplier=1, min=4, max=10),
        retry=retry_if_exception_type((httpx.HTTPError, Exception)),
    )
    async def extract_entities(self, note_text: str) -> List[Dict[str, Any]]:
        """
        Extract clinical entities from note text using the configured LLM provider.
        Returns a list of structured entity dicts with confidence scores.
        """
        prompt = self._build_extraction_prompt(note_text)

        try:
            if self.provider == LLMProvider.GROQ:
                return await self._call_groq(prompt)
            elif self.provider == LLMProvider.OPENAI:
                return await self._call_openai(prompt)
            elif self.provider == LLMProvider.ANTHROPIC:
                return await self._call_anthropic(prompt)
            elif self.provider == LLMProvider.ML_SERVICE:
                return await self._call_ml_service(note_text)
            else:
                raise ValueError(f"Unsupported provider: {self.provider}")
        except Exception as e:
            logger.error("LLM extraction failed", error=str(e))
            raise

    # ------------------------------------------------------------------
    # CLINICAL_INTELLIGENCE_PROMPT
    #
    # Mirrors the primary Gemini prompt used in gemini_service.py.
    # Produces the canonical structured schema:
    #   entities   -> { symptoms[], diagnoses[], medications[], procedures[], findings[] }
    #   icd11_codes -> [ { code, title, confidence } ] – ICD-11, top 3-5 by confidence
    #   clinical_summary -> 2-line concise narrative
    #   risk_level  -> LOW | MODERATE | HIGH
    #   recommendations -> List of actionable strings
    # ------------------------------------------------------------------
    CLINICAL_INTELLIGENCE_PROMPT = """\
You are an advanced clinical intelligence engine integrated into a healthcare system.

Your task is NOT to summarize or repeat the input.

You MUST transform unstructured clinical narrative into structured medical intelligence \
using biomedical reasoning.

--- INPUT CLINICAL NOTE ---
{clinical_text}

--- STRICT INSTRUCTIONS ---

1. DO NOT repeat or paraphrase the input text.
2. Extract structured clinical entities:
   - Symptoms
   - Diagnoses
   - Medications
   - Procedures
   - Clinical Findings

3. Map extracted entities to relevant ICD-11 codes using semantic understanding \
(not keyword matching only).

4. Generate a structured JSON output with:

{{
  "entities": {{
    "symptoms": [],
    "diagnoses": [],
    "medications": [],
    "procedures": [],
    "findings": []
  }},
  "icd11_codes": [
    {{
      "code": "",
      "title": "",
      "confidence": 0.0
    }}
  ],
  "clinical_summary": "",
  "risk_level": "LOW | MODERATE | HIGH",
  "recommendations": []
}}

--- RULES ---

- ICD codes must be medically valid ICD-11 codes \
(e.g. BA00 for Essential hypertension, 5A11 for Type 2 diabetes mellitus, \
BA41 for Acute myocardial infarction)
- Include top 3-5 ICD-11 codes ranked by confidence (highest first)
- Confidence must be a decimal between 0 and 1
- clinical_summary must be concise (max 2 lines)
- risk_level must be exactly one of: LOW, MODERATE, HIGH
- recommendations must be a JSON array of concise actionable strings
- Do NOT include unnecessary explanation outside the JSON
- Output ONLY valid JSON

--- OUTPUT FORMAT STRICTLY JSON ---
"""

    def _build_extraction_prompt(self, note_text: str) -> str:
        return self.CLINICAL_INTELLIGENCE_PROMPT.format(clinical_text=note_text)

    # ── Provider implementations ───────────────────────────────────────────────

    async def _call_groq(self, prompt: str) -> List[Dict[str, Any]]:
        """Call Groq API using VITE_GROQ_API_KEY."""
        from services.groq_service import get_groq_client_async
        client = await get_groq_client_async()
        if not client:
            raise ValueError("Groq client not initialized")
        
        res = await client.generate_content(prompt)
        return self._parse_json_entities(res.get("text", ""))

    async def _call_gemini(self, prompt: str) -> List[Dict[str, Any]]:
        """[DEPRECATED] Call Google Gemini API."""
        return await self._call_groq(prompt) # Redirect to Groq

    async def _call_openai(self, prompt: str) -> List[Dict[str, Any]]:
        """Call OpenAI API. Key read from OPENAI_API_KEY env var."""
        openai_key = os.environ.get("OPENAI_API_KEY", "")
        url = "https://api.openai.com/v1/chat/completions"
        headers = {
            "Authorization": f"Bearer {openai_key}",
            "Content-Type": "application/json",
        }
        payload = {
            "model": "gpt-4",
            "messages": [{"role": "user", "content": prompt}],
            "temperature": 0.1,
            "max_tokens": 2048,
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(url, headers=headers, json=payload)
            response.raise_for_status()

            result = response.json()
            text = result["choices"][0]["message"]["content"]
            return self._parse_json_entities(text)

    async def _call_anthropic(self, prompt: str) -> List[Dict[str, Any]]:
        """Call Anthropic Claude API. Key read from ANTHROPIC_API_KEY env var."""
        anthropic_key = os.environ.get("ANTHROPIC_API_KEY", "")
        url = "https://api.anthropic.com/v1/messages"
        headers = {
            "x-api-key": anthropic_key,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
        }
        payload = {
            "model": "claude-3-sonnet-20240229",
            "max_tokens": 2048,
            "temperature": 0.1,
            "messages": [{"role": "user", "content": prompt}],
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(url, headers=headers, json=payload)
            response.raise_for_status()

            result = response.json()
            text = result["content"][0]["text"]
            return self._parse_json_entities(text)

    async def _call_ml_service(self, note_text: str) -> List[Dict[str, Any]]:
        """
        Call a custom ML microservice for entity extraction.

        Requires:
          VITE_ML_SERVICE_URL     — base URL of the service
          VITE_ML_SERVICE_API_KEY — shared secret sent as X-API-Key header
        """
        if not settings.ML_SERVICE_URL:
            raise ValueError(
                "VITE_ML_SERVICE_URL is not configured. "
                "Set it in your .env file to use the ML microservice provider."
            )

        headers = {
            "X-API-Key": settings.ML_SERVICE_API_KEY,
            "Content-Type": "application/json",
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{settings.ML_SERVICE_URL}/extract",
                headers=headers,
                json={"text": note_text},
            )
            response.raise_for_status()
            return response.json().get("entities", [])

    # ── Helpers ────────────────────────────────────────────────────────────────

    @staticmethod
    def _parse_json_entities(text: str) -> List[Dict[str, Any]]:
        """
        Extract a JSON object from an LLM text response and return a flat entity list.

        Handles two schemas:
        1. Clinical Intelligence schema (new):
           { entities: { symptoms[], diagnoses[], medications[], procedures[], findings[] },
             icd11_codes: [{code, title, confidence}], clinical_summary, risk_level,
             recommendations }
        2. Legacy flat-entities schema:
           { entities: [{text, category, confidence}] }

        Both schemas are normalised to a flat list of entity dicts so callers remain
        backward-compatible.
        """
        # Strip markdown fences
        cleaned = text.strip()
        if cleaned.startswith("```json"):
            cleaned = cleaned[7:]
        elif cleaned.startswith("```"):
            cleaned = cleaned[3:]
        if cleaned.endswith("```"):
            cleaned = cleaned[:-3]
        cleaned = cleaned.strip()

        json_start = cleaned.find("{")
        json_end = cleaned.rfind("}") + 1
        if json_start == -1 or json_end == 0:
            raise ValueError("No JSON object found in LLM response")

        data = json.loads(cleaned[json_start:json_end])
        entities_raw = data.get("entities", [])

        # --- NEW schema: entities is a dict of buckets ---
        if isinstance(entities_raw, dict):
            flat: List[Dict[str, Any]] = []
            bucket_map = {
                "symptoms":    "SYMPTOM",
                "diagnoses":   "DIAGNOSIS",
                "medications": "MEDICATION",
                "procedures":  "PROCEDURE",
                "findings":    "FINDING",
            }
            for bucket, entity_type in bucket_map.items():
                for item in entities_raw.get(bucket, []):
                    if isinstance(item, str):
                        flat.append({"text": item, "category": entity_type, "confidence": 0.85})
                    elif isinstance(item, dict):
                        item.setdefault("category", entity_type)
                        flat.append(item)
            return flat

        # --- LEGACY schema: entities is a flat list ---
        if isinstance(entities_raw, list):
            return entities_raw

        return []


# Global singleton
llm_service = LLMExtractionService()
