import json
import time
import structlog
import google.generativeai as genai

from core.config import settings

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

async def extract_entities(note_text: str) -> dict:
    """
    Calls Gemini API to extract entities. Returns raw dict data and latency.
    """
    start_time = time.time()
    try:
        prompt = PROMPT_TEMPLATE.replace("{note_text}", note_text)
        
        response = await model.generate_content_async(prompt)
        latency = time.time() - start_time
        
        # Clean up response if it contains markdown formatting
        text_resp = response.text.strip()
        if text_resp.startswith("```json"):
            text_resp = text_resp[7:]
        if text_resp.endswith("```"):
            text_resp = text_resp[:-3]
            
        text_resp = text_resp.strip()
        
        logger.info("Raw Gemini response received", latency=latency)
        
        try:
            parsed_data = json.loads(text_resp)
            if "entities" not in parsed_data:
                raise ValueError("Missing 'entities' key in response")
            return {"data": parsed_data, "latency": latency, "success": True}
        except json.JSONDecodeError as e:
            logger.error("Failed to parse Gemini JSON output", error=str(e), raw_output=text_resp)
            return {"data": {"entities": []}, "latency": latency, "success": False, "error": "Invalid JSON"}
            
    except Exception as e:
        latency = time.time() - start_time
        logger.error("Gemini API call failed", error=str(e))
        return {"data": {"entities": []}, "latency": latency, "success": False, "error": str(e)}
