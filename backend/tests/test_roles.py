import pytest

@pytest.mark.asyncio
async def test_admin_route_as_doctor(async_client, mock_db):
    mock_db.users.find_one.return_value = {
        "_id": "doc123",
        "email": "doctor@example.com",
        "role": "doctor",
        "status": "active",
    }
    
    response = await async_client.get("/api/v1/admin/users", params={"user_email": "doctor@example.com"})
    assert response.status_code == 403

@pytest.mark.asyncio
async def test_admin_route_as_admin(async_client, mock_db):
    mock_db.users.find_one.return_value = {
        "_id": "admin123",
        "email": "admin@example.com",
        "role": "admin",
        "status": "active",
    }
    mock_db.users.find.return_value.limit.return_value.to_list.return_value = []
    
    response = await async_client.get("/api/v1/admin/users", params={"user_email": "admin@example.com"})
    assert response.status_code == 200
