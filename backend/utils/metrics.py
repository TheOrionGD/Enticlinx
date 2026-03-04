from prometheus_client import Counter, Histogram, generate_latest, CONTENT_TYPE_LATEST
from fastapi.responses import Response

EXTRACTION_COUNT = Counter("entityease_extractions_total", "Total number of extractions")
EXTRACTION_FAILURE_COUNT = Counter("entityease_extraction_failures_total", "Total number of failed extractions")
GEMINI_LATENCY = Histogram("entityease_gemini_latency_seconds", "Latency of Gemini API calls")

def calculate_average_confidence(entities: list) -> float:
    if not entities:
        return 0.0
    total = sum(entity.get("confidence", 0.0) if isinstance(entity, dict) else getattr(entity, 'confidence', 0.0) for entity in entities)
    return total / len(entities)

def get_metrics_response() -> Response:
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)
