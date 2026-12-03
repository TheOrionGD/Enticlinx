import json
import re
import structlog
from typing import Any, Dict, List, Optional, Union

logger = structlog.get_logger()

def safe_json_parse(text: str, fallback_structure: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    """
    Safely extract and parse JSON from LLM response.
    Handles markdown fences and trailing text.
    """
    if not text:
        return fallback_structure or {}

    # 1. Clean markdown fences
    cleaned = text.strip()
    if "```json" in cleaned:
        match = re.search(r"```json\s*(.*?)\s*```", cleaned, re.DOTALL)
        cleaned = match.group(1) if match else cleaned
    elif "```" in cleaned:
        match = re.search(r"```\s*(.*?)\s*```", cleaned, re.DOTALL)
        cleaned = match.group(1) if match else cleaned
    
    # 2. Try direct parse first
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        pass

    # 3. Brute force extraction of the largest { } block
    try:
        json_start = cleaned.find("{")
        json_end = cleaned.rfind("}") + 1
        if json_start != -1 and json_end > json_start:
            candidate = cleaned[json_start:json_end]
            return json.loads(candidate)
    except json.JSONDecodeError as e:
        logger.error("JSON_PARSE_ERROR", error=str(e), text=text[:200])
    
    return fallback_structure or {}

def normalize_entities(data: Any) -> Any:
    """
    Recursively normalize entity fields. 
    Converts {"name": "...", "confidence": ...} -> "..."
    """
    if isinstance(data, dict):
        # If it's the specific object format requested for normalization
        if "name" in data:
            logger.info("NORMALIZATION_APPLIED", original=data)
            return str(data.get("name", ""))
        
        # Otherwise recurse through the dictionary
        return {k: normalize_entities(v) for k, v in data.items()}
    
    if isinstance(data, list):
        return [normalize_entities(item) for item in data]
    
    return data
