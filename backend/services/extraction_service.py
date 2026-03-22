import structlog
import uuid
import time
from bson import ObjectId
from database.mongodb import get_db
from models.extraction import ExtractionInDB
from models.job import JobInDB, JobStatus
from services.ai_pipeline import pipeline
from services.audit_service import log_audit_event
from utils.metrics import calculate_average_confidence, EXTRACTION_COUNT, EXTRACTION_FAILURE_COUNT

logger = structlog.get_logger()

CONFIDENCE_THRESHOLD = 0.75

async def process_extraction(note_id: str, note_text: str, model_version: str = "local-biobert-han") -> dict:
    db = get_db()
    
    # Check if we already have an extraction for this note
    existing = await db.extractions.find_one({"note_id": note_id})
    if existing:
        # Map _id to id for responses
        existing["id"] = str(existing.pop("_id"))
        return {"success": True, "data": existing, "message": "Extraction already exists"}
        
    logger.info("Starting local entity extraction for note", note_id=note_id)
    
    start_time = time.time()
    try:
        pipeline_result = await pipeline.process_note(note_text)
        latency = time.time() - start_time
        
        entities_data = [{
            "text": pipeline_result["condition"],
            "type": "Condition",
            "confidence": pipeline_result["confidence"],
            "icd11_code": pipeline_result["icd_code"]
        }]
        
        avg_confidence = pipeline_result["confidence"]
        requires_review = avg_confidence < CONFIDENCE_THRESHOLD
        
        extraction = ExtractionInDB(
            note_id=note_id,
            entities=entities_data,
            model_version=model_version,
            average_confidence=avg_confidence,
            latency_ms=latency * 1000,
            requires_review=requires_review,
            note_text=note_text,  # For dataset collection
            icd_codes=[e.get("icd11_code") for e in entities_data if e.get("icd11_code")],
            confidence_scores=[e.get("confidence", 0.0) for e in entities_data]
        )
        
        # Store extraction
        result = await db.extractions.insert_one(extraction.model_dump(by_alias=True))
        extraction.id = result.inserted_id
        
        EXTRACTION_COUNT.inc()
        
        data_out = extraction.model_dump(by_alias=False)
        data_out["id"] = str(data_out["id"])
        
        return {
            "success": True,
            "data": data_out,
            "explanation": pipeline_result["explanation"],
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
    job = JobInDB(job_id=job_id, note_id=note_id, status=JobStatus.PENDING)
    await db.jobs.insert_one(job.model_dump(by_alias=True))
    
    # Update Note
    await db.notes.update_one(
        {"_id": ObjectId(note_id)},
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
