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
import structlog  # type: ignore
from datetime import datetime, timezone, timedelta
from bson import ObjectId  # type: ignore

from worker.celery_app import celery_app  # type: ignore
from database.mongodb import connect_to_mongo, close_mongo_connection, get_db, get_async_db  # type: ignore
from models.job import JobStatus  # type: ignore
from services.extraction_service import process_extraction  # type: ignore
from services.llm_cache_service import clear_old_cache  # type: ignore
from utils.metrics import PIPELINE_FAILURES  # type: ignore

logger = structlog.get_logger()  # type: ignore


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
    from services.job_service import atomic_transition
    await atomic_transition(
        job_id=job_id,
        from_status=JobStatus.PROCESSING,
        to_status=JobStatus.FAILED,
        extra_fields={"error_message": str(error)[:500]}
    )
    logger.info("Job marked as failed atomically", job_id=job_id)


async def execute_extraction_task(job_id: str, note_id: str, note_text: str):
    """
    Deterministic task execution:
    1. Fetch Job from Truth Store (Mandatory)
    2. Validate State (QUEUED or PENDING)
    3. Transition to PROCESSING
    4. Process and Complete
    """
    await connect_to_mongo()
    db = await get_async_db()
    
    try:
        # Step 1: Mandatory Job Fetch
        existing_job = await db.jobs.find_one({"job_id": job_id})
        
        if not existing_job:
            logger.critical("CRITICAL INTEGRITY VIOLATION: Task received for non-existent job", job_id=job_id)
            # Cannot update state if document doesn't exist. Fail fast.
            raise RuntimeError(f"System integrity violation: Job {job_id} not found in MongoDB")

        current_status = existing_job.get("status")
        logger.info("Task picked up by worker", job_id=job_id, current_status=current_status)

        # Step 2 & 3: Atomic Transition to PROCESSING
        from services.job_service import atomic_transition
        
        # We allow transitions from QUEUED (preferred) or PENDING (fallback)
        success = await atomic_transition(
            job_id=job_id,
            from_status=JobStatus.QUEUED,
            to_status=JobStatus.PROCESSING
        )
        if not success:
            success = await atomic_transition(
                job_id=job_id,
                from_status=JobStatus.PENDING,
                to_status=JobStatus.PROCESSING
            )
        
        if not success:
            if current_status == JobStatus.PROCESSING:
                logger.info("Idempotent pick-up: Job already being processed", job_id=job_id)
                return
            elif current_status in [JobStatus.COMPLETED, JobStatus.FAILED]:
                logger.info("Job already reached final state, skipping task", job_id=job_id, status=current_status)
                return
            else:
                logger.critical("CRITICAL: Invalid job state for processing", job_id=job_id, status=current_status)
                raise RuntimeError(f"Invalid job state transition attempted from {current_status}")

        logger.info("Transitioned to PROCESSING atomically", job_id=job_id)
        
        # Step 4: Process extraction
        try:
            logger.info("Executing clinical extraction pipeline", note_id=note_id, job_id=job_id)
            result = await process_extraction(
                note_id=note_id,
                note_text=note_text,
                job_id=job_id
            )
        except Exception as e:
            logger.error("Extraction pipeline crashed", error=str(e), job_id=job_id)
            await update_job_failed(job_id, note_id, str(e))
            raise
        # Result handling is mostly handled within process_extraction (which calls atomic_transition to COMPLETED)
        if not result.get("success"):
            logger.error("Extraction service reported failure", error=result.get("error"), job_id=job_id)
            # update_job_failed already called inside process_extraction or by the try/except block
                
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
    Celery task for entity extraction with production-grade retries.
    """
    async def _run_task():
        await connect_to_mongo()
        try:
            db = await get_async_db()
            job = await db.jobs.find_one({"job_id": job_id})
            if not job:
                return "RETRY_NOT_FOUND"
            
            # Execute the core extraction logic
            # Note: execute_extraction_task currently handles its own connect/close,
            # which is redundant but safe since our new connect_to_mongo handles it.
            await execute_extraction_task(job_id, note_id, note_text)
            return "SUCCESS"
        finally:
            await close_mongo_connection()

    try:
        result = asyncio.run(_run_task())
        
        if result == "RETRY_NOT_FOUND":
            logger.warning("Job not persisted yet, retrying...", job_id=job_id, attempt=self.request.retries)
            raise self.retry(countdown=5, max_retries=5)
            
    except Exception as exc:
        if isinstance(exc, celery_app.backend.Retry):
            raise
            
        logger.error(
            "Task failed, retrying",
            job_id=job_id,
            error=str(exc),
            retries=self.request.retries,
            max_retries=self.max_retries
        )
        
        PIPELINE_FAILURES.inc()
        
        # After max retries, mark as permanently failed
        if self.request.retries >= self.max_retries:
            logger.error("Max retries exceeded, marking job as permanently failed", job_id=job_id)
            asyncio.run(update_job_failed(job_id, note_id, f"Max retries exceeded: {str(exc)}"))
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
    """
    async def _run():
        await connect_to_mongo()
        try:
            await _cleanup_stuck_jobs_async()
        finally:
            await close_mongo_connection()

    try:
        asyncio.run(_run())
        logger.info("Cleanup task completed successfully")
    except Exception as e:
        logger.error("Failed to cleanup stuck jobs", error=str(e))


async def _cleanup_stuck_jobs_async():
    """
    Find and mark stuck jobs as failed.
    """
    from services.job_service import check_stuck_jobs
    await check_stuck_jobs()
    logger.info("Completed async cleanup of stuck processing jobs")


@celery_app.task(
    name='worker.tasks.send_heartbeat',
    bind=True,
    time_limit=30
)
def send_heartbeat(self, job_id: str):
    """
    Send heartbeat for a running job.
    """
    async def _run():
        await connect_to_mongo()
        try:
            await _send_heartbeat_async(job_id)
        finally:
            await close_mongo_connection()

    try:
        asyncio.run(_run())
    except Exception as e:
        logger.warning(f"Failed to send heartbeat for job {job_id}: {e}")


async def _send_heartbeat_async(job_id: str):
    """Update heartbeat timestamp for a job."""
    await connect_to_mongo()
    try:
        db = await get_async_db()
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
    async def _run():
        await connect_to_mongo()
        try:
            return await clear_old_cache(days=30)
        finally:
            await close_mongo_connection()

    try:
        deleted = asyncio.run(_run())
        logger.info("Cleaned old cache entries", deleted_count=deleted)
    except Exception as e:
        logger.error("Failed to clear old cache", error=str(e))


async def test_celery_connection() -> bool:
    """
    Test Celery connection for startup validation.
    Checks broker connectivity first, then optionally tests a ping if in production.
    """
    try:
        # 1. Check Broker Connectivity (Redis)
        # celery_app.connection() returns a connection object, but doesn't actually connect until needed.
        # We can use it to verify the URL and basic reachability.
        with celery_app.connection_or_acquire() as conn:
            conn.ensure_connection(max_retries=2)
        
        # 2. Try to ping worker (only fail on timeout in production)
        try:
            result = celery_app.send_task('worker.tasks.test_ping')
            response = result.get(timeout=5)
            if response == "pong":
                return True
        except Exception as e:
            from core.config import settings
            if settings.IS_PRODUCTION:
                logger.error("Celery worker ping failed in production", error=str(e))
                return False
            else:
                logger.warning("Celery worker not responding to ping, but broker is reachable", error=str(e))
                return True # Allow startup in non-prod if broker is OK
        
        return False
    except Exception as e:
        logger.error("Celery broker connection failed", error=str(e))
        return False


@celery_app.task(name='worker.tasks.test_ping')
def test_ping():
    """Simple ping task for connection testing."""
    return "pong"
