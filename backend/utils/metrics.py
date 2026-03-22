from prometheus_client import Counter, Histogram, Gauge, generate_latest, CONTENT_TYPE_LATEST
from fastapi.responses import Response

# API Metrics
API_REQUEST_COUNT = Counter("entityease_api_requests_total", "Total API requests", ["method", "endpoint", "status"])
API_REQUEST_LATENCY = Histogram("entityease_api_request_duration_seconds", "API request latency", ["method", "endpoint"])

# Extraction Pipeline Metrics
EXTRACTION_COUNT = Counter("entityease_extractions_total", "Total number of extractions")
EXTRACTION_FAILURE_COUNT = Counter("entityease_extraction_failures_total", "Total number of failed extractions")
EXTRACTION_LATENCY = Histogram("entityease_extraction_duration_seconds", "Extraction pipeline latency")

# New metrics for observability
ENTITY_EXTRACTION_COUNT = Counter("entityease_entity_extraction_count", "Total entities extracted")
AVERAGE_ENTITIES_PER_NOTE = Histogram("entityease_average_entities_per_note", "Average entities per note")
LLM_RESPONSE_TIME_SECONDS = Histogram("entityease_llm_response_time_seconds", "LLM response time in seconds")
ICD_MAPPING_CONFIDENCE = Histogram("entityease_icd_mapping_confidence", "ICD mapping confidence scores")
PIPELINE_FAILURES_TOTAL = Counter("entityease_pipeline_failures_total", "Total pipeline failures")
# Backwards-compatible alias used by older code paths
PIPELINE_FAILURES = PIPELINE_FAILURES_TOTAL

# Worker/Celery Metrics
CELERY_TASK_COUNT = Counter("entityease_celery_tasks_total", "Total Celery tasks", ["task_name", "status"])
CELERY_QUEUE_DEPTH = Gauge("entityease_celery_queue_depth", "Current Celery queue depth")

# LLM API Metrics
GEMINI_LATENCY = Histogram("entityease_gemini_latency_seconds", "Latency of Gemini API calls")
OPENAI_LATENCY = Histogram("entityease_openai_latency_seconds", "Latency of OpenAI API calls")
ANTHROPIC_LATENCY = Histogram("entityease_anthropic_latency_seconds", "Latency of Anthropic API calls")
LLM_API_ERRORS = Counter("entityease_llm_api_errors_total", "Total LLM API errors", ["provider"])

# Database Metrics
MONGODB_QUERY_LATENCY = Histogram("entityease_mongodb_query_duration_seconds", "MongoDB query latency", ["operation"])
MONGODB_CONNECTIONS = Gauge("entityease_mongodb_connections_active", "Active MongoDB connections")

# Worker Health
WORKER_FAILURE_COUNT = Counter("entityease_worker_failures_total", "Total worker failures", ["worker_type"])

def calculate_average_confidence(entities: list) -> float:
    if not entities:
        return 0.0
    total = sum(entity.get("confidence", 0.0) if isinstance(entity, dict) else getattr(entity, 'confidence', 0.0) for entity in entities)
    return total / len(entities)

def get_metrics_response() -> Response:
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)
