import pytest

@pytest.mark.asyncio
def test_admin_route_as_doctor(client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {
        "_id": "doc123",
        "email": "doctor@example.com",
        "role": "doctor",
    }
    
    response = client.get("/api/admin/users", headers={"Authorization": "Bearer doctor_token"})
    assert response.status_code == 403

@pytest.mark.asyncio
def test_admin_route_as_admin(client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {
        "_id": "admin123",
        "email": "admin@example.com",
        "role": "admin",
    }
    mock_db.users.find.return_value.limit.return_value.to_list.return_value = []
    
    response = client.get("/api/admin/users", headers={"Authorization": "Bearer admin_token"})
    assert response.status_code == 200
