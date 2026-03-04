import pytest
from unittest.mock import AsyncMock

@pytest.mark.asyncio
def test_extraction_success(client, mock_auth, mock_db, monkeypatch):
    mock_db.users.find_one.return_value = {"email": "doctor@example.com", "role": "doctor"}
    mock_db.notes.find_one.return_value = {"_id": "note123", "content": "Patient has a headache."}
    mock_db.extractions.find_one.return_value = None
    
    # Mock Gemini Service
    from services import gemini_service
    async def mock_extract(text):
        return {"success": True, "latency": 0.5, "data": {"entities": [{"text": "headache", "type": "Symptom", "confidence": 0.9, "icd11_code": ""}]}}
    monkeypatch.setattr(gemini_service, "extract_entities", mock_extract)
    
    response = client.post("/api/extraction", 
        json={"note_id": "note123", "note_text": "Patient has a headache."},
        headers={"Authorization": "Bearer doctor_token"}
    )
    
    assert response.status_code == 200
    assert response.json()["success"] is True
    assert len(response.json()["data"]["entities"]) == 1

@pytest.mark.asyncio
def test_extraction_fallback(client, mock_auth, mock_db, monkeypatch):
    mock_db.users.find_one.return_value = {"email": "doctor@example.com", "role": "doctor"}
    mock_db.notes.find_one.return_value = {"_id": "note123", "content": "Patient has a headache."}
    mock_db.extractions.find_one.return_value = None
    mock_db.extractions.insert_one.return_value.inserted_id = "ext123"
    
    from services import gemini_service
    async def mock_extract(text):
        return {"success": False, "latency": 0.5, "data": {"entities": []}, "error": "API Error"}
    monkeypatch.setattr(gemini_service, "extract_entities", mock_extract)
    
    response = client.post("/api/extraction", 
        json={"note_id": "note123", "note_text": "Patient has a headache."},
        headers={"Authorization": "Bearer doctor_token"}
    )
    
    assert response.status_code == 200
    assert response.json()["success"] is True
    assert "WARNING" in response.json()["message"]
    assert len(response.json()["data"]["entities"]) == 0
