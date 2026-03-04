import pytest

def test_health(client):
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["success"] is True

def test_auth_no_token(client):
    response = client.get("/api/auth/me")
    assert response.status_code == 401
    
def test_auth_invalid_token(client, mock_auth):
    response = client.get("/api/auth/me", headers={"Authorization": "Bearer invalid"})
    assert response.status_code == 401
    
@pytest.mark.asyncio
def test_auth_valid_token(client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {
        "_id": "user123",
        "email": "test@example.com",
        "role": "user",
        "created_at": "2024-01-01T00:00:00Z"
    }
    
    response = client.get("/api/auth/me", headers={"Authorization": "Bearer valid_token"})
    assert response.status_code == 200
    assert response.json()["success"] is True
    assert response.json()["data"]["email"] == "test@example.com"
