import pytest
from bson import ObjectId
from datetime import datetime, timezone
from models.workflow import WorkflowStatus


@pytest.fixture
def note_id():
    return "507f1f77bcf86cd799439011"

@pytest.mark.asyncio
async def test_create_note(async_client, mock_auth, test_mongodb):
    note_data = {"title": "Test Note", "content": "Test content"}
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
        "status": "CREATED",
        "created_at": datetime.now(timezone.utc)
    })
    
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
        "status": "CREATED",
        "created_at": datetime.now(timezone.utc)
    })
    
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
        "status": "CREATED",
        "locked_by": str(mock_auth["_id"]),
        "created_at": datetime.now(timezone.utc)
    })
    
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
        "status": "CREATED",
        "created_at": datetime.now(timezone.utc)
    })
    
    response = await async_client.delete(f"/api/v1/notes/{note_id}")
    assert response.status_code == 200
    
    deleted = await test_mongodb.notes.find_one({"_id": ObjectId(note_id)})
    assert deleted is None

@pytest.mark.asyncio
async def test_note_fsm_transitions(async_client, mock_auth, test_mongodb, note_id):
    """Verify that a note transitions through the FSM correctly."""
    # 1. Create a note in CREATED state
    await test_mongodb.notes.insert_one({
        "_id": ObjectId(note_id),
        "user_id": str(mock_auth["_id"]),
        "title": "FSM Test",
        "status": "CREATED",
        "locked_by": str(mock_auth["_id"]),
        "created_at": datetime.now(timezone.utc)
    })
    
    # 2. Transition to PROCESSING (System/AI trigger)
    # Note: System transitions often bypass regular auth or use specific system keys,
    # but here we test the transition endpoint logic.
    response = await async_client.post(
        f"/api/v1/notes/{note_id}/transition",
        json={"status": "PROCESSING"}
    )
    assert response.status_code == 200
    assert response.json()["data"]["status"] == "PROCESSING"

    # 3. Transition to AI_PROCESSED (Valid jump from PROCESSING)
    # This MUST be done by the SYSTEM_AI actor
    from core.roles import SYSTEM_ACTOR_AI, Role
    from middleware.auth_middleware import get_current_user
    from main import app
    
    app.dependency_overrides[get_current_user] = lambda: {
        "_id": ObjectId("507f1f77bcf86cd799439012"),
        "role": Role.DOCTOR,
        "username": SYSTEM_ACTOR_AI,
        "email": "system@enticlinx.com"
    }
    
    try:
        response = await async_client.post(
            f"/api/v1/notes/{note_id}/transition",
            json={"status": "AI_PROCESSED"}
        )
        assert response.status_code == 200
        assert response.json()["data"]["status"] == "AI_PROCESSED"
    finally:
        # Restore mock_auth for the next steps
        app.dependency_overrides[get_current_user] = lambda: mock_auth

    # 4. Attempt Invalid Transition (e.g. AI_PROCESSED back to PROCESSING directly)
    # Based on VALID_TRANSITIONS = {"AI_PROCESSED": ["DOCTOR_REVIEW"]}
    response = await async_client.post(
        f"/api/v1/notes/{note_id}/transition",
        json={"status": "PROCESSING"}
    )
    assert response.status_code == 403 # Forbidden transition

