import database.mongodb as _mongodb
from models.job import JobStatus
from datetime import datetime, timezone, timedelta
import structlog

logger = structlog.get_logger()


async def get_job_status(job_id: str) -> dict | None:
    db = _mongodb.get_db()
    if not db:
        return None

    job = await db.jobs.find_one({"job_id": job_id})
    if not job:
        return None

    return {
        "jobId": job["job_id"],
        "status": job["status"],
        "progress": (
            100 if job["status"] == JobStatus.COMPLETED
            else 50 if job["status"] == JobStatus.PROCESSING
            else 0
        ),
        "result": job.get("result"),
        "error": job.get("error_message")
    }


async def update_job_status(job_id: str, status: str, result: dict = None, error: str = None):
    db = _mongodb.get_db()
    if not db:
        return

    update_data = {
        "status": status,
        "updated_at": datetime.now(timezone.utc)
    }

    if result is not None:
        update_data["result"] = result
    if error is not None:
        update_data["error_message"] = error

    await db.jobs.update_one({"job_id": job_id}, {"$set": update_data})
    logger.info(f"Updated job {job_id} status to {status}")


async def check_stuck_jobs():
    """Mark PROCESSING jobs stuck for >10 min as FAILED using a single update_many."""
    db = _mongodb.get_db()
    if not db:
        return

    cutoff = datetime.now(timezone.utc) - timedelta(minutes=10)

    await db.jobs.update_many(
        {
            "status": JobStatus.PROCESSING,
            "updated_at": {"$lt": cutoff}
        },
        {
            "$set": {
                "status": JobStatus.FAILED,
                "error_message": "Job timeout: exceeded threshold",
                "updated_at": datetime.now(timezone.utc)
            }
        }
    )
    logger.info("check_stuck_jobs: updated stuck processing jobs to failed")
