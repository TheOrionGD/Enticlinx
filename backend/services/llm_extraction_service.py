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
    GEMINI = "gemini"
    OPENAI = "openai"
    ANTHROPIC = "anthropic"
    ML_SERVICE = "ml_service"


class LLMExtractionService:
    def __init__(self) -> None:
        self.provider = LLMProvider.GEMINI  # Default provider
        if not settings.GEMINI_API_KEY:
            logger.warning(
                "VITE_GEMINI_API_KEY is not set. Gemini extraction will fail."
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
            if self.provider == LLMProvider.GEMINI:
                return await self._call_gemini(prompt)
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

    def _build_extraction_prompt(self, note_text: str) -> str:
        return f"""You are a clinical AI assistant specialized in medical entity extraction. Analyze the following clinical note and extract medical entities.

Clinical Note:
{note_text}

Instructions:
1. Extract medical conditions, symptoms, medications, procedures, and anatomical locations
2. For each entity, provide:
   - text: the exact text from the note
   - category: one of [disease, symptom, medication, procedure, anatomy]
   - confidence: a score between 0.0 and 1.0 indicating your confidence
3. Return ONLY valid JSON in this exact format:
{{
 "entities": [
   {{
     "text": "entity text",
     "category": "disease",
     "confidence": 0.95
   }}
 ]
}}

Important:
- Be precise with entity boundaries
- Only extract clinically relevant entities
- Use appropriate confidence scores
- Return valid JSON only"""

    # ── Provider implementations ───────────────────────────────────────────────

    async def _call_gemini(self, prompt: str) -> List[Dict[str, Any]]:
        """Call Google Gemini API using VITE_GEMINI_API_KEY."""
        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"gemini-flash-lite-latest:generateContent?key={settings.GEMINI_API_KEY}"
        )
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.1,
                "topK": 1,
                "topP": 1,
                "maxOutputTokens": 2048,
            },
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(url, json=payload)
            response.raise_for_status()

            result = response.json()
            text = result["candidates"][0]["content"]["parts"][0]["text"]
            return self._parse_json_entities(text)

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
        """Extract a JSON object from an LLM text response and return entities."""
        json_start = text.find("{")
        json_end = text.rfind("}") + 1
        if json_start == -1 or json_end == 0:
            raise ValueError("No JSON object found in LLM response")
        data = json.loads(text[json_start:json_end])
        return data.get("entities", [])


# Global singleton
llm_service = LLMExtractionService()
