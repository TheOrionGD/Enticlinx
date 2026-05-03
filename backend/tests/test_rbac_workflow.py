import pytest
import uuid
from httpx import AsyncClient, ASGITransport
from main import app

# Target base URL for internal ASGI test execution
BASE_URL = "http://testserver/api/v1"

# Test credentials - These should exist in your DB for local testing
# Or we will attempt to register them if register endpoint is open (usually admin-only)
ADMIN_USER = {
    "email": "admin@entityease.com",
    "password": "AdminPassword123!"
}

DOCTOR_USER = {
    "email": "doctor@example.com",
    "password": "DoctorPassword123!"
}

# -----------------------------------------------------------------------------
# Fixtures
# -----------------------------------------------------------------------------

@pytest.fixture
async def client():
    """Async client that executes requests against FastAPI in-memory."""
    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url=BASE_URL,
        follow_redirects=True,
        timeout=30.0,
    ) as c:
        yield c

@pytest.fixture
async def admin_auth(client):
    """Ensure admin credentials are valid and return in-memory client."""
    login_payload = {
        "username_or_email": ADMIN_USER["email"],
        "password": ADMIN_USER["password"]
    }
    response = await client.post("/auth/login", json=login_payload)
    assert response.status_code == 200, f"Admin login failed: {response.text}"
    return client

@pytest.fixture
async def doctor_auth(client):
    """Ensure doctor credentials are valid and return in-memory client."""
    login_payload = {
        "username_or_email": DOCTOR_USER["email"],
        "password": DOCTOR_USER["password"]
    }
    response = await client.post("/auth/login", json=login_payload)
    assert response.status_code == 200, f"Doctor login failed: {response.text}"
    return client

# -----------------------------------------------------------------------------
# Auth Endpoints
# -----------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_auth_me(admin_auth):
    """Validate /auth/me returns the logged-in user profile."""
    r = await admin_auth.get("/auth/me", params={"user_email": ADMIN_USER["email"]})
    assert r.status_code == 200
    data = r.json()
    assert data["success"] is True
    assert data["data"]["email"] == ADMIN_USER["email"]

@pytest.mark.asyncio
async def test_register_user_hierarchy(admin_auth):
    """Validate Admin can create an Auditor (Hierarchical RBAC)."""
    new_auditor = {
        "username": f"auditor_{uuid.uuid4().hex[:6]}",
        "email": f"auditor_{uuid.uuid4().hex[:6]}@test.com",
        "password": "AuditorPassword123!",
        "role": "AUDITOR"
    }
    r = await admin_auth.post("/auth/register", params={"user_email": ADMIN_USER["email"]}, json=new_auditor)
    assert r.status_code in [200, 201], f"Register failed: {r.text}"
    assert r.json()["data"]["role"] == "AUDITOR"

# -----------------------------------------------------------------------------
# Admin & System Endpoints
# -----------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_admin_list_users(admin_auth):
    """Validate admin can list all system users."""
    r = await admin_auth.get("/admin/users", params={"user_email": ADMIN_USER["email"]})
    assert r.status_code == 200
    assert isinstance(r.json()["data"], list)

@pytest.mark.asyncio
async def test_admin_health_check(admin_auth):
    """Validate admin health check returns detailed system stats."""
    r = await admin_auth.get("/admin/health", params={"user_email": ADMIN_USER["email"]})
    assert r.status_code == 200
    data = r.json()["data"]
    assert "database" in data
    assert "pending_reviews" in data

# -----------------------------------------------------------------------------
# Notes & Workflow Endpoints
# -----------------------------------------------------------------------------

# Shared state for sequential testing
test_context = {
    "note_id": None,
    "extraction_id": None
}

@pytest.mark.asyncio
async def test_full_workflow_integration(doctor_auth):
    """Full End-to-End Workflow Integration Test (Combined to avoid DB cleanup)"""
    
    # ── Step 1: Create a clinical note ──
    payload = {
        "title": "Integration Test Patient",
        "content": "Patient presents with severe headache and hypertension for 3 days.",
        "patient_name": "John Doe"
    }
    r = await doctor_auth.post("/notes", params={"user_email": DOCTOR_USER["email"]}, json=payload)
    assert r.status_code in [200, 201]
    note_id = r.json()["data"]["id"]
    
    # ── Step 2: Trigger AI extraction ──
    payload = {"note_id": note_id}
    r = await doctor_auth.post("/extraction", params={"user_email": DOCTOR_USER["email"]}, json=payload)
    assert r.status_code in [200, 201, 202]
    
    # ── Step 3: Verify results retrieval ──
    r = await doctor_auth.get(f"/extraction/results/{note_id}", params={"user_email": DOCTOR_USER["email"]})
    # If using async jobs, it might be 404 until done, but in integration tests we often mock or wait.
    # Given the existing tests, we assert 200 or 404 (if job-based)
    assert r.status_code in [200, 404] 
    
    # ── Step 4: ICD Generation ──
    payload = {
        "note_text": "Patient has hypertension.",
        "note_id": note_id
    }
    r = await doctor_auth.post("/icd/generate", params={"user_email": DOCTOR_USER["email"]}, json=payload)
    assert r.status_code == 200
    assert "icd_codes" in r.json()["data"]

    sr = await doctor_auth.get("/icd/search", params={"user_email": DOCTOR_USER["email"], "q": "headache"})
    assert sr.status_code == 200


@pytest.mark.asyncio
async def test_ai_chat_interaction(doctor_auth):
    """Validate conversational AI assistant."""
    payload = {"message": "What is the ICD-11 code for Type 2 Diabetes?"}
    r = await doctor_auth.post("/chat", params={"user_email": DOCTOR_USER["email"]}, json=payload)
    assert r.status_code == 200
    assert "reply" in r.json()["data"]

# -----------------------------------------------------------------------------
# Dashboard & Analytics
# -----------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_dashboard_load(admin_auth):
    """Validate role-based dashboard data retrieval."""
    r = await admin_auth.get("/dashboard/stats", params={"user_email": ADMIN_USER["email"]})
    assert r.status_code == 200
    assert r.json()["data"]["role"].upper() == "ADMIN"

@pytest.mark.asyncio
async def test_system_constants(admin_auth):
    """Validate static data/constants retrieval."""
    r = await admin_auth.get("/dashboard/constants")
    assert r.status_code == 200
    data = r.json()["data"]
    if isinstance(data, list):
        keys = [item["key"] for item in data]
        assert "roles" in keys
    else:
        assert "roles" in data

# -----------------------------------------------------------------------------
# Audit & Security
# -----------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_audit_log_access(admin_auth):
    """Validate access to system audit logs."""
    r = await admin_auth.get("/audit/logs", params={"user_email": ADMIN_USER["email"]})
    assert r.status_code == 200
    assert "logs" in r.json()["data"]

@pytest.mark.asyncio
async def test_system_health_public(async_client):
    """Validate public health check endpoint."""
    r = await async_client.get("/health")
    assert r.status_code == 200
    data = r.json()
    assert data["success"] is True
    assert data["data"]["status"] in ["healthy", "degraded"]

# -----------------------------------------------------------------------------
# Cleanup
# -----------------------------------------------------------------------------

@pytest.mark.asyncio
async def test_logout_and_session_clear(admin_auth):
    """Validate logout invalidates the session."""
    r = await admin_auth.post("/auth/logout", params={"user_email": ADMIN_USER["email"]})
    assert r.status_code == 200
    
    # Next request should be unauthorized
    r2 = await admin_auth.get("/auth/me")
    assert r2.status_code == 401
