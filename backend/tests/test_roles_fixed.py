import pytest

@pytest.mark.asyncio
async def test_admin_route_as_clinician(async_client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {
        "_id": "doc123",
        "email": "clinician@example.com",
        "role": "clinician",
    }
    
    response = await async_client.get("/api/v1/admin/users", headers={"Authorization": "Bearer valid_token"})
    assert response.status_code == 403

@pytest.mark.asyncio
async def test_admin_route_as_admin(async_client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {
        "_id": "admin123",
        "email": "admin@example.com",
        "role": "admin",
    }
    mock_db.users.find.return_value.limit.return_value.to_list.return_value = []
    
    response = await async_client.get("/api/v1/admin/users", headers={"Authorization": "Bearer admin_token"})
    assert response.status_code == 200
