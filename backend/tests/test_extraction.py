import pytest
from unittest.mock import MagicMock
from bson import ObjectId

VALID_NOTE_ID = "507f1f77bcf86cd799439011"
DOCTOR_EMAIL = "doctor@example.com"

@pytest.mark.asyncio
async def test_extraction_success(async_client, mock_auth, test_mongodb, monkeypatch):
    """Test successful extraction trigger (job queued)"""
    # Note: user is already seeded in conftest.py (doctor@example.com)
    
    # Insert note for extraction
    await test_mongodb.notes.insert_one({
        "_id": ObjectId(VALID_NOTE_ID),
        "content": "Patient has a headache.",
        "user_id": str(mock_auth["_id"])
    })
    
    # Mock celery delay to succeed
    mock_task = MagicMock()
    monkeypatch.setattr("worker.tasks.extract_entities_task.delay", mock_task.delay)
    
    response = await async_client.post("/api/v1/extraction", 
        params={"user_email": DOCTOR_EMAIL},
        json={"note_id": VALID_NOTE_ID, "note_text": "Patient has a headache."}
    )
    
    assert response.status_code == 200
    assert response.json()["success"] is True
    assert "job_id" in response.json()["data"]
    assert mock_task.delay.called

@pytest.mark.asyncio
async def test_extraction_broker_failure(async_client, mock_auth, test_mongodb, monkeypatch):
    """Test extraction endpoint when Celery broker is offline"""
    await test_mongodb.notes.insert_one({
        "_id": ObjectId(VALID_NOTE_ID),
        "content": "Patient has a headache.",
        "user_id": str(mock_auth["_id"])
    })
    
    # Mock celery task.delay to raise exception
    def mock_delay_fail(*args, **kwargs):
        raise Exception("Broker connection failed")
    
    monkeypatch.setattr("worker.tasks.extract_entities_task.delay", mock_delay_fail)
    
    response = await async_client.post("/api/v1/extraction", 
        params={"user_email": DOCTOR_EMAIL},
        json={"note_id": VALID_NOTE_ID, "note_text": "Patient has a headache."}
    )
    
    # API returns success: False when queueing fails
    assert response.status_code == 200
    assert response.json()["success"] is False

@pytest.mark.asyncio
async def test_extraction_invalid_note_id(async_client, mock_auth, test_mongodb, monkeypatch):
    """Test extraction with note_text directly when note_id is not in DB"""
    # Ensure note does NOT exist
    await test_mongodb.notes.delete_many({"_id": ObjectId(VALID_NOTE_ID)})
    
    response = await async_client.post("/api/v1/extraction", 
        params={"user_email": DOCTOR_EMAIL},
        json={"note_id": "507f1f77bcf86cd799439099", "note_text": "Patient has a headache."}
    )
    assert response.status_code == 404

@pytest.mark.asyncio
async def test_extraction_text_only_success(async_client, mock_auth, test_mongodb, monkeypatch):
    """Test extraction when NO note_id is provided (uses note_text)."""
    # Mock celery delay to succeed
    mock_task = MagicMock()
    monkeypatch.setattr("worker.tasks.extract_entities_task.delay", mock_task.delay)
    
    response = await async_client.post("/api/v1/extraction", 
        params={"user_email": DOCTOR_EMAIL},
        json={"note_text": "Patient has severe headache."}
    )
    
    assert response.status_code == 200
    assert response.json()["success"] is True
    assert mock_task.delay.called

@pytest.mark.asyncio
async def test_job_pipeline_determinism(async_client, mock_auth, test_mongodb, monkeypatch):
    """
    STRICT PIPELINE TEST:
    Verifies DB INSERT -> TASK ENQUEUE -> MARK QUEUED sequence.
    """
    from models.job import JobStatus
    
    # 1. Setup Note
    await test_mongodb.notes.insert_one({
        "_id": ObjectId(VALID_NOTE_ID),
        "content": "Patient has a severe headache and fever.",
        "user_id": str(mock_auth["_id"])
    })
    
    # 2. Mock Celery to capture state AT THE MOMENT of dispatch
    captured_status = None
    
    async def mock_delay(job_id, note_id, text):
        nonlocal captured_status
        # Verify job exists in DB BEFORE task is dispatched
        job = await test_mongodb.jobs.find_one({"job_id": job_id})
        assert job is not None, "CRITICAL: Job must exist in DB before Celery dispatch"
        captured_status = job.get("status")
        # In our refactored pipeline, job starts as PENDING when dispatch occurs
        assert captured_status == JobStatus.PENDING, "Job must be in PENDING state during dispatch"

    monkeypatch.setattr("worker.tasks.extract_entities_task.delay", mock_delay)
    
    # 3. Trigger Extraction
    response = await async_client.post("/api/v1/extraction", 
        params={"user_email": DOCTOR_EMAIL},
        json={"note_id": VALID_NOTE_ID}
    )
    
    # 4. Verify Final API State
    assert response.status_code == 200
    job_id = response.json()["data"]["job_id"]
    
    # Verify job reached QUEUED state after API finished
    final_job = await test_mongodb.jobs.find_one({"job_id": job_id})
    assert final_job["status"] == JobStatus.QUEUED
    assert final_job["job_id"] == str(final_job["_id"]), "job_id must match string version of _id"


@pytest.mark.asyncio
async def test_worker_integrity_violation(test_mongodb, monkeypatch):
    """
    WORKER INTEGRITY TEST:
    Verifies that worker raises CRITICAL error if job is missing.
    """
    from worker.tasks import execute_extraction_task
    
    # Attempt to execute task for a job_id that does NOT exist
    missing_job_id = "non_existent_job_123"
    
    with pytest.raises(RuntimeError) as excinfo:
        await execute_extraction_task(missing_job_id, VALID_NOTE_ID, "Some text")
    
    assert "System integrity violation" in str(excinfo.value)
    assert missing_job_id in str(excinfo.value)
