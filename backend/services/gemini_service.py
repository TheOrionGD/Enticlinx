import json
import time
import asyncio
import structlog
import google.generativeai as genai
from pydantic import BaseModel, ValidationError
from typing import List

from core.config import settings
from models.extraction import EntityItem
from utils.metrics import GEMINI_LATENCY

logger = structlog.get_logger()

genai.configure(api_key=settings.GEMINI_API_KEY)

# Use generative model
model = genai.GenerativeModel('gemini-1.5-pro')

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

class GeminiExtractionOutput(BaseModel):
    entities: List[EntityItem]

class ExtractionStructureError(Exception):
    pass

async def _call_gemini_with_retry(prompt: str) -> dict:
    max_retries = 3
    base_delay = 2
    last_error = "Unknown error"
    
    for attempt in range(max_retries):
        try:
            logger.info("Calling Gemini API", attempt=attempt + 1)
            
            # Request timeout handling
            # model.generate_content_async needs to be awaited directly, inside wait_for
            response = await asyncio.wait_for(model.generate_content_async(prompt), timeout=15.0)
            
            text_resp = response.text.strip()
            if text_resp.startswith("```json"):
                text_resp = text_resp[7:]
            if text_resp.endswith("```"):
                text_resp = text_resp[:-3]
            text_resp = text_resp.strip()
            
            # Attempt to parse json
            parsed_data = json.loads(text_resp)
            
            # Strict Pydantic validation of model output
            try:
                validated = GeminiExtractionOutput(**parsed_data)
                return validated.model_dump()
            except ValidationError as e:
                # Raise controlled exception on invalid structure
                raise ExtractionStructureError(f"Output failed strict Pydantic validation: {e}")
                
        except asyncio.TimeoutError:
            last_error = "Request timed out"
            logger.error("Gemini API call timed out", attempt=attempt+1)
        except json.JSONDecodeError as e:
            last_error = f"Invalid JSON structure: {e}"
            logger.error("Failed to parse Gemini JSON output", error=str(e), attempt=attempt+1)
        except ExtractionStructureError as e:
            last_error = str(e)
            logger.error("Gemini structural error", error=str(e), attempt=attempt+1)
        except Exception as e:
            last_error = str(e)
            logger.error("Gemini API call failed", error=str(e), attempt=attempt+1)
            
        if attempt < max_retries - 1:
            delay = base_delay * (2 ** attempt)
            logger.info(f"Retrying Gemini call in {delay} seconds")
            await asyncio.sleep(delay)
            
    raise Exception(f"Gemini API failed after {max_retries} attempts. Last error: {last_error}")


async def extract_entities(note_text: str) -> dict:
    """
    Calls Gemini API to extract entities with retries, timeout and validation.
    Returns raw dict data and latency.
    """
    start_time = time.time()
    try:
        prompt = PROMPT_TEMPLATE.replace("{note_text}", note_text)
        data = await _call_gemini_with_retry(prompt)
        
        latency = time.time() - start_time
        GEMINI_LATENCY.observe(latency)
        logger.info("Gemini response validated successfully", latency=latency)
        return {"data": data, "latency": latency, "success": True}
    except Exception as e:
        latency = time.time() - start_time
        GEMINI_LATENCY.observe(latency)
        logger.error("All Gemini API extractions failed", error=str(e))
        return {"data": {"entities": []}, "latency": latency, "success": False, "error": str(e)}
