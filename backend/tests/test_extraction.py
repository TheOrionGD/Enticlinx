import pytest
from unittest.mock import AsyncMock, MagicMock
from bson import ObjectId

# Use a valid hex string for ObjectId tests
VALID_NOTE_ID = "507f1f77bcf86cd799439011"

@pytest.mark.asyncio
async def test_extraction_success(async_client, mock_auth, mock_db, monkeypatch):
    """Test successful extraction trigger (job queued)"""
    mock_db.users.find_one.return_value = {"email": "clinician@example.com", "role": "clinician"}
    mock_db.notes.find_one.return_value = {"_id": ObjectId(VALID_NOTE_ID), "content": "Patient has a headache."}
    
    # Mock celery delay to succeed
    mock_task = MagicMock()
    monkeypatch.setattr("worker.tasks.extract_entities_task.delay", mock_task.delay)
    
    response = await async_client.post("/api/v1/extraction", 
        json={"note_id": VALID_NOTE_ID, "note_text": "Patient has a headache."},
        headers={"Authorization": "Bearer valid_token"}
    )
    
    assert response.status_code == 200
    assert response.json()["success"] is True
    assert "job_id" in response.json()["data"]
    assert mock_task.delay.called

@pytest.mark.asyncio
async def test_extraction_broker_failure(async_client, mock_auth, mock_db, monkeypatch):
    """Test extraction endpoint when Celery broker is offline - task fails to queue"""
    mock_db.users.find_one.return_value = {"email": "clinician@example.com", "role": "clinician"}
    mock_db.notes.find_one.return_value = {"_id": ObjectId(VALID_NOTE_ID), "content": "Patient has a headache."}
    mock_db.jobs.insert_one.return_value.inserted_id = ObjectId()
    
    # Mock the actual celery task.delay to raise exception (broker down)
    def mock_delay_fail(*args, **kwargs):
        raise Exception("Broker connection failed")
    
    # Patch where the function is imported/used, not where it's defined
    monkeypatch.setattr("worker.tasks.extract_entities_task.delay", mock_delay_fail)
    
    response = await async_client.post("/api/v1/extraction", 
        json={"note_id": VALID_NOTE_ID, "note_text": "Patient has a headache."},
        headers={"Authorization": "Bearer valid_token"}
    )
    
    # When broker fails, the API returns success: False as the job was created but task queueing failed
    assert response.status_code == 200
    assert response.json()["success"] is False

@pytest.mark.asyncio
async def test_extraction_invalid_note_id(async_client, mock_auth, mock_db, monkeypatch):
    """Test extraction when note is not found (uses note_text directly)"""
    mock_db.users.find_one.return_value = {"email": "clinician@example.com", "role": "clinician"}
    # Note not found in DB, but note_text is provided so extraction proceeds
    mock_db.notes.find_one.return_value = None
    mock_db.extractions.find_one.return_value = None
    mock_db.jobs.insert_one.return_value.inserted_id = ObjectId()
    
    # This test verifies that when note_text is provided, the extraction proceeds
    # even if the note_id is invalid format
    response = await async_client.post("/api/v1/extraction", 
        json={"note_id": "invalid-id-format", "note_text": "Patient has a headache."},
        headers={"Authorization": "Bearer valid_token"}
    )
    # When note_text is provided, extraction proceeds successfully
    assert response.status_code == 200
    assert response.json()["success"] is True
