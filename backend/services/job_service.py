from database.mongodb import get_db
from models.job import JobInDB, JobStatus
from datetime import datetime, timedelta
import structlog

logger = structlog.get_logger()

async def get_job_status(job_id: str) -> dict | None:
    db = get_db()
    if not db:
        return None

    job = await db.jobs.find_one({"job_id": job_id})
    if not job:
        return None

    return {
        "jobId": job["job_id"],
        "status": job["status"],
        "progress": 100 if job["status"] == JobStatus.COMPLETED else 50 if job["status"] == JobStatus.PROCESSING else 0,
        "result": job.get("result"),
        "error": job.get("error_message")
    }

async def update_job_status(job_id: str, status: str, result: dict = None, error: str = None):
    db = get_db()
    if not db:
        return

    update_data = {
        "status": status,
        "updated_at": {"$currentDate": {"$type": "date"}}
    }

    if result:
        update_data["result"] = result
    if error:
        update_data["error_message"] = error

    await db.jobs.update_one({"job_id": job_id}, {"$set": update_data})
    logger.info(f"Updated job {job_id} status to {status}")

async def check_stuck_jobs():
    db = get_db()
    if not db:
        return
    cutoff = datetime.utcnow() - timedelta(minutes=30)
    stuck_jobs = await db.jobs.find({
        "status": JobStatus.PROCESSING.value,
        "updated_at": {"$lt": cutoff}
    }).to_list(None)
    for job in stuck_jobs:
        await update_job_status(job["job_id"], JobStatus.FAILED.value, error="Job stuck for too long")
    logger.info(f"Checked stuck jobs, updated {len(stuck_jobs)} jobs to failed")
