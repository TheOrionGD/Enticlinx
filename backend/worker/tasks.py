import asyncio
import structlog
from datetime import datetime, timezone, timedelta
from bson import ObjectId

from worker.celery_app import celery_app
from database.mongodb import connect_to_mongo, close_mongo_connection, get_db
from models.job import JobStatus
from services.extraction_service import process_extraction
from services.llm_cache_service import clear_old_cache
from utils.metrics import PIPELINE_FAILURES

logger = structlog.get_logger()


def _safe_object_id(value):
    try:
        return ObjectId(value)
    except Exception:
        return value


async def update_job_failed(job_id: str, note_id: str, error: str):
    await connect_to_mongo()
    db = get_db()
    try:
        await db.jobs.update_one(
            {"job_id": job_id},
            {"$set": {
                "status": JobStatus.FAILED,
                "error_message": error,
                "updated_at": datetime.now(timezone.utc)
            }}
        )
        await db.notes.update_one(
            {"_id": _safe_object_id(note_id)},
            {"$set": {"extraction_status": JobStatus.FAILED}}
        )
    finally:
        await close_mongo_connection()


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
            {"_id": _safe_object_id(note_id)},
            {"$set": {"extraction_status": JobStatus.PROCESSING}}
        )

        result = await process_extraction(note_id, note_text)

        if result.get("success"):
            new_status = JobStatus.COMPLETED
            entities = result.get("data", {}).get("entities", [])
            job_result = {
                "noteId": note_id,
                "processedAt": datetime.now(timezone.utc).isoformat(),
                "latencyMs": result.get("data", {}).get("latency_ms", 0),
                "entities": [
                    {
                        "id": f"e_{note_id}_{i}",
                        "text": e["text"],
                        "type": e.get("type", "").upper(),
                        "startIndex": 0,
                        "endIndex": len(e["text"]),
                        "confidence": e.get("confidence", 0.0),
                        "icd10Code": e.get("icd11_code"),
                        "icd10Description": ""
                    }
                    for i, e in enumerate(entities)
                ],
                "modelVersion": result.get("data", {}).get("model_version", "unknown"),
                "overallConfidence": result.get("data", {}).get("average_confidence", 0)
            }
            error_message = None
        else:
            new_status = JobStatus.FAILED
            error_message = result.get("message", "Unknown error")
            job_result = None

        update_data = {
            "status": new_status,
            "error_message": error_message,
            "updated_at": datetime.now(timezone.utc)
        }
        if job_result:
            update_data["result"] = job_result

        await db.jobs.update_one({"job_id": job_id}, {"$set": update_data})
        await db.notes.update_one(
            {"_id": _safe_object_id(note_id)},
            {"$set": {"extraction_status": new_status}}
        )

    except Exception as e:
        logger.error(f"Extraction task failed: {str(e)}", exc_info=True)
        try:
            await db.jobs.update_one(
                {"job_id": job_id},
                {"$set": {
                    "status": JobStatus.FAILED,
                    "error_message": str(e),
                    "updated_at": datetime.now(timezone.utc)
                }}
            )
            await db.notes.update_one(
                {"_id": _safe_object_id(note_id)},
                {"$set": {"extraction_status": JobStatus.FAILED}}
            )
        except Exception:
            pass
    finally:
        await close_mongo_connection()


@celery_app.task(
    name='worker.tasks.extract_entities_task',
    bind=True,
    max_retries=3,
    default_retry_delay=60,
    autoretry_for=(Exception,),
    retry_backoff=True,
    retry_backoff_max=600,
    retry_jitter=True
)
def extract_entities_task(self, job_id: str, note_id: str, note_text: str):
    try:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            loop.run_until_complete(execute_extraction_task(job_id, note_id, note_text))
        finally:
            loop.close()
    except Exception as exc:
        logger.error(f"Task failed, retrying: {str(exc)}", job_id=job_id)
        PIPELINE_FAILURES.inc()
        if self.request.retries >= self.max_retries:
            loop = asyncio.new_event_loop()
            asyncio.set_event_loop(loop)
            try:
                loop.run_until_complete(update_job_failed(job_id, note_id, f"Max retries exceeded: {str(exc)}"))
            finally:
                loop.close()
        raise self.retry(exc=exc)


@celery_app.task(
    name='worker.tasks.cleanup_stuck_jobs',
    bind=True,
    time_limit=300
)
def cleanup_stuck_jobs(self):
    try:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            loop.run_until_complete(_cleanup_stuck_jobs_async())
        finally:
            loop.close()
        logger.info("Cleanup task completed")
    except Exception as e:
        logger.error("Failed to cleanup stuck jobs", error=str(e))


async def _cleanup_stuck_jobs_async():
    await connect_to_mongo()
    try:
        db = get_db()
        cutoff_time = datetime.now(timezone.utc) - timedelta(minutes=10)

        stuck_jobs_cursor = db.jobs.find({
            "status": JobStatus.PROCESSING,
            "updated_at": {"$lt": cutoff_time}
        })
        try:
            stuck_jobs = await stuck_jobs_cursor.to_list(100)
        except Exception:
            stuck_jobs = []

        if stuck_jobs:
            job_ids = [job["job_id"] for job in stuck_jobs]
            logger.warning("Found stuck jobs, marking as failed", count=len(stuck_jobs))

            await db.jobs.update_many(
                {"job_id": {"$in": job_ids}},
                {
                    "$set": {
                        "status": JobStatus.FAILED,
                        "error_message": "Job timeout: exceeded 10 minute threshold",
                        "updated_at": datetime.now(timezone.utc)
                    }
                }
            )

            note_ids = [job.get("note_id") for job in stuck_jobs if job.get("note_id")]
            if note_ids:
                await db.notes.update_many(
                    {"_id": {"$in": [_safe_object_id(nid) for nid in note_ids]}},
                    {"$set": {"extraction_status": JobStatus.FAILED}}
                )

            PIPELINE_FAILURES.inc(len(stuck_jobs))

        logger.info("Cleanup found and fixed stuck jobs", count=len(stuck_jobs))

    finally:
        await close_mongo_connection()


@celery_app.task(
    name='worker.tasks.clear_old_llm_cache',
    bind=True,
    time_limit=300
)
def clear_old_llm_cache(self):
    try:
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            deleted = loop.run_until_complete(clear_old_cache(days=30))
            logger.info("Cleaned old cache entries", deleted_count=deleted)
        finally:
            loop.close()
    except Exception as e:
        logger.error("Failed to clear old cache", error=str(e))
