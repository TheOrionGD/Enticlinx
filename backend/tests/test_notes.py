import pytest
from bson import ObjectId
from unittest.mock import AsyncMock
from bson import ObjectId

@pytest.mark.asyncio
async def test_create_note(client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {
        "_id": "user123",
        "email": "test@example.com",
        "uid": "uid_test",
        "role": "clinician"
    }
    mock_db.notes.insert_one.return_value.inserted_id = ObjectId("507f1f77bcf86cd799439011")
    
    response = client.post("/api/v1/notes", 
        json={"title": "Test Note", "content": "Patient has hypertension and diabetes."},
        headers={"Authorization": "Bearer valid_token"}
    )
    
    assert response.status_code == 200
    assert response.json()["success"] is True
    assert response.json()["data"]["title"] == "Test Note"
    assert response.json()["data"]["content"] == "Patient has hypertension and diabetes."

@pytest.mark.asyncio
async def test_create_note_unauthorized(client, mock_auth):
    response = client.post("/api/v1/notes", 
        json={"title": "Test", "content": "Test content"}
    )
    assert response.status_code == 401

@pytest.mark.asyncio
async def test_create_note_invalid_role(client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {
        "_id": "user123",
        "email": "test@example.com",
        "uid": "uid_test",
        "role": "auditor"  # Lacks permission for note creation
    }
    
    response = client.post("/api/v1/notes", 
        json={"title": "Test", "content": "Test content"},
        headers={"Authorization": "Bearer valid_token"}
    )
    assert response.status_code == 403

@pytest.mark.asyncio
async def test_get_notes(async_client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {"email": "test@example.com", "role": "clinician", "uid": "uid_test", "_id": "user123"}
    
    mock_cursor = AsyncMock()
    mock_cursor.skip.return_value.limit.return_value.sort.return_value.to_list.return_value = [
        {
            "_id": ObjectId("507f1f77bcf86cd799439011"), 
            "title": "Note 1", 
            "content": "Content 1", 
            "user_id": "user123", 
            "created_at": "2024-01-01T00:00:00Z",
            "extraction_status": "pending"
        }
    ]
    mock_db.notes.find.return_value = mock_cursor
    
    response = await async_client.get("/api/v1/notes", headers={"Authorization": "Bearer valid_token"})
    assert response.status_code == 200
    assert len(response.json()["data"]) == 1
    assert response.json()["data"][0]["title"] == "Note 1"

@pytest.mark.asyncio
async def test_get_note_by_id(client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {"email": "test@example.com", "role": "clinician", "uid": "uid_test", "_id": "user123"}
    
    note_id = "507f1f77bcf86cd799439011"
    mock_db.notes.find_one.return_value = {
        "_id": ObjectId(note_id), 
        "title": "Test Note", 
        "content": "Test content", 
        "user_id": "user123", 
        "created_at": "2024-01-01T00:00:00Z"
    }
    
    response = client.get(f"/api/v1/notes/{note_id}", headers={"Authorization": "Bearer valid_token"})
    assert response.status_code == 200
    assert response.json()["data"]["title"] == "Test Note"

@pytest.mark.asyncio
async def test_get_note_not_found(client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {"email": "test@example.com", "role": "clinician"}
    mock_db.notes.find_one.return_value = None
    
    response = client.get("/api/v1/notes/507f1f77bcf86cd799439011", headers={"Authorization": "Bearer valid_token"})
    assert response.status_code == 404

@pytest.mark.asyncio
async def test_update_note(client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {"email": "test@example.com", "role": "clinician", "uid": "uid_test", "_id": "user123"}
    
    note_id = "507f1f77bcf86cd799439011"
    mock_db.notes.find_one.return_value = {
        "_id": ObjectId(note_id), 
        "title": "Old Title", 
        "content": "Old content",
        "user_id": "user123"
    }
    mock_db.notes.update_one.return_value.modified_count = 1
    
    response = client.put(f"/api/v1/notes/{note_id}", 
        json={"title": "Updated Title", "content": "Updated content"},
        headers={"Authorization": "Bearer valid_token"}
    )
    assert response.status_code == 200
    assert response.json()["success"] is True

@pytest.mark.asyncio
async def test_delete_note(client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {"email": "test@example.com", "role": "clinician", "uid": "uid_test", "_id": "user123"}
    
    note_id = "507f1f77bcf86cd799439011"
    mock_db.notes.find_one.return_value = {
        "_id": ObjectId(note_id), 
        "user_id": "user123"
    }
    mock_db.notes.delete_one.return_value.deleted_count = 1
    
    response = client.delete(f"/api/v1/notes/{note_id}", headers={"Authorization": "Bearer valid_token"})
