
# ---------------------------

# Health Check

# ---------------------------

def test_health(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True

# ---------------------------

# Auth token

# ---------------------------

def test_auth_no_token(client):
    response = client.get("/api/v1/auth/me")
    assert response.status_code == 401

# ---------------------------

# Invalid Token

# ---------------------------

def test_auth_invalid_token(client, mock_auth):
    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer invalid"}
    )
    assert response.status_code == 401

# ---------------------------

# Valid Token

# ---------------------------

def test_auth_valid_token(client, mock_auth, mock_db):
    # Mock DB response
    mock_db.users.find_one.return_value = {
        "_id": "user123",
        "email": "test@example.com",
        "uid": "uid_test",
        "role": "clinician",
        "created_at": "2024-01-01T00:00:00Z"
    }

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer valid_token"}
    )

    assert response.status_code == 200
    data = response.json()

    assert data["success"] is True
    assert "data" in data

    user = data["data"]
    assert user["email"] == "test@example.com"
    assert user["role"] == "clinician"
    assert "created_at" in user  # ✅ prevents KeyError

# ---------------------------

# Admin Token

# ---------------------------

def test_auth_admin_token(client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = {
        "_id": "admin123",
        "email": "admin@example.com",
        "uid": "uid_admin",
        "role": "admin",
        "created_at": "2024-01-01T00:00:00Z"
    }

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer admin_token"}
    )

    assert response.status_code == 200
    data = response.json()

    assert data["success"] is True
    assert data["data"]["role"] == "admin"

# ---------------------------

# User Not Found

# ---------------------------

def test_auth_user_not_found(client, mock_auth, mock_db):
    mock_db.users.find_one.return_value = None

    response = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer valid_token"}
    )

    assert response.status_code == 401
