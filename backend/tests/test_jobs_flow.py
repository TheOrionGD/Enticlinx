import pytest
from unittest.mock import AsyncMock, patch
from bson import ObjectId

@pytest.mark.asyncio
async def test_job_creation_and_status_tracking(test_mongodb, mock_auth):
    """Test job creation and status updates"""
    from services.extraction_service import trigger_extraction_async
    from models.job import JobStatus
    
    user_email = "test@example.com"
    note_id = "507f1f77bcf86cd799439011"
    note_text = "Test note content"
    
    # Trigger extraction
    result = await trigger_extraction_async(note_id, note_text, user_email)
    
    assert result["success"] is True
    assert "job_id" in result
    
    job_id = result["job_id"]
    
    # Verify job created
    job = await test_mongodb.jobs.find_one({"job_id": job_id})
    assert job is not None
    assert job["status"] == JobStatus.QUEUED
    assert job["note_id"] == note_id

@pytest.mark.asyncio
async def test_job_completion_flow(test_mongodb):
    """Test complete job execution flow"""
    from worker.tasks import execute_extraction_task
    from models.job import JobStatus
    
    job_id = "test_job_123"
    note_id = "507f1f77bcf86cd799439011"
    note_text = "Patient has hypertension."
    
    # Create initial job
    job = {
        "_id": ObjectId(),
        "job_id": job_id,
        "note_id": note_id,
        "status": JobStatus.QUEUED,
        "created_at": "2024-01-01T00:00:00Z"
    }
    await test_mongodb.jobs.insert_one(job)
    
    # Insert note so worker can fetch text
    await test_mongodb.notes.insert_one({
        "_id": ObjectId(note_id),
        "content": note_text
    })
    
    # Execute task
    await execute_extraction_task(job_id)
    
    # Verify job completed
    updated_job = await test_mongodb.jobs.find_one({"job_id": job_id})
    assert updated_job["status"] == JobStatus.COMPLETED
    assert "result" in updated_job
    assert updated_job["result"]["entities"] is not None

@pytest.mark.asyncio
async def test_job_failure_handling(test_mongodb):
    """Test job failure scenarios"""
    from worker.tasks import execute_extraction_task
    from models.job import JobStatus
    
    job_id = "test_job_fail"
    note_id = "507f1f77bcf86cd799439011"
    invalid_note_text = ""
    
    # Create initial job
    job = {
        "_id": ObjectId(),
        "job_id": job_id,
        "note_id": note_id,
        "status": JobStatus.QUEUED
    }
    await test_mongodb.jobs.insert_one(job)
    
    # Insert note so worker can fetch text
    await test_mongodb.notes.insert_one({
        "_id": ObjectId(note_id),
        "content": invalid_note_text
    })
    
    # Execute task (should handle gracefully)
    await execute_extraction_task(job_id)
    
    # Verify job status
    updated_job = await test_mongodb.jobs.find_one({"job_id": job_id})
    assert updated_job["status"] in [JobStatus.COMPLETED, JobStatus.FAILED]

@pytest.mark.asyncio
async def test_celery_task_retry_logic():
    """Test Celery task retry configuration"""
    from worker.tasks import extract_entities_task
    assert extract_entities_task.max_retries == 3

@pytest.mark.asyncio
async def test_job_timeout_protection():
    """Test job timeout protection"""
    from services.job_service import check_stuck_jobs
    from datetime import datetime, timezone, timedelta
    
    with patch('services.job_service.get_async_db') as mock_get_db:
        mock_db = AsyncMock()
        mock_get_db.return_value = mock_db
        
        cutoff_mock = datetime.now(timezone.utc) - timedelta(minutes=15)
        stuck_jobs = [
            {
                "_id": ObjectId(),
                "job_id": "stuck_1",
                "status": "processing",
                "updated_at": cutoff_mock
            }
        ]
        
        mock_cursor = AsyncMock()
        mock_cursor.to_list.return_value = stuck_jobs
        mock_db.jobs.find.return_value = mock_cursor
        
        await check_stuck_jobs()
        mock_db.jobs.update_many.assert_called()

@pytest.mark.asyncio
async def test_concurrent_job_processing(test_mongodb):
    """Test handling multiple concurrent jobs with valid ObjectIds"""
    from services.extraction_service import trigger_extraction_async
    
    jobs = []
    for i in range(3):
        # Use valid 24-char hex strings
        n_id = "507f1f77bcf86cd79943901" + str(i)
        result = await trigger_extraction_async(n_id, f"Content {i}", "test@example.com")
        jobs.append(result["job_id"])
    
    for job_id in jobs:
        job = await test_mongodb.jobs.find_one({"job_id": job_id})
        assert job is not None
        assert job["status"] in ["pending", "queued"]
