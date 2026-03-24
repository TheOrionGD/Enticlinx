import hashlib
import structlog
import uuid
import time
from bson import ObjectId
from database.mongodb import get_db
from models.extraction import ExtractionInDB
from models.job import JobInDB, JobStatus
from services import ai_pipeline as _ai_pipeline_module
from services.audit_service import log_audit_event
from utils.metrics import EXTRACTION_COUNT, EXTRACTION_FAILURE_COUNT

logger = structlog.get_logger()

CONFIDENCE_THRESHOLD = 0.75
MAX_INPUT_LENGTH = 10000


def _safe_object_id(value):
    """Return ObjectId if valid, otherwise return the raw value."""
    try:
        return ObjectId(value)
    except Exception:
        return value


async def process_extraction(note_id: str, note_text: str, model_version: str = "local-biobert-han", user_id: str = "system") -> dict:
    db = get_db()

    # --- Input validation ---
    if len(note_text) > MAX_INPUT_LENGTH:
        return {
            "success": False,
            "data": {"entities": []},
            "message": f"Input text too long: {len(note_text)} chars (max {MAX_INPUT_LENGTH})"
        }

    # --- Dedup by note_id ---
    existing = await db.extractions.find_one({"note_id": note_id})
    if existing:
        existing["id"] = str(existing.pop("_id", existing.get("id", "")))
        return {"success": True, "data": existing, "message": "Extraction already exists"}

    # --- Caching by content hash ---
    note_hash = hashlib.sha256(note_text.encode()).hexdigest()
    cached = await db.llm_cache.find_one({"note_hash": note_hash})
    if cached:
        entities_data = cached.get("entities", [])
        avg_confidence = cached.get("average_confidence", 0.0)
        return {
            "success": True,
            "data": {"entities": entities_data, "average_confidence": avg_confidence},
            "message": "Cached result"
        }

    logger.info("Starting local entity extraction for note", note_id=note_id)
    start_time = time.time()

    try:
        pipeline = _ai_pipeline_module.pipeline
        pipeline_result = await pipeline.process_note(note_text)
        latency = time.time() - start_time

        # Handle both real pipeline output and mock output formats
        if "data" in pipeline_result and "entities" in pipeline_result["data"]:
            entities_raw = pipeline_result["data"]["entities"]
        elif "entities" in pipeline_result:
            entities_raw = pipeline_result["entities"]
        else:
            entities_raw = []

        entities_data = []
        for e in entities_raw:
            entities_data.append({
                "text": e.get("text", ""),
                "type": e.get("type", "Unknown"),
                "confidence": e.get("confidence", 0.0),
                "icd11_code": e.get("icd11_code") or pipeline_result.get("icd_code", "UNKNOWN")
            })

        avg_confidence = (
            pipeline_result.get("confidence")
            or (sum(e["confidence"] for e in entities_data) / len(entities_data) if entities_data else 0.0)
        )
        requires_review = avg_confidence < CONFIDENCE_THRESHOLD

        extraction = ExtractionInDB(
            note_id=note_id,
            user_id=user_id,
            entities=entities_data,
            model_version=model_version,
            average_confidence=avg_confidence,
            latency_ms=latency * 1000,
            requires_review=requires_review,
            note_text=note_text,
            icd_codes=[e.get("icd11_code") for e in entities_data if e.get("icd11_code")],
            confidence_scores=[e.get("confidence", 0.0) for e in entities_data]
        )

        result = await db.extractions.insert_one(extraction.model_dump(by_alias=True))
        extraction.id = result.inserted_id

        # Store in cache
        try:
            await db.llm_cache.insert_one({
                "note_hash": note_hash,
                "entities": entities_data,
                "average_confidence": avg_confidence,
                "note_id": note_id
            })
        except Exception:
            pass  # caching is best-effort

        EXTRACTION_COUNT.inc()

        data_out = extraction.model_dump(by_alias=False)
        data_out["id"] = str(data_out.get("id") or "")

        return {
            "success": True,
            "data": data_out,
            "message": "Extraction successful"
        }

    except Exception as e:
        latency = time.time() - start_time
        logger.error("Extraction failed", error=str(e))
        EXTRACTION_FAILURE_COUNT.inc()
        return {
            "success": False,
            "data": {"entities": []},
            "message": f"WARNING: Extraction failed securely - {str(e)}"
        }


async def get_extraction_by_id(ext_id: str) -> dict | None:
    db = get_db()
    if not ObjectId.is_valid(ext_id):
        return None
    extraction = await db.extractions.find_one({"_id": ObjectId(ext_id)})
    if extraction:
        extraction["id"] = str(extraction.pop("_id"))
    return extraction


async def trigger_extraction_async(note_id: str, note_text: str, user_email: str) -> dict:
    db = get_db()
    job_id = str(uuid.uuid4())

    # Create Job
    job = JobInDB(job_id=job_id, note_id=note_id, user_id=user_email, status=JobStatus.PENDING)
    await db.jobs.insert_one(job.model_dump(by_alias=True))

    # Update Note (safe ObjectId conversion)
    note_oid = _safe_object_id(note_id)
    await db.notes.update_one(
        {"_id": note_oid},
        {"$set": {"extraction_status": JobStatus.PENDING}}
    )

    from worker.tasks import extract_entities_task
    extract_entities_task.delay(job_id, note_id, note_text)

    await log_audit_event("EXTRACTION_TRIGGERED", user_email, {"note_id": note_id, "job_id": job_id})

    return {
        "success": True,
        "job_id": job_id,
        "message": "Extraction started in background"
    }
