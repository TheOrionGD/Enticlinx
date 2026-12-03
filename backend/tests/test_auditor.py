import pytest
from bson import ObjectId
from datetime import datetime, timezone
from core.roles import Role
from middleware.auth_middleware import get_current_user
from main import app

@pytest.fixture
async def auditor_user(test_mongodb):
    user_id = ObjectId("69f49be0c450cc45f46a2eac")
    user = {
        "_id": user_id,
        "username": "auditor_test",
        "email": "auditor@test.com",
        "role": "auditor",
        "status": "active"
    }
    await test_mongodb.users.insert_one(user)
    return user

@pytest.fixture
def auditor_auth(auditor_user):
    app.dependency_overrides[get_current_user] = lambda: auditor_user
    yield auditor_user
    del app.dependency_overrides[get_current_user]

@pytest.mark.asyncio
async def test_auditor_analytics_endpoint(async_client, auditor_auth):
    """Test the auditor analytics endpoint."""
    response = await async_client.get("/api/v1/analytics/auditor")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert "review_trends" in data["data"]
    assert "pending_reviews" in data["data"]

@pytest.mark.asyncio
async def test_auditor_pending_reviews(async_client, auditor_auth, test_mongodb):
    """Test retrieving pending reviews for auditor."""
    # Seed an extraction in AUDITED state (which is what get_pending_reviews looks for)
    await test_mongodb.extractions.insert_one({
        "note_id": str(ObjectId()),
        "user_id": str(ObjectId()),
        "entities": [],
        "model_version": "gpt-4",
        "average_confidence": 0.95,
        "latency_ms": 1200,
        "requires_review": True,
        "status": "completed",
        "audit_status": "AUDITED",
        "audit_history": [],
        "entity_reviews": [],
        "created_at": datetime.now(timezone.utc)
    })
    
    response = await async_client.get("/api/v1/audit/pending")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert len(data["data"]) >= 1

@pytest.mark.asyncio
async def test_auditor_submit_review(async_client, auditor_auth, test_mongodb):
    """Test submitting a review as an auditor."""
    extraction_id = str(ObjectId())
    await test_mongodb.extractions.insert_one({
        "_id": ObjectId(extraction_id),
        "note_id": str(ObjectId()),
        "user_id": str(ObjectId()),
        "entities": [],
        "model_version": "gpt-4",
        "average_confidence": 0.95,
        "latency_ms": 1200,
        "requires_review": True,
        "status": "completed",
        "audit_status": "AUDITED",
        "audit_history": [],
        "entity_reviews": [],
        "created_at": datetime.now(timezone.utc)
    })
    
    payload = {
        "action": "approve",
        "corrections": {}
    }
    response = await async_client.post(f"/api/v1/audit/review/{extraction_id}", json=payload)
    assert response.status_code == 200
    
    # Verify in DB
    updated = await test_mongodb.extractions.find_one({"_id": ObjectId(extraction_id)})
    assert updated["audit_status"] == "APPROVED"
    assert len(updated.get("audit_history", [])) == 1

@pytest.mark.asyncio
async def test_auditor_my_reviews(async_client, auditor_auth, test_mongodb):
    """Test retrieving reviews submitted by the current auditor."""
    user_id = str(auditor_auth["_id"])
    await test_mongodb.extractions.insert_one({
        "note_id": str(ObjectId()),
        "user_id": str(ObjectId()),
        "entities": [],
        "model_version": "gpt-4",
        "average_confidence": 0.95,
        "latency_ms": 1200,
        "requires_review": True,
        "status": "completed",
        "audit_status": "APPROVED",
        "audit_history": [{"user_id": user_id, "action": "approve", "timestamp": datetime.now(timezone.utc)}],
        "entity_reviews": [],
        "updated_at": datetime.now(timezone.utc),
        "created_at": datetime.now(timezone.utc)
    })
    
    response = await async_client.get("/api/v1/audit/my-reviews")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    assert len(data["data"]) >= 1
    assert data["data"][0]["id"] is not None

@pytest.mark.asyncio
async def test_auditor_unauthorized_access(async_client, mock_auth):
    """Verify that a doctor cannot access auditor analytics."""
    # mock_auth fixture (from conftest.py) provides a doctor user
    response = await async_client.get("/api/v1/analytics/auditor")
    assert response.status_code == 403
