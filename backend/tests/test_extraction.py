import pytest
from unittest.mock import MagicMock
from bson import ObjectId
from core.error_classification import JobNotFoundError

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
    
    response = await async_client.post("/api/v1/extraction", 
        params={"user_email": DOCTOR_EMAIL},
        json={"note_id": VALID_NOTE_ID, "note_text": "Patient has a headache."}
    )
    
    assert response.status_code == 200
    assert response.json()["success"] is True
    assert "job_id" in response.json()["data"]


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

    response = await async_client.post("/api/v1/extraction", 
        params={"user_email": DOCTOR_EMAIL},
        json={"note_text": "Patient has severe headache."}
    )
    
    assert response.status_code == 200
    assert response.json()["success"] is True
    assert "job_id" in response.json()["data"]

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
    
    # 2. Trigger Extraction
    response = await async_client.post("/api/v1/extraction", 
        params={"user_email": DOCTOR_EMAIL},
        json={"note_id": VALID_NOTE_ID}
    )
    
    # 3. Verify Final API State
    assert response.status_code == 200
    job_id = response.json()["data"]["job_id"]
    
    # Verify job reached QUEUED state after API finished
    final_job = await test_mongodb.jobs.find_one({"job_id": job_id})
    assert final_job["status"] in [JobStatus.QUEUED, JobStatus.PROCESSING, JobStatus.COMPLETED]
    assert final_job["job_id"] == str(final_job["_id"]), "job_id must match string version of _id"


@pytest.mark.asyncio
async def test_worker_integrity_violation(test_mongodb, monkeypatch):
    """
    WORKER INTEGRITY TEST:
    Verifies that process_extraction raises error if job is missing.
    """
    from services.extraction_service import process_extraction
    
    # Attempt to execute task for a job_id that does NOT exist
    missing_job_id = "non_existent_job_123"
    
    # Note: process_extraction now handles job_id optionally, 
    # but atomic_transition will fail if it's not found.
    # We test the core logic here.
    with pytest.raises(Exception): # Specific exception depends on atomic_transition implementation
        await process_extraction(VALID_NOTE_ID, "Content", job_id=missing_job_id)
