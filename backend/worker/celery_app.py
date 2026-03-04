import os
from celery import Celery
from core.config import settings

celery_app = Celery(
    "entityease_worker",
    broker=settings.REDIS_URI,
    backend=settings.REDIS_URI,
    include=['worker.tasks']
)

celery_app.conf.update(
    task_serializer='json',
    accept_content=['json'],
    result_serializer='json',
    timezone='UTC',
    enable_utc=True,
)
