import pytest
from bson import ObjectId
from datetime import datetime, timezone

@pytest.fixture
def note_id():
    return "507f1f77bcf86cd799439011"

@pytest.mark.asyncio
async def test_create_note(async_client, mock_auth, test_mongodb):
    note_data = {"title": "Test Note", "content": "Test content"}
    async_client.cookies.set("ee_session", "valid_session")
    response = await async_client.post(
        "/api/v1/notes", 
        json=note_data
    )
    assert response.status_code == 200
    
    # Verify in DB
    note = await test_mongodb.notes.find_one({"title": "Test Note"})
    assert note is not None
    assert str(note["user_id"]) == str(mock_auth["_id"])

@pytest.mark.asyncio
async def test_get_notes(async_client, mock_auth, test_mongodb):
    # Insert a note first
    await test_mongodb.notes.insert_one({
        "title": "Existing",
        "content": "Content",
        "user_id": str(mock_auth["_id"]),
        "created_at": datetime.now(timezone.utc)
    })
    
    async_client.cookies.set("ee_session", "valid_session")
    response = await async_client.get("/api/v1/notes")
    assert response.status_code == 200
    data = response.json()
    assert len(data["data"]) >= 1

@pytest.mark.asyncio
async def test_get_note_by_id(async_client, mock_auth, test_mongodb, note_id):
    await test_mongodb.notes.insert_one({
        "_id": ObjectId(note_id),
        "title": "Test",
        "content": "Test",
        "user_id": str(mock_auth["_id"]),
        "created_at": datetime.now(timezone.utc)
    })
    
    async_client.cookies.set("ee_session", "valid_session")
    response = await async_client.get(f"/api/v1/notes/{note_id}")
    assert response.status_code == 200
    assert response.json()["data"]["title"] == "Test"

@pytest.mark.asyncio
async def test_update_note(async_client, mock_auth, test_mongodb, note_id):
    await test_mongodb.notes.insert_one({
        "_id": ObjectId(note_id),
        "title": "Old",
        "content": "Old",
        "user_id": str(mock_auth["_id"]),
        "created_at": datetime.now(timezone.utc)
    })
    
    async_client.cookies.set("ee_session", "valid_session")
    response = await async_client.put(
        f"/api/v1/notes/{note_id}", 
        json={"title": "New", "content": "New"}
    )
    assert response.status_code == 200
    
    updated = await test_mongodb.notes.find_one({"_id": ObjectId(note_id)})
    assert updated["title"] == "New"

@pytest.mark.asyncio
async def test_delete_note(async_client, mock_auth, test_mongodb, note_id):
    await test_mongodb.notes.insert_one({
        "_id": ObjectId(note_id),
        "user_id": str(mock_auth["_id"]),
        "title": "To be deleted",
        "created_at": datetime.now(timezone.utc)
    })
    
    async_client.cookies.set("ee_session", "valid_session")
    response = await async_client.delete(f"/api/v1/notes/{note_id}")
    assert response.status_code == 200
    
    deleted = await test_mongodb.notes.find_one({"_id": ObjectId(note_id)})
    assert deleted is None
