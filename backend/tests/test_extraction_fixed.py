import pytest

@pytest.mark.asyncio
async def test_extraction_success(async_client, mock_auth, mock_db, monkeypatch):
    mock_db.users.find_one.return_value = {"email": "clinician@example.com", "role": "clinician"}
    mock_db.notes.find_one.return_value = {"_id": "note123", "content": "Patient has a headache."}
    mock_db.extractions.find_one.return_value = None
    
    # Mock extraction service instead of gemini (endpoint uses job service)
    from services import extraction_service
    async def mock_trigger(note_id, note_text, user_email):
        return {"success": True, "data": {"entities": [{"text": "headache", "type": "Symptom", "confidence": 0.9}]}}
    monkeypatch.setattr(extraction_service, "trigger_extraction_async", mock_trigger)
    
    response = await async_client.post("/api/v1/extraction", 
        json={"note_id": "note123", "note_text": "Patient has a headache."},
        headers={"Authorization": "Bearer valid_token"}
    )
    
    assert response.status_code == 200
    assert response.json()["success"] is True

@pytest.mark.asyncio
async def test_extraction_fallback(async_client, mock_auth, mock_db, monkeypatch):
    """Test extraction when note is not found in DB (uses provided note_text)"""
    mock_db.users.find_one.return_value = {"email": "clinician@example.com", "role": "clinician"}
    mock_db.notes.find_one.return_value = None  # Note not found
    mock_db.extractions.find_one.return_value = None
    mock_db.extractions.insert_one.return_value.inserted_id = "ext123"
    
    # Mock extraction service fallback - note not found triggers fallback to note_text
    from services import extraction_service
    async def mock_trigger(note_id, note_text, user_email):
        return {"success": True, "job_id": "fallback-job-123", "message": "Extraction job started"}
    monkeypatch.setattr(extraction_service, "trigger_extraction_async", mock_trigger)
    
    response = await async_client.post("/api/v1/extraction", 
        json={"note_id": "note123", "note_text": "Patient has a headache."},
        headers={"Authorization": "Bearer valid_token"}
    )
    
    assert response.status_code == 200
    assert response.json()["success"] is True
    assert "job_id" in response.json()["data"]
