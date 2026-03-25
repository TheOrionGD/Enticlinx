"""
Extraction Service for EntityEase
Clinical entity extraction with job tracking and result linking.
"""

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
from core.config import settings

logger = structlog.get_logger()

# Get extraction settings with proper defaults and logging
_confidence_threshold = getattr(settings, "CONFIDENCE_THRESHOLD", None)
if _confidence_threshold is None:
    logger.warning("CONFIDENCE_THRESHOLD not set in settings; using default 0.75")
    _confidence_threshold = 0.75
CONFIDENCE_THRESHOLD = _confidence_threshold

_max_input_length = getattr(settings, "EXTRACTION_MAX_INPUT_LENGTH", None)
if _max_input_length is None:
    logger.warning("EXTRACTION_MAX_INPUT_LENGTH not set in settings; using default 10000")
    _max_input_length = 10000
MAX_INPUT_LENGTH = _max_input_length


def _safe_object_id(value):
    """Return ObjectId if valid, otherwise raise ValueError."""
    try:
        if isinstance(value, ObjectId):
            return value
        return ObjectId(value)
    except Exception:
        raise ValueError(f"Invalid ObjectId format: {value}")


async def process_extraction(
    note_id: str, 
    note_text: str, 
    job_id: str = None,
    model_version: str = "spacy-han-icd-v1.0", 
    user_id: str = "system"
) -> dict:
    """
    Process a clinical note and extract entities.
    
    This function:
    1. Validates input
    2. Checks for cached results
    3. Runs the ML pipeline
    4. Stores and returns results
    5. Updates the linked job with the extraction result
    """
    db = get_db()

    # --- Input validation ---
    from fastapi import HTTPException
    if len(note_text) > MAX_INPUT_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"Input text too long: {len(note_text)} chars (max {MAX_INPUT_LENGTH})"
        )

    # --- Deduplication check ---
    existing = await db.extractions.find_one({"note_id": note_id, "note_text": note_text})
    if existing:
        extraction_id = str(existing.get("_id", ""))
        
        # Update job if provided
        if job_id:
            await db.jobs.update_one(
                {"job_id": job_id},
                {"$set": {
                    "extraction_id": extraction_id,
                    "status": JobStatus.COMPLETED,
                    "updated_at": datetime.now(timezone.utc)
                }}
            )
        
        existing["id"] = extraction_id
        return {"success": True, "data": existing, "message": "Extraction already exists"}

    # --- Caching by content hash ---
    note_hash = hashlib.sha256(note_text.encode()).hexdigest()
    cached = await db.llm_cache.find_one({"note_hash": note_hash})
    if cached:
        entities_data = cached.get("entities", [])
        avg_confidence = cached.get("average_confidence", 0.0)
        
        result = {
            "success": True,
            "data": {
                "entities": entities_data, 
                "average_confidence": avg_confidence,
                "cached": True
            },
            "message": "Cached result"
        }
        
        # Update job if provided
        if job_id:
            await db.jobs.update_one(
                {"job_id": job_id},
                {"$set": {
                    "result": result.get("data"),
                    "status": JobStatus.COMPLETED,
                    "updated_at": datetime.now(timezone.utc)
                }}
            )
        
        return result

    logger.info("Starting entity extraction for note", note_id=note_id, job_id=job_id)
    start_time = time.time()

    try:
        # --- Run ML Pipeline ---
        pipeline = _ai_pipeline_module.pipeline
        pipeline_result = await pipeline.process_note(note_text)
        latency = time.time() - start_time

        # --- Extract entities from pipeline result ---
        if "data" in pipeline_result and "entities" in pipeline_result["data"]:
            entities_raw = pipeline_result["data"]["entities"]
        elif "entities" in pipeline_result:
            entities_raw = pipeline_result["entities"]
        else:
            entities_raw = []

        entities_data = []
        for e in entities_raw:
            # Standardize entity format - use icd11_code as the canonical field
            icd_code_value = e.get("icd_code") or e.get("icd11_code") or "UNKNOWN"
            entities_data.append({
                "text": e.get("text", ""),
                "type": e.get("type", "Unknown"),
                "confidence": e.get("confidence", 0.0),
                "icd11_code": icd_code_value,
                "icd_code": icd_code_value,  # Keep for backward compatibility
                "icd_confidence": e.get("icd_confidence", 0.0)
            })

        avg_confidence = (
            pipeline_result.get("confidence")
            or (sum(e["confidence"] for e in entities_data) / len(entities_data) if entities_data else 0.0)
        )
        requires_review = avg_confidence < CONFIDENCE_THRESHOLD

        # --- Store extraction result ---
        extraction = ExtractionInDB(
            note_id=note_id,
            user_id=user_id,
            entities=entities_data,
            model_version=model_version,
            average_confidence=avg_confidence,
            latency_ms=latency * 1000,
            requires_review=requires_review,
            note_text=note_text,
            icd_codes=[e.get("icd_code") for e in entities_data if e.get("icd_code") and e.get("icd_code") != "UNKNOWN"],
            confidence_scores=[e.get("confidence", 0.0) for e in entities_data]
        )

        result = await db.extractions.insert_one(extraction.model_dump(by_alias=True))
        extraction_id = str(result.inserted_id)
        extraction.id = result.inserted_id

        # --- Store in cache ---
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

        # --- Prepare response ---
        data_out = extraction.model_dump(by_alias=False)
        data_out["id"] = extraction_id

        # --- Update job with extraction result ---
        if job_id:
            job_result = {
                "extraction_id": extraction_id,
                "note_id": note_id,
                "entities": entities_data,
                "average_confidence": avg_confidence,
                "latency_ms": latency * 1000,
                "model_version": model_version
            }
            
            await db.jobs.update_one(
                {"job_id": job_id},
                {"$set": {
                    "extraction_id": extraction_id,
                    "result": job_result,
                    "status": JobStatus.COMPLETED,
                    "updated_at": datetime.now(timezone.utc)
                }}
            )

        return {
            "success": True,
            "data": data_out,
            "message": "Extraction successful"
        }

    except Exception as e:
        latency = time.time() - start_time
        logger.error("Extraction failed", error=str(e), job_id=job_id)
        EXTRACTION_FAILURE_COUNT.inc()
        
        # Update job with failure
        if job_id:
            await db.jobs.update_one(
                {"job_id": job_id},
                {"$set": {
                    "status": JobStatus.FAILED,
                    "error_message": str(e),
                    "updated_at": datetime.now(timezone.utc)
                }}
            )
        
        return {
            "success": False,
            "error": f"Extraction failed securely - {str(e)}"
        }


async def get_extraction_by_id(ext_id: str) -> dict | None:
    """Get extraction by MongoDB ObjectId."""
    db = get_db()
    if not ObjectId.is_valid(ext_id):
        return None
    extraction = await db.extractions.find_one({"_id": ObjectId(ext_id)})
    if extraction:
        extraction["id"] = str(extraction.pop("_id"))
    return extraction


async def get_extraction_by_job_id(job_id: str) -> dict | None:
    """
    Get extraction by job_id.
    
    Links job to extraction result for frontend polling.
    """
    db = get_db()
    
    # First find the job
    job = await db.jobs.find_one({"job_id": job_id})
    if not job:
        return None
    
    # If job has extraction_id, fetch that
    extraction_id = job.get("extraction_id")
    if extraction_id:
        return await get_extraction_by_id(extraction_id)
    
    # If job is still processing, return job status
    if job.get("status") in [JobStatus.PENDING, JobStatus.PROCESSING]:
        return {
            "job_id": job_id,
            "status": job.get("status"),
            "note_id": job.get("note_id"),
            "processing": True
        }
    
    # If job failed, return error
    if job.get("status") == JobStatus.FAILED:
        return {
            "job_id": job_id,
            "status": "FAILED",
            "error": job.get("error_message", "Unknown error"),
            "failed": True
        }
    
    return None


async def trigger_extraction_async(
    note_id: str, 
    note_text: str, 
    user_email: str
) -> dict:
    """
    Trigger extraction as an async job.
    
    Creates a job, queues it for processing, and returns job_id.
    """
    db = get_db()
    job_id = str(uuid.uuid4())

    # Create Job
    job = JobInDB(
        job_id=job_id, 
        note_id=note_id, 
        user_id=user_email, 
        status=JobStatus.PENDING
    )
    await db.jobs.insert_one(job.model_dump(by_alias=True))

    # Update Note
    try:
        note_oid = _safe_object_id(note_id)
        await db.notes.update_one(
            {"_id": note_oid},
            {"$set": {"extraction_status": JobStatus.PENDING}}
        )
    except ValueError:
        pass  # Note might not exist yet

    # Queue Celery task
    from worker.tasks import extract_entities_task
    try:
        extract_entities_task.delay(job_id, note_id, note_text)
    except Exception as e:
        # Broker failure: mark job as failed
        try:
            await db.jobs.update_one(
                {"job_id": job_id}, 
                {"$set": {
                    "status": JobStatus.FAILED, 
                    "error_message": "Celery broker unavailable"
                }}
            )
            await db.notes.update_one(
                {"_id": _safe_object_id(note_id)}, 
                {"$set": {"extraction_status": JobStatus.FAILED}}
            )
        except Exception:
            pass
        return {
            "success": False,
            "error": "Service Unavailable: Celery broker offline"
        }

    await log_audit_event("EXTRACTION_TRIGGERED", user_email, {"note_id": note_id, "job_id": job_id})

    return {
        "success": True,
        "job_id": job_id,
        "message": "Extraction started in background"
    }


async def review_entity(extraction_id: str, entity_index: int, action: str, user_email: str) -> dict:
    """Update review status for a specific entity within an extraction."""
    db = get_db()
    oid = _safe_object_id(extraction_id)
    
    review_entry = {
        "index": entity_index,
        "action": action,
        "user": user_email,
        "timestamp": datetime.now(timezone.utc)
    }
    
    result = await db.extractions.update_one(
        {"_id": oid},
        {"$push": {"entity_reviews": review_entry}}
    )
    
    if result.modified_count == 0:
        return {"success": False, "error": "Extraction not found or not updated"}
        
    await log_audit_event("ENTITY_REVIEWED", user_email, {
        "extraction_id": extraction_id,
        "entity_index": entity_index,
        "action": action
    })
    
    return {"success": True, "message": f"Entity {entity_index} {action}ed"}

# Import datetime for job updates
from datetime import datetime, timezone
