import json
import structlog
from typing import List, Dict, Any, Optional
from services.groq_service import get_groq_client
from utils.ai_utils import safe_json_parse, normalize_entities

logger = structlog.get_logger()

PREDICTIVE_INSIGHTS_PROMPT = """\
You are an advanced clinical decision support engine.
Analyze the following clinical narrative and provide predictive insights.

Return ONLY valid JSON.
Do not include explanations, markdown, or text.

Expected format:
{{
  "insights": [
    {{
      "id": "unique-string-id",
      "type": "interaction | gap | suggestion",
      "title": "Short Descriptive Title",
      "text": "Detailed insight text"
    }}
  ]
}}

--- INPUT CLINICAL NOTE ---
{clinical_text}

--- PRIOR HISTORY (IF ANY) ---
{history_text}

--- OUTPUT FORMAT STRICTLY JSON ---
"""

async def generate_predictive_insights(note_text: str, patient_history: List[str] = []) -> List[Dict[str, Any]]:
    """
    Generate real-time predictive insights using Groq LLM.
    """
    if not note_text or len(note_text) < 10:
        return []

    client = await get_groq_client()
    if not client or not client.is_available:
        logger.warning("Groq client unavailable for predictive insights")
        return []

    history_text = "\n".join([f"- {h}" for h in patient_history]) if patient_history else "No prior history provided."
    
    prompt = PREDICTIVE_INSIGHTS_PROMPT.format(
        clinical_text=note_text,
        history_text=history_text
    )

    try:
        res = await client.generate_content(prompt, temperature=0.2)
        text_resp = res.get("text", "").strip()

        if not text_resp:
            logger.warning("Groq returned empty response for predictive insights")
            return []

        # Safe JSON parsing with fallback
        parsed = safe_json_parse(text_resp, fallback_structure={"insights": []})
        
        # Optional: normalize entities if LLM snuck objects into text fields
        parsed = normalize_entities(parsed)

        return parsed.get("insights", [])

    except Exception as e:
        logger.error("Failed to generate predictive insights", error=str(e))
        return []
