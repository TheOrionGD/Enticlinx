import pytest

@pytest.mark.asyncio
async def test_health(async_client):
    response = await async_client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["data"]["status"] in ["healthy", "degraded"]

@pytest.mark.asyncio
async def test_auth_no_session(async_client):
    response = await async_client.get("/api/v1/auth/me")
    assert response.status_code == 401

@pytest.mark.asyncio
async def test_auth_invalid_session(async_client):
    async_client.cookies.set("ee_session", "invalid")
    response = await async_client.get("/api/v1/auth/me")
    assert response.status_code == 401

@pytest.mark.asyncio
async def test_auth_login_and_me(async_client):
    # 1. Login
    login_data = {
        "username_or_email": "doctor@example.com",
        "password": "DoctorPassword123!"
    }
    login_res = await async_client.post("/api/v1/auth/login", json=login_data)
    assert login_res.status_code == 200
    
    print("LOGIN HEADERS:", login_res.headers)
    print("LOGIN COOKIES:", login_res.cookies)
    
    # 2. Access /me
    session_cookie = login_res.cookies.get("ee_session")
    print("EXTRACTED SESSION COOKIE:", session_cookie)
    
    if session_cookie:
        async_client.cookies.set("ee_session", session_cookie)
    
    response = await async_client.get("/api/v1/auth/me")

    print("ME RESPONSE HEADERS:", response.headers)
    print("ME RESPONSE BODY:", response.text)
    assert response.status_code == 200
    data = response.json()
    assert data["success"] is True
    user = data["data"]["user"]
    assert user["email"] == "doctor@example.com"
    assert user["role"] == "doctor"

@pytest.mark.asyncio
async def test_auth_admin_login(async_client):
    # 1. Login as admin
    login_data = {
        "username_or_email": "admin@enticlinx.com",
        "password": "AdminPassword123!"
    }
    login_res = await async_client.post("/api/v1/auth/login", json=login_data)
    assert login_res.status_code == 200
    
    # 2. Access /me
    session_cookie = login_res.cookies.get("ee_session")
    print("ADMIN LOGIN COOKIE:", session_cookie)
    
    if session_cookie:
        async_client.cookies.set("ee_session", session_cookie)
    
    response = await async_client.get("/api/v1/auth/me")

    print("ADMIN ME RESPONSE BODY:", response.text)
    assert response.status_code == 200
    assert response.json()["data"]["user"]["role"] == "admin"

@pytest.mark.asyncio
async def test_auth_user_not_found(async_client):
    async_client.cookies.set("ee_session", "not_in_redis")
    response = await async_client.get("/api/v1/auth/me")
    assert response.status_code == 401
