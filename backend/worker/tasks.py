import asyncio
import structlog
from datetime import datetime, timezone
from bson import ObjectId

from worker.celery_app import celery_app
from database.mongodb import connect_to_mongo, close_mongo_connection, get_db
from models.job import JobStatus
from services.extraction_service import process_extraction

logger = structlog.get_logger()

async def execute_extraction_task(job_id: str, note_id: str, note_text: str):
    await connect_to_mongo()
    db = get_db()
    try:
        # Update to PROCESSING
        await db.jobs.update_one(
            {"job_id": job_id},
            {"$set": {"status": JobStatus.PROCESSING, "updated_at": datetime.now(timezone.utc)}}
        )
        await db.notes.update_one(
            {"_id": ObjectId(note_id)},
            {"$set": {"extraction_status": JobStatus.PROCESSING}}
        )

        # Call the existing extraction logic
        result = await process_extraction(note_id, note_text)

        # Update to COMPLETED or FAILED based on success
        if result.get("success"):
            new_status = JobStatus.COMPLETED
            error_message = None
        else:
            new_status = JobStatus.FAILED
            error_message = result.get("message", "Unknown error")
            
        await db.jobs.update_one(
            {"job_id": job_id},
            {"$set": {"status": new_status, "error_message": error_message, "updated_at": datetime.now(timezone.utc)}}
        )
        await db.notes.update_one(
            {"_id": ObjectId(note_id)},
            {"$set": {"extraction_status": new_status}}
        )

    except Exception as e:
        logger.error(f"Extraction task failed: {str(e)}", exc_info=True)
        await db.jobs.update_one(
            {"job_id": job_id},
            {"$set": {"status": JobStatus.FAILED, "error_message": str(e), "updated_at": datetime.now(timezone.utc)}}
        )
        await db.notes.update_one(
            {"_id": ObjectId(note_id)},
            {"$set": {"extraction_status": JobStatus.FAILED}}
        )
    finally:
        await close_mongo_connection()

@celery_app.task(name='worker.tasks.extract_entities_task')
def extract_entities_task(job_id: str, note_id: str, note_text: str):
    asyncio.run(execute_extraction_task(job_id, note_id, note_text))
