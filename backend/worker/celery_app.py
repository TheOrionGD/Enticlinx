from celery import Celery
from celery.schedules import crontab
from celery import signals
from core.config import settings
import structlog

logger = structlog.get_logger()

celery_app = Celery(
    "entityease_worker",
    broker=settings.REDIS_URI,
    backend=settings.REDIS_URI,
    include=['worker.tasks']
)

# Celery configuration with reliability features
# NOTE: For production stability with async MongoDB (Motor) operations,
# it's recommended to run workers with --concurrency=2 to limit concurrent
# tasks per process and avoid event loop contention. Higher concurrency
# may increase connection pool pressure.
celery_app.conf.update(
    task_serializer='json',
    accept_content=['json'],
    result_serializer='json',
    timezone='UTC',
    enable_utc=True,
    # Task defaults with timeouts and retries
    task_soft_time_limit=60,  # Soft timeout: graceful shutdown attempt
    task_time_limit=120,  # Hard timeout: force kill task
    task_max_retries=3,
    task_default_retry_delay=5,  # Initial retry delay
    # Worker settings
    # Worker settings
    worker_prefetch_multiplier=1,
    task_acks_late=True,
    worker_max_tasks_per_child=1000,
    # Result backend settings with expiration
    result_expires=3600,  # Results expire after 1 hour
    # Enable task track started to monitor processing state
    task_track_started=True,
    # Periodic task schedule for cleanup
    beat_schedule={
        'cleanup-stuck-jobs': {
            'task': 'worker.tasks.cleanup_stuck_jobs',
            'schedule': crontab(minute='*/5'),  # Run every 5 minutes
        },
        'clear-old-cache': {
            'task': 'worker.tasks.clear_old_llm_cache',
            'schedule': crontab(hour=2, minute=0),  # Run at 2 AM daily
        },
    }
)


# ─────────────────────────────────────────────────────────────────────────────
# Worker Signal Handlers - Event Loop & Connection Lifecycle
# ─────────────────────────────────────────────────────────────────────────────


@signals.worker_ready.connect
def on_worker_ready(sender=None, **kwargs):
    """
    Signal: Worker process is ready to accept tasks.
    Initialize the persistent event loop and MongoDB connection for this worker.
    """
    logger.info("Celery worker ready - initializing persistent event loop and database")
    from worker.loop_utils import get_or_create_worker_loop, run_async_in_worker_loop
    from database.mongodb import connect_to_mongo
    
    # 1. Initialize Loop
    loop = get_or_create_worker_loop()
    
    # 2. Pre-initialize MongoDB (Blocking initialization before tasks start)
    try:
        run_async_in_worker_loop(connect_to_mongo())
        logger.info("MongoDB pre-initialized and verified in worker loop", loop_id=id(loop))
    except Exception as e:
        logger.critical("CRITICAL: Failed to initialize MongoDB during worker startup", error=str(e))


@signals.worker_shutdown.connect
def on_worker_shutdown(sender=None, **kwargs):
    """
    Signal: Worker process is shutting down.
    Close the event loop and all connections gracefully.
    """
    logger.info("Celery worker shutting down - closing event loop and connections")
    
    # Close MongoDB connection
    try:
        import asyncio
        from database.mongodb import close_mongo_connection
        loop = asyncio.get_event_loop()
        if not loop.is_closed():
            loop.run_until_complete(close_mongo_connection())
            logger.info("MongoDB connection closed")
    except Exception as e:
        logger.warning("Error closing MongoDB during shutdown", error=str(e))
    
    # Close event loop
    try:
        from worker.loop_utils import close_worker_loop
        close_worker_loop()
        logger.info("Worker event loop closed")
    except Exception as e:
        logger.warning("Error closing worker loop", error=str(e))


@signals.task_prerun.connect
def on_task_prerun(sender=None, task_id=None, task=None, **kwargs):
    """
    Signal: Before a task runs.
    Ensure the persistent event loop is active for this task.
    """
    task_name = task.name if task else "unknown"
    logger.debug("Task prerun - ensuring event loop is ready", task_name=task_name, task_id=task_id)
    try:
        from worker.loop_utils import get_or_create_worker_loop
        loop = get_or_create_worker_loop()
        logger.debug("Event loop ready for task", task_name=task_name, loop_id=id(loop))
    except Exception as e:
        logger.error("Failed to initialize event loop before task", task_name=task_name, error=str(e))


@signals.task_postrun.connect
def on_task_postrun(sender=None, task_id=None, task=None, retval=None, state=None, **kwargs):
    """
    Signal: After a task completes.
    Log completion status but keep connections open for next task.
    """
    status = "SUCCESS" if state == "SUCCESS" else state
    task_name = task.name if task else "unknown"
    logger.debug("Task completed", task_name=task_name, task_id=task_id, status=status)


# Alias `app` for compatibility with tests and other tooling.
app = celery_app

