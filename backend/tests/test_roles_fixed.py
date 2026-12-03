import pytest
from datetime import datetime, timezone, timedelta

@pytest.mark.asyncio
async def test_admin_route_as_doctor(async_client, mock_db):
    mock_db.sessions.find_one.return_value = {
        "session_id": "valid_session",
        "user_id": "doc123",
        "expires_at": datetime.now(timezone.utc) + timedelta(days=1)
    }
    mock_db.users.find_one.return_value = {
        "_id": "doc123",
        "email": "doctor@example.com",
        "role": "doctor",
        "status": "active"
    }
    
    async_client.cookies.set("ee_session", "valid_session")
    response = await async_client.get("/api/v1/admin/users")
    assert response.status_code == 403

@pytest.mark.asyncio
async def test_admin_route_as_admin(async_client, mock_db):
    mock_db.sessions.find_one.return_value = {
        "session_id": "admin_session",
        "user_id": "admin123",
        "expires_at": datetime.now(timezone.utc) + timedelta(days=1)
    }
    mock_db.users.find_one.return_value = {
        "_id": "admin123",
        "email": "admin@example.com",
        "role": "admin",
        "status": "active"
    }
    mock_db.users.find.return_value.limit.return_value.to_list.return_value = []
    
    async_client.cookies.set("ee_session", "admin_session")
    response = await async_client.get("/api/v1/admin/users")
    assert response.status_code == 200
