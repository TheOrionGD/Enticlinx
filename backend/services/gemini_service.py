import json
import time
import asyncio
import structlog

from typing import List
from pydantic import BaseModel, ValidationError

from core.config import settings
from models.extraction import EntityItem
from utils.metrics import GEMINI_LATENCY

# Initialize logger FIRST (before usage)
logger = structlog.get_logger()

# Initialize globals
client = None

# Safe Gemini initialization (WILL NOT CRASH APP)
try:
    from google import genai
    from google.genai import types

    if settings.GEMINI_API_KEY:
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        logger.info("Gemini service initialized successfully")
    else:
        logger.warning("GEMINI_API_KEY not provided")

except Exception as e:
    client = None
    logger.warning("Failed to initialize Gemini service", error=str(e))

async def check_gemini_health() -> str:
    if client is None:
        return "unavailable (module missing or not configured)"
    try:
        # Simple test call using the synchronous method for health check
        response = client.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents="ping"
        )
        if response and response.text:
            return "healthy"
        return "health check returned empty response"
    except Exception as e:
        return f"unavailable: {str(e)[:100]}"


# Prompt template
PROMPT_TEMPLATE = """You are a clinical entity extraction engine.

Extract medical entities from the text below.

Return ONLY valid JSON in this exact format:

{
  "entities": [
    {
      "text": "",
      "type": "",
      "confidence": 0.0,
      "icd11_code": ""
    }
  ]
}

Rules:
* Confidence between 0 and 1
* No explanations
* If none found, return empty list

Clinical Note:
{note_text}
"""


# Pydantic validation model
class GeminiExtractionOutput(BaseModel):
    entities: List[EntityItem]


class ExtractionStructureError(Exception):
    pass


# 🔁 Gemini call with retry + validation
async def _call_gemini_with_retry(prompt: str) -> dict:
    if client is None:
        raise Exception("Gemini service not available")

    max_retries = 3
    base_delay = 2
    last_error = "Unknown error"
    
    current_model = settings.GEMINI_MODEL

    for attempt in range(max_retries):
        try:
            logger.info("Calling Gemini API", attempt=attempt + 1, model=current_model)

            response = await asyncio.wait_for(
                client.aio.models.generate_content(
                    model=current_model,
                    contents=prompt
                ),
                timeout=15.0
            )

            if not response.text:
                raise Exception("Empty response from model")

            text_resp = response.text.strip()

            # Clean markdown formatting if present
            if text_resp.startswith("```json"):
                text_resp = text_resp[7:]
            if text_resp.endswith("```"):
                text_resp = text_resp[:-3]

            text_resp = text_resp.strip()

            # Parse JSON
            parsed_data = json.loads(text_resp)

            # Validate structure
            try:
                validated = GeminiExtractionOutput(**parsed_data)
                return validated.model_dump()
            except ValidationError as e:
                raise ExtractionStructureError(
                    f"Output failed validation: {e}"
                )

        except asyncio.TimeoutError:
            last_error = "Request timed out"
            logger.error("Gemini timeout", attempt=attempt + 1)

        except json.JSONDecodeError as e:
            last_error = f"Invalid JSON: {e}"
            logger.error("JSON parse failed", error=str(e), attempt=attempt + 1)

        except ExtractionStructureError as e:
            last_error = str(e)
            logger.error("Structure validation failed", error=str(e), attempt=attempt + 1)

        except Exception as e:
            last_error = str(e)
            logger.error("Gemini call failed", error=str(e), attempt=attempt + 1)

        # Retry logic
        if attempt < max_retries - 1:
            delay = base_delay * (2 ** attempt)
            # Switch to fallback model on the last retry attempt
            if attempt == max_retries - 2:
                logger.info("Switching to fallback model", model=settings.GEMINI_FALLBACK_MODEL)
                current_model = settings.GEMINI_FALLBACK_MODEL
            logger.info("Retrying Gemini call", delay=delay)
            await asyncio.sleep(delay)

    raise Exception(f"Gemini failed after {max_retries} attempts: {last_error}")


# 🚀 Public function
async def extract_entities(note_text: str) -> dict:
    """
    Extract entities using Gemini with:
    - retry
    - timeout
    - validation
    - safe fallback
    """

    start_time = time.time()

    # Graceful fallback if Gemini unavailable
    if client is None:
        latency = 0.0
        GEMINI_LATENCY.observe(latency)

        logger.warning("Gemini unavailable - fallback triggered")

        return {
            "data": {"entities": []},
            "latency": latency,
            "success": False,
            "error": "Gemini unavailable"
        }

    try:
        prompt = PROMPT_TEMPLATE.replace("{note_text}", note_text)

        data = await _call_gemini_with_retry(prompt)

        latency = time.time() - start_time
        GEMINI_LATENCY.observe(latency)

        logger.info("Gemini success", latency=latency)

        return {
            "data": data,
            "latency": latency,
            "success": True
        }

    except Exception as e:
        latency = time.time() - start_time
        GEMINI_LATENCY.observe(latency)

        logger.error("Gemini extraction failed", error=str(e))

        return {
            "data": {"entities": []},
            "latency": latency,
            "success": False,
            "error": str(e)
        }