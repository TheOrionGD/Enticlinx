import os
import sys

import pytest
import asyncio
from unittest.mock import AsyncMock, MagicMock
from fastapi.testclient import TestClient
import motor.motor_asyncio
import redis.asyncio as redis
from httpx import AsyncClient, ASGITransport

# Ensure Backend package is importable during tests
BASE_DIR = os.path.dirname(os.path.dirname(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

from main import app
from core import security
from database import mongodb
from middleware import auth_middleware

@pytest.fixture
def client():
    return TestClient(app)

@pytest.fixture
async def async_client():
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as client:
        yield client

@pytest.fixture
async def test_mongodb():
    """Dockerized MongoDB fixture for integration tests"""
    client = motor.motor_asyncio.AsyncIOMotorClient("mongodb://localhost:27017")
    db = client.test_entityease
    
    # Clear collections
    await db.users.drop()
    await db.notes.drop()
    await db.extractions.drop()
    await db.jobs.drop()
    await db.llm_cache.drop()
    
    yield db
    
    # Cleanup
    await db.users.drop()
    await db.notes.drop()
    await db.extractions.drop()
    await db.jobs.drop()
    await db.llm_cache.drop()
    client.close()

@pytest.fixture
async def test_redis():
    """Dockerized Redis fixture for integration tests"""
    r = redis.Redis(host='localhost', port=6379, db=1, decode_responses=True)
    
    # Clear all keys
    await r.flushdb()
    
    yield r
    
    # Cleanup
    await r.flushdb()
    await r.aclose()

@pytest.fixture
def mock_db(monkeypatch):
    mock = MagicMock()
    # Mock collections
    mock.users = AsyncMock()
    mock.notes = AsyncMock()
    mock.extractions = AsyncMock()
    mock.jobs = AsyncMock()
    mock.llm_cache = AsyncMock()
    
    monkeypatch.setattr(mongodb, "get_db", lambda: mock)
    return mock

@pytest.fixture
def mock_auth(monkeypatch):
    async def mock_verify(token):
        if token == "valid_token":
            return {"email": "test@example.com", "role": "clinician"}
        if token == "admin_token":
            return {"email": "admin@example.com", "role": "admin"}
        if token == "doctor_token":
            return {"email": "doctor@example.com", "role": "clinician"}
        return None
        
    monkeypatch.setattr(security, "verify_token", mock_verify)

@pytest.fixture(autouse=True)
def mock_startup_deps(monkeypatch):
    # Mock startup event functions
    monkeypatch.setattr("core.env.validate_env", lambda: None)
    monkeypatch.setattr("database.mongodb.connect_to_mongo", AsyncMock())
    monkeypatch.setattr("database.indexes.create_indexes", AsyncMock())
    monkeypatch.setattr("database.mongodb.close_mongo_connection", AsyncMock())
    
    # Mock Redis for middleware/health
    class MockRedis:
        async def ping(self):
            return True
        async def aclose(self):
            pass
    
    def mock_redis_from_url(*args, **kwargs):
        return MockRedis()
    
    monkeypatch.setattr("redis.asyncio.from_url", mock_redis_from_url)
    
    # Mock Gemini
    class MockClient:
        pass
    monkeypatch.setattr("google.genai.Client", MagicMock(return_value=MockClient()))
    
    # Mock Firebase
    monkeypatch.setattr("firebase_admin.initialize_app", lambda *a, **kw: None)

    # Mock token verification used by auth middleware
    async def mock_verify(token):
        if token == "valid_token":
            return {"email": "test@example.com", "role": "clinician"}
        if token == "admin_token":
            return {"email": "admin@example.com", "role": "admin"}
        if token == "doctor_token":
            return {"email": "doctor@example.com", "role": "clinician"}
        return None

    monkeypatch.setattr(security, "verify_token", mock_verify)
    monkeypatch.setattr(auth_middleware, "verify_token", mock_verify)

    # Additional mocks for ML/services/worker to prevent import errors
    # Mock extraction_service (no process_extraction_pipeline func)
    class MockExtractionService:
        pass
    monkeypatch.setattr("services.extraction_service", MockExtractionService())
    monkeypatch.setattr("ML_core.icd_semantic_engine.ICDSemanticEngine", MagicMock(return_value=MagicMock(map_term=AsyncMock(return_value={"icd_code": "test", "confidence": 0.9}))))
    monkeypatch.setattr("worker.tasks.extract_entities_task", MagicMock())
    monkeypatch.setattr("worker.celery_app.app.send_task", AsyncMock())

    # Mock gemini_service imports without get_gemini_model
    class MockGeminiService:
        async def extract_entities(self, text):
            return {"success": True, "latency": 0.0, "data": {"entities": []}}
    monkeypatch.setattr("services.gemini_service", MockGeminiService())
