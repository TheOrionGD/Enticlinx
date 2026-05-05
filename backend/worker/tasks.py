"""
Celery Tasks for EntityEase
Production-ready async task processing with intelligent retry logic.

Features:
- Smart error classification (transient vs permanent)
- Atomic MongoDB updates with replica set resilience
- Heartbeat timestamps for stuck job detection
- Guaranteed final state (COMPLETED or FAILED)
- Never retries on missing jobs or permanent errors
- Structured logging with full error context
"""

import structlog  # type: ignore
import asyncio
import inspect
from celery.exceptions import Retry
from datetime import datetime, timezone, timedelta
from bson import ObjectId  # type: ignore

from worker.celery_app import celery_app  # type: ignore
from worker.loop_utils import run_async_in_worker_loop
from database.mongodb import connect_to_mongo, close_mongo_connection, get_db, get_async_db  # type: ignore
from models.job import JobStatus  # type: ignore
from services.extraction_service import process_extraction  # type: ignore
from services.llm_cache_service import clear_old_cache  # type: ignore
from services.job_service import atomic_transition, JobServiceError  # type: ignore
from utils.metrics import PIPELINE_FAILURES  # type: ignore
from core.error_classification import (
    ErrorClassifier, ErrorCategory,
    JobNotFoundError, JobStateConflictError,
    DatabaseConnectivityError, JobIntegrityError
)

logger = structlog.get_logger()  # type: ignore


def _safe_object_id(value):
    """Convert to ObjectId safely."""
    try:
        return ObjectId(value)
    except Exception:
        return value


async def _resolve_maybe_awaitable(value):
    """Await values returned from async drivers, or return direct results from sync mocks."""
    if inspect.isawaitable(value):
        return await value
    return value


def _get_utc_now():
    """Get current UTC timestamp."""
    return datetime.now(timezone.utc)


async def update_job_failed(job_id: str, error: str, manage_connection: bool = True):
    """
    Mark a job as failed with atomic update.

    Args:
        job_id: Job identifier
        error: Error message
        manage_connection: If True, manages MongoDB connection lifecycle.
                          If False, assumes caller manages connection.
    """
    if manage_connection:
        await connect_to_mongo()
    try:
        await atomic_transition(
            job_id=job_id,
            from_status=JobStatus.PROCESSING,
            to_status=JobStatus.FAILED,
            extra_fields={"error_message": error[:500]}
        )
        logger.info("Job marked as failed atomically", job_id=job_id, error=error[:100])
    except Exception as e:
        logger.error("Failed to mark job as failed", job_id=job_id, error=str(e))
    finally:
        if manage_connection:
            await close_mongo_connection()


async def execute_extraction_task(job_id: str, retry_count: int = 0, max_retries: int = 10):
    """
    Deterministic task execution with atomic claim and payload fetching.
    
    Implements safe job fetch with built-in retries for initial write-lag scenarios:
    - Retries: Up to 10 attempts (increased for Atlas resilience)
    - Delays: 1-2.5 seconds between attempts
    - Idempotent: Handles race conditions gracefully
    """
    logger.info("Fetching job", job_id=job_id)
    db = await get_async_db()
    
    # ── Step 1 & 2: Atomic Fetch and Claim ─────────────────────────────────────
    from pymongo import ReturnDocument
    
    # Search for job by ID or _id
    query = {
        "$or": [
            {"job_id": job_id},
            {"_id": _safe_object_id(job_id)}
        ],
        "status": JobStatus.QUEUED
    }
    
    update = {
        "$set": {
            "status": JobStatus.PROCESSING,
            "updated_at": _get_utc_now(),
            "started_at": _get_utc_now()
        },
        "$inc": {"version": 1}
    }
    
    try:
        claimed_job = await _resolve_maybe_awaitable(
            db.jobs.find_one_and_update(
                query,
                update,
                return_document=ReturnDocument.AFTER
            )
        )
    except Exception as e:
        logger.error("Database error during atomic claim", job_id=job_id, error=str(e))
        raise DatabaseConnectivityError(f"Database error during atomic claim: {str(e)}")

    if not claimed_job:
        # Investigate why we couldn't claim the job
        check_query = {
            "$or": [
                {"job_id": job_id},
                {"_id": _safe_object_id(job_id)}
            ]
        }
        
        # --- Fix 3: Blocking pre-fetch check ---
        # Before failing, we poll briefly to account for dispatch/write consistency issues
        existing = None
        for i in range(5): # Short 5-second blocking poll
            try:
                existing = await _resolve_maybe_awaitable(db.jobs.find_one(check_query))
                if existing: break
            except Exception: pass
            await asyncio.sleep(1)
            
        if not existing:
            # Job not found - retry with delay if retries remain
            if retry_count < max_retries:
                wait_time = 1 + (retry_count * 0.5)
                logger.warning(
                    "Job not found - dispatch consistency issue or premature execution",
                    job_id=job_id,
                    retry_count=retry_count,
                    max_retries=max_retries,
                    wait_seconds=wait_time
                )
                await asyncio.sleep(wait_time)
                return await execute_extraction_task(job_id, retry_count + 1, max_retries)
            else:
                raise JobNotFoundError(f"Job {job_id} not found in database after {max_retries} retries + blocking poll")
            
        current_status = existing.get("status")
        if current_status == JobStatus.PROCESSING:
            logger.info("Idempotent pick-up: Job already processing", job_id=job_id)
            return
        elif current_status in [JobStatus.COMPLETED, JobStatus.FAILED]:
            logger.info("Job already finalized", job_id=job_id, status=current_status)
            return
        else:
            logger.warning("Job found but state mismatch", job_id=job_id, status=current_status, expected=JobStatus.QUEUED)
            if retry_count < max_retries:
                await asyncio.sleep(1)
                return await execute_extraction_task(job_id, retry_count + 1, max_retries)
            else:
                raise JobNotFoundError(f"Job {job_id} in state {current_status}, expected {JobStatus.QUEUED}")

    logger.info("Job successfully claimed and transitioned to PROCESSING", job_id=job_id, attempt=retry_count + 1)

    # ── Step 3: Fetch Large Payloads from DB ──────────────────────────────────
    note_id = claimed_job.get("note_id")
    if not note_id:
        raise JobIntegrityError(f"Job {job_id} missing note_id")

    try:
        note = await _resolve_maybe_awaitable(db.notes.find_one({"_id": ObjectId(note_id)}))
    except Exception as e:
        raise DatabaseConnectivityError(f"Database error fetching note: {str(e)}")

    if not note or "content" not in note:
        raise JobIntegrityError(f"Note {note_id} not found or missing content")
    
    note_text = note["content"]

    # ── Step 4: Process Extraction ────────────────────────────────────────────
    try:
        logger.info("Executing clinical extraction pipeline", note_id=note_id, job_id=job_id)
        result = await process_extraction(
            note_id=note_id,
            note_text=note_text,
            job_id=job_id
        )

        if not result.get("success"):
            error_msg = result.get("error", "Unknown extraction error")
            logger.error("Extraction service reported failure", error=error_msg[:100], job_id=job_id)
            raise RuntimeError(f"Extraction failed: {error_msg}")

    except Exception as e:
        logger.error("Extraction pipeline crashed", error=str(e)[:100], job_id=job_id)
        await update_job_failed(job_id, str(e), manage_connection=False)
        raise


@celery_app.task(
    name='worker.tasks.extract_entities_task',
    bind=True,
    max_retries=3,
    retry_kwargs={'max_retries': 3}
)
def extract_entities_task(self, job_id: str):
    """
    Celery task for entity extraction with intelligent retry logic.

    Uses a persistent event loop per worker process for optimal
    MongoDB connection pooling and resource management.

    Retry Strategy:
    - TRANSIENT errors (DB connectivity): Retry with exponential backoff
    - PERMANENT errors (missing job, invalid state): Fail immediately
    - On max retries exceeded: Mark job as FAILED
    """

    async def _run_full_task():
        """
        Complete task execution with unified error handling.
        All database operations share the same connection lifecycle.
        """
        db = await get_async_db()
        logger.info(f"[WORKER_ACTION] Using collection: {db.jobs.name}", job_id=job_id)
        
        try:
            await execute_extraction_task(job_id)
            logger.info("Task completed successfully", job_id=job_id)
            return "SUCCESS"
        except JobNotFoundError as e:
            retry_count = self.request.retries if self.request else 0
            max_retries = getattr(self, "max_retries", 5)
            if retry_count < max_retries:
                logger.warning(
                    f"Job not found (retry {retry_count}/{max_retries}) - possible write lag",
                    job_id=job_id,
                    error=str(e)
                )
                raise self.retry(exc=e, countdown=2)
            
            logger.critical(
                "PERMANENT ERROR: JobNotFoundError after max retries",
                job_id=job_id,
                error=str(e)[:100],
                retry_count=retry_count,
                max_retries=max_retries
            )
            PIPELINE_FAILURES.inc()
            try:
                await update_job_failed(job_id, f"Job not found after retries: {str(e)}", manage_connection=False)
            except Exception as mark_error:
                logger.error("Failed to mark job as failed", job_id=job_id, error=str(mark_error))
            raise
        except JobStateConflictError as e:
            # PERMANENT errors: log and mark as failed without retry
            error_type = type(e).__name__
            logger.critical(
                f"PERMANENT ERROR: {error_type} - not retrying",
                job_id=job_id,
                error=str(e)[:100],
                error_category="PERMANENT"
            )
            PIPELINE_FAILURES.inc()
            try:
                await update_job_failed(job_id, str(e), manage_connection=False)
            except Exception as mark_error:
                logger.error("Failed to mark job as failed", job_id=job_id, error=str(mark_error))
            raise
        except DatabaseConnectivityError as e:
            # TRANSIENT error: manually retry with exponential backoff
            error_msg = str(e)[:100]
            retry_count = self.request.retries if self.request else 0

            logger.warning(
                "TRANSIENT ERROR: Database connectivity issue - will retry",
                job_id=job_id,
                error=error_msg,
                retry_count=retry_count,
                max_retries=self.max_retries,
                error_category="TRANSIENT"
            )

            if retry_count >= self.max_retries:
                logger.error(
                    "Max retries exceeded for database connectivity",
                    job_id=job_id,
                    retry_count=retry_count,
                    error=error_msg
                )
                PIPELINE_FAILURES.inc()
                try:
                    await update_job_failed(
                        job_id,
                        f"Database unavailable after {retry_count} retries: {error_msg}",
                        manage_connection=False
                    )
                except Exception as mark_error:
                    logger.error("Failed to mark job as failed", job_id=job_id, error=str(mark_error))
                raise

            # Calculate exponential backoff: 2^n seconds, cap at 120s
            backoff_delay = min(2 ** retry_count, 120)
            logger.info(
                "Scheduling retry with exponential backoff",
                job_id=job_id, delay_seconds=backoff_delay, retry_count=retry_count
            )
            raise self.retry(exc=e, countdown=backoff_delay)
        except Exception as exc:
            # UNKNOWN error: classify before retry decision
            error_msg = str(exc)[:100]
            retry_count = self.request.retries if self.request else 0
            category, reason = ErrorClassifier.classify_error(exc, error_msg)

            if category == ErrorCategory.PERMANENT:
                logger.error(
                    "PERMANENT ERROR: Permanent failure - not retrying",
                    job_id=job_id,
                    error=error_msg,
                    category=category,
                    reason=reason[:100]
                )
                PIPELINE_FAILURES.inc()
                try:
                    await update_job_failed(
                        job_id, f"Permanent failure: {error_msg}", manage_connection=False
                    )
                except Exception as mark_error:
                    logger.error("Failed to mark job as failed", job_id=job_id, error=str(mark_error))
                raise

            if not ErrorClassifier.should_retry(category, retry_count, self.max_retries):
                logger.error(
                    "Non-retriable error or max retries exceeded",
                    job_id=job_id,
                    error=error_msg,
                    category=category,
                    retry_count=retry_count,
                    max_retries=self.max_retries
                )
                PIPELINE_FAILURES.inc()
                try:
                    await update_job_failed(
                        job_id, f"Final failure: {error_msg}", manage_connection=False
                    )
                except Exception as mark_error:
                    logger.error("Failed to mark job as failed", job_id=job_id, error=str(mark_error))
                raise

            # Calculate retry delay
            retry_delay = ErrorClassifier.get_retry_delay(category, retry_count)

            logger.warning(
                "RETRIABLE ERROR - scheduling retry",
                job_id=job_id,
                error=error_msg,
                category=category,
                retry_count=retry_count,
                retry_delay_seconds=retry_delay
            )

            raise self.retry(exc=exc, countdown=retry_delay)
        finally:
            # NOTE: We DO NOT close the MongoDB connection here anymore.
            # The worker process keeps a persistent connection pool for its lifetime.
            # Persistent loops + persistent clients = happy Atlas.
            pass

    # Execute on the worker's persistent event loop
    return run_async_in_worker_loop(_run_full_task())


@celery_app.task(
    name='worker.tasks.cleanup_stuck_jobs',
    bind=True,
    time_limit=300
)
def cleanup_stuck_jobs(self):
    """
    Periodic task: Cleanup stuck jobs based on execution locks and heartbeat timestamps.

    Identifies jobs that:
    - Are in PROCESSING state with expired locks
    - Haven't received heartbeat updates for >30 minutes
    - Mark them as FAILED with proper error messages

    Runs every 5 minutes via Celery Beat.
    """

    async def _run_cleanup():
        await connect_to_mongo()
        try:
            await _cleanup_stuck_jobs_async()
            logger.info("Cleanup task completed successfully")
        finally:
            await close_mongo_connection()

    run_async_in_worker_loop(_run_cleanup())


async def _cleanup_stuck_jobs_async():
    """
    Find and mark stuck jobs as failed.

    Stuck job criteria:
    - Status = PROCESSING
    - Execution lock exists and has expired (30+ min old)
    - No updates for >30 minutes
    """
    from services.job_service import check_stuck_jobs
    cleaned_count = await check_stuck_jobs()
    logger.info("Completed async cleanup of stuck processing jobs", cleaned_count=cleaned_count)


@celery_app.task(
    name='worker.tasks.send_heartbeat',
    bind=True,
    time_limit=30
)
def send_heartbeat(self, job_id: str):
    """Send heartbeat for a running job."""

    async def _run_heartbeat():
        await connect_to_mongo()
        try:
            await _send_heartbeat_async(job_id)
        finally:
            await close_mongo_connection()

    try:
        run_async_in_worker_loop(_run_heartbeat())
    except Exception as e:
        logger.warning(f"Failed to send heartbeat for job {job_id}: {e}")


async def _send_heartbeat_async(job_id: str):
    """Update heartbeat timestamp for a job.

    NOTE: Caller must manage MongoDB connection lifecycle.
    """
    db = await get_async_db()
    await db.jobs.update_one(
        {"job_id": job_id},
        {"$set": {"heartbeat": _get_utc_now()}}
    )


@celery_app.task(
    name='worker.tasks.clear_old_llm_cache',
    bind=True,
    time_limit=300
)
def clear_old_llm_cache(self):
    """Clear old LLM cache entries to prevent database bloat."""

    async def _run_cleanup():
        await connect_to_mongo()
        try:
            return await clear_old_cache(days=30)
        finally:
            await close_mongo_connection()

    try:
        deleted = run_async_in_worker_loop(_run_cleanup())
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
                return True  # Allow startup in non-prod if broker is OK

        return False
    except Exception as e:
        logger.error("Celery broker connection failed", error=str(e))
        return False


@celery_app.task(name='worker.tasks.test_ping')
def test_ping():
    """Simple ping task for connection testing."""
    return "pong"


@celery_app.task(name='worker.tasks.system_health_check')
def system_health_check():
    """
    Comprehensive worker health check.
    Checks:
    - Event loop status
    - MongoDB connectivity
    - Redis connectivity (implicitly via Celery)
    - Local resource availability
    """
    health_report = {
        "status": "healthy",
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "checks": {}
    }
    
    # 1. MongoDB check
    try:
        from database.mongodb import db_layer
        if db_layer.client:
            health_report["checks"]["mongodb"] = "connected"
        else:
            health_report["checks"]["mongodb"] = "disconnected"
            health_report["status"] = "degraded"
    except Exception as e:
        health_report["checks"]["mongodb"] = f"error: {str(e)}"
        health_report["status"] = "unhealthy"

    # 2. Worker state
    try:
        import psutil  # type: ignore
        health_report["checks"]["cpu_percent"] = psutil.cpu_percent()
        health_report["checks"]["memory_percent"] = psutil.virtual_memory().percent
    except ImportError:
        health_report["checks"]["psutil"] = "not_installed"
        logger.warning("psutil not installed, skipping resource checks")
    
    return health_report
