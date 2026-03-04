import structlog
import uuid
from bson import ObjectId
from database.mongodb import get_db
from models.extraction import ExtractionInDB
from models.job import JobInDB, JobStatus
from services.gemini_service import extract_entities
from services.audit_service import log_audit_event
from utils.metrics import calculate_average_confidence, EXTRACTION_COUNT, EXTRACTION_FAILURE_COUNT

logger = structlog.get_logger()

CONFIDENCE_THRESHOLD = 0.75

async def process_extraction(note_id: str, note_text: str, model_version: str = "gemini-1.5-pro") -> dict:
    db = get_db()
    
    # Check if we already have an extraction for this note
    existing = await db.extractions.find_one({"note_id": note_id})
    if existing:
        # Map _id to id for responses
        existing["id"] = str(existing.pop("_id"))
        return {"success": True, "data": existing, "message": "Extraction already exists"}
        
    logger.info("Starting entity extraction for note", note_id=note_id)
    
    # Call Gemini
    gemini_result = await extract_entities(note_text)
    latency = gemini_result["latency"]
    entities_data = gemini_result["data"].get("entities", [])
    
    # Compute average confidence
    avg_confidence = calculate_average_confidence(entities_data)
    
    requires_review = any(item.get("confidence", 1.0) < CONFIDENCE_THRESHOLD for item in entities_data) if entities_data else False
    
    extraction = ExtractionInDB(
        note_id=note_id,
        entities=entities_data,
        model_version=model_version,
        average_confidence=avg_confidence,
        latency_ms=latency * 1000,  # convert to ms
        requires_review=requires_review
    )
    
    # Store extraction
    result = await db.extractions.insert_one(extraction.model_dump(by_alias=True))
    extraction.id = result.inserted_id
    
    EXTRACTION_COUNT.inc()
    if not gemini_result["success"]:
        EXTRACTION_FAILURE_COUNT.inc()
    
    msg = "Extraction successful" if gemini_result["success"] else "Extraction failed, returning empty entities securely."
    
    data_out = extraction.model_dump(by_alias=False)
    data_out["id"] = str(data_out["id"])
    
    return {
        "success": True, # Still success true but empty list if fail
        "data": data_out,
        "message": msg if gemini_result["success"] else f"WARNING: {msg}"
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
