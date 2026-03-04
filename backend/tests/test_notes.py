import pytest
from bson import ObjectId

@pytest.mark.asyncio
def test_create_note(client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {
        "_id": "user123",
        "email": "test@example.com",
        "role": "doctor"
    }
    mock_db.notes.insert_one.return_value.inserted_id = ObjectId()
    
    response = client.post("/api/notes", 
        json={"title": "Test", "content": "Test content"},
        headers={"Authorization": "Bearer doctor_token"}
    )
    
    assert response.status_code == 200
    assert response.json()["success"] is True
    assert response.json()["data"]["title"] == "Test"

@pytest.mark.asyncio
def test_get_notes(client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {"email": "test@example.com", "role": "doctor"}
    
    mock_db.notes.find.return_value.skip.return_value.limit.return_value.sort.return_value.to_list.return_value = [
        {"_id": ObjectId(), "title": "N1", "content": "C1", "created_by": "test@example.com", "created_at": "2024-01-01T00:00:00Z"}
    ]
    
    response = client.get("/api/notes", headers={"Authorization": "Bearer valid_token"})
    assert response.status_code == 200
    assert len(response.json()["data"]) == 1
