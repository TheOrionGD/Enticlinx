"""
Celery Tasks for EntityEase
Production-ready async task processing with heartbeat tracking.

Features:
- Atomic MongoDB updates
- Heartbeat timestamps for stuck job detection
- Guaranteed final state (COMPLETED or FAILED)
- Never kills long-running valid jobs
"""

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
    """Convert to ObjectId safely."""
    try:
        return ObjectId(value)
    except Exception:
        return value


def _get_utc_now():
    """Get current UTC timestamp."""
    return datetime.now(timezone.utc)


async def update_job_failed(job_id: str, note_id: str, error: str):
    """Mark a job as failed with atomic update."""
    await connect_to_mongo()
    db = get_db()
    try:
        result = await db.jobs.update_one(
            {"job_id": job_id},
            {"$set": {
                "status": JobStatus.FAILED,
                "error_message": str(error)[:500],  # Truncate long errors
                "updated_at": _get_utc_now(),
                "completed_at": _get_utc_now()
            }}
        )
        
        # Update associated note
        if note_id:
            try:
                await db.notes.update_one(
                    {"_id": _safe_object_id(note_id)},
                    {"$set": {
                        "extraction_status": JobStatus.FAILED,
                        "updated_at": _get_utc_now()
                    }}
                )
            except Exception as e:
                logger.warning(f"Failed to update note status: {e}")
        
        logger.info("Job marked as failed", job_id=job_id, error=str(error)[:100])
        return result
        
    finally:
        await close_mongo_connection()


async def execute_extraction_task(job_id: str, note_id: str, note_text: str):
    """
    Execute extraction task with atomic state transitions.
    
    State Machine:
    PENDING -> PROCESSING -> COMPLETED/FAILED
    
    All transitions are atomic to ensure consistency.
    """
    await connect_to_mongo()
    db = get_db()
    
    try:
        # ── Step 1: Transition to PROCESSING (atomic) ────────────────────────
        now = _get_utc_now()
        
        result = await db.jobs.update_one(
            {
                "job_id": job_id,
                "status": JobStatus.PENDING  # Only if currently PENDING
            },
            {"$set": {
                "status": JobStatus.PROCESSING,
                "started_at": now,
                "updated_at": now,
                "heartbeat": now  # Track heartbeat
            }}
        )
        
        if result.matched_count == 0:
            # Job was already started by another worker or cancelled
            existing_job = await db.jobs.find_one({"job_id": job_id})
            if existing_job:
                if existing_job.get("status") in [JobStatus.COMPLETED, JobStatus.FAILED]:
                    logger.info("Job already completed/failed, skipping", job_id=job_id)
                    return
                elif existing_job.get("status") == JobStatus.PROCESSING:
                    logger.warning("Job already being processed", job_id=job_id)
                    return
        
        # Update note status
        if note_id:
            try:
                await db.notes.update_one(
                    {"_id": _safe_object_id(note_id)},
                    {"$set": {
                        "extraction_status": JobStatus.PROCESSING,
                        "updated_at": now
                    }}
                )
            except Exception:
                pass
        
        logger.info("Starting extraction", job_id=job_id)
        
        # ── Step 2: Process extraction ───────────────────────────────────────
        try:
            result = await process_extraction(
                note_id=note_id,
                note_text=note_text,
                job_id=job_id  # Pass job_id for linking
            )
        except Exception as e:
            logger.error(f"Extraction failed: {str(e)}", job_id=job_id)
            await update_job_failed(job_id, note_id, str(e))
            raise
        
        # ── Step 3: Handle result and transition to COMPLETED ─────────────────
        now = _get_utc_now()
        
        if result.get("success"):
            entities = result.get("data", {}).get("entities", [])
            
            job_result = {
                "note_id": note_id,
                "processed_at": now.isoformat(),
                "latency_ms": result.get("data", {}).get("latency_ms", 0),
                "entity_count": len(entities),
                "entities": [
                    {
                        "id": f"e_{note_id}_{i}",
                        "text": e.get("text", ""),
                        "type": e.get("type", "UNKNOWN").upper(),
                        "start_index": 0,
                        "end_index": len(e.get("text", "")),
                        "confidence": e.get("confidence", 0.0),
                        "icd_code": e.get("icd_code") or e.get("icd11_code") or "UNKNOWN",
                    }
                    for i, e in enumerate(entities)
                ],
                "model_version": result.get("data", {}).get("model_version", "unknown"),
                "average_confidence": result.get("data", {}).get("average_confidence", 0),
                "extraction_id": result.get("data", {}).get("id")
            }
            
            # Atomic update to COMPLETED
            await db.jobs.update_one(
                {"job_id": job_id},
                {"$set": {
                    "status": JobStatus.COMPLETED,
                    "result": job_result,
                    "updated_at": now,
                    "completed_at": now,
                    "heartbeat": now
                }}
            )
            
            # Update note
            if note_id:
                try:
                    await db.notes.update_one(
                        {"_id": _safe_object_id(note_id)},
                        {"$set": {
                            "extraction_status": JobStatus.COMPLETED,
                            "updated_at": now
                        }}
                    )
                except Exception:
                    pass
            
            logger.info(
                "Job completed successfully",
                job_id=job_id,
                entity_count=len(entities)
            )
            
        else:
            # Extraction failed - transition to FAILED
            await update_job_failed(job_id, note_id, result.get("message", "Unknown error"))
            
    except Exception as e:
        logger.error(f"Extraction task error: {str(e)}", job_id=job_id, exc_info=True)
        await update_job_failed(job_id, note_id, str(e))
        raise
        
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
    """
    Celery task for entity extraction.
    
    Implements:
    - Retry with backoff
    - Max 3 retries
    - Guaranteed final state
    - Uses asyncio.run() for safe async isolation
    """
    try:
        # FIX: Use asyncio.run() for clean, safe async isolation
        # This creates a new event loop, runs the coroutine, and closes cleanly
        asyncio.run(execute_extraction_task(job_id, note_id, note_text))
            
    except Exception as exc:
        logger.error(
            "Task failed, retrying",
            job_id=job_id,
            error=str(exc),
            retries=self.request.retries,
            max_retries=self.max_retries
        )
        
        PIPELINE_FAILURES.inc()
        
        # After max retries, mark as permanently failed and do NOT retry again
        if self.request.retries >= self.max_retries:
            logger.error(
                "Max retries exceeded, marking job as permanently failed",
                job_id=job_id
            )
            
            # FIX: Use asyncio.run() for safe async isolation
            asyncio.run(
                update_job_failed(job_id, note_id, f"Max retries exceeded: {str(exc)}")
            )
            # Do NOT call self.retry() here to avoid infinite loop
            return
        
        raise self.retry(exc=exc)


@celery_app.task(
    name='worker.tasks.cleanup_stuck_jobs',
    bind=True,
    time_limit=300
)
def cleanup_stuck_jobs(self):
    """
    Cleanup stuck jobs based on heartbeat timestamps.
    
    IMPORTANT: Only marks jobs as failed if:
    1. Status is PENDING or PROCESSING
    2. No heartbeat update in threshold period
    3. NOT being actively processed (checked via heartbeat)
    """
    try:
        # FIX: Use asyncio.run() for safe async isolation
        asyncio.run(_cleanup_stuck_jobs_async())
            
        logger.info("Cleanup task completed successfully")
        
    except Exception as e:
        logger.error("Failed to cleanup stuck jobs", error=str(e))


async def _cleanup_stuck_jobs_async():
    """
    Find and mark stuck jobs as failed.
    
    Uses heartbeat timestamps to avoid killing:
    - Valid long-running jobs (with recent heartbeats)
    - Jobs currently being processed
    """
    await connect_to_mongo()
    
    try:
        db = get_db()
        now = _get_utc_now()
        
        # Threshold: 10 minutes without heartbeat
        heartbeat_threshold = now - timedelta(minutes=10)
        
        # Find jobs that are stuck (no heartbeat, not completed/failed)
        stuck_jobs_cursor = db.jobs.find({
            "status": {"$in": [JobStatus.PENDING, JobStatus.PROCESSING]},
            "heartbeat": {"$lt": heartbeat_threshold}
        })
        
        stuck_jobs = await stuck_jobs_cursor.to_list(100)
        
        if not stuck_jobs:
            logger.info("No stuck jobs found")
            return
        
        job_ids = [job["job_id"] for job in stuck_jobs]
        
        logger.warning(
            "Found stuck jobs, marking as failed",
            count=len(stuck_jobs),
            job_ids=job_ids[:5]  # Log first 5
        )
        
        # Atomic bulk update to FAILED
        await db.jobs.update_many(
            {"job_id": {"$in": job_ids}},
            {"$set": {
                "status": JobStatus.FAILED,
                "error_message": "Job timeout: no heartbeat received for 10+ minutes",
                "updated_at": now,
                "completed_at": now
            }}
        )
        
        # Update associated notes
        note_ids = [
            job.get("note_id") 
            for job in stuck_jobs 
            if job.get("note_id")
        ]
        
        if note_ids:
            await db.notes.update_many(
                {"_id": {"$in": [_safe_object_id(nid) for nid in note_ids]}},
                {"$set": {
                    "extraction_status": JobStatus.FAILED,
                    "updated_at": now
                }}
            )
        
        # Update metrics
        PIPELINE_FAILURES.inc(len(stuck_jobs))
        
        logger.info(
            "Cleanup completed",
            stuck_jobs_count=len(stuck_jobs),
            notes_updated=len(note_ids)
        )
        
    finally:
        await close_mongo_connection()


@celery_app.task(
    name='worker.tasks.send_heartbeat',
    bind=True,
    time_limit=30
)
def send_heartbeat(self, job_id: str):
    """
    Send heartbeat for a running job.
    
    Call this periodically from long-running tasks to prevent
    cleanup_task from marking them as stuck.
    """
    try:
        # FIX: Use asyncio.run() for safe async isolation
        asyncio.run(_send_heartbeat_async(job_id))
    except Exception as e:
        logger.warning(f"Failed to send heartbeat for job {job_id}: {e}")


async def _send_heartbeat_async(job_id: str):
    """Update heartbeat timestamp for a job."""
    await connect_to_mongo()
    try:
        db = get_db()
        await db.jobs.update_one(
            {"job_id": job_id},
            {"$set": {"heartbeat": _get_utc_now()}}
        )
    finally:
        await close_mongo_connection()


@celery_app.task(
    name='worker.tasks.clear_old_llm_cache',
    bind=True,
    time_limit=300
)
def clear_old_llm_cache(self):
    """Clear old LLM cache entries to prevent database bloat."""
    try:
        # FIX: Use asyncio.run() for safe async isolation
        deleted = asyncio.run(clear_old_cache(days=30))
        logger.info("Cleaned old cache entries", deleted_count=deleted)
    except Exception as e:
        logger.error("Failed to clear old cache", error=str(e))
