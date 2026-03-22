import os
from celery import Celery
from celery.schedules import crontab
from core.config import settings

celery_app = Celery(
    "entityease_worker",
    broker=settings.REDIS_URI,
    backend=settings.REDIS_URI,
    include=['worker.tasks']
)

# Celery configuration with reliability features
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
    worker_prefetch_multiplier=4,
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

# Alias `app` for compatibility with tests and other tooling.
app = celery_app
