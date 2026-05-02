from unittest.mock import AsyncMock, MagicMock, patch
# Pre-emptively mock heavy libraries to prevent hangs during collection
import sys
sys.modules["sentence_transformers"] = MagicMock()
sys.modules["faiss"] = MagicMock()
sys.modules["sklearn"] = MagicMock()
sys.modules["sklearn.neighbors"] = MagicMock()

import os
import time
import asyncio
from datetime import datetime, timezone

import pytest
from httpx import AsyncClient, ASGITransport
from bson import ObjectId
import structlog

logger = structlog.get_logger(__name__)

# Ensure Backend package is importable during tests
BASE_DIR = os.path.dirname(os.path.dirname(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

class MockRedis:
    def __init__(self):
        self.storage = {}
        self.expirations = {}

    async def incr(self, key):
        current = int(self.storage.get(key, 0)) + 1
        self.storage[key] = str(current)
        return current

    async def expire(self, key, seconds):
        self.expirations[key] = time.time() + seconds
        return True

    async def ttl(self, key):
        if key not in self.storage:
            return -2
        expires_at = self.expirations.get(key)
        if expires_at is None:
            return -1
        remaining = int(expires_at - time.time())
        return remaining if remaining >= 0 else -2

    async def get(self, key):
        if await self.ttl(key) == -2:
            return None
        return self.storage.get(key)

    async def delete(self, key):
        self.storage.pop(key, None)
        self.expirations.pop(key, None)
        return 1

    async def flushdb(self):
        self.storage.clear()
        self.expirations.clear()
        return True

    async def aclose(self):
        return None

mock_redis_client = MockRedis()

# Force test environment variables
os.environ["NODE_ENV"] = "test"
os.environ["VITE_NODE_ENV"] = "test"
os.environ["VITE_DATABASE_NAME"] = "entityease_test"

# Import database layer and settings
from core.config import settings
from database.mongodb import db_layer, connect_to_mongo
from utils.password import hash_password

# ---------------------------------------------------------------------------
# Global Mocks (already mocked via sys.modules but keeping for safety)
# ---------------------------------------------------------------------------
patch("sentence_transformers.SentenceTransformer", MagicMock()).start()
patch("faiss.IndexFlatL2", MagicMock()).start()
patch("faiss.read_index", MagicMock()).start()
patch("faiss.write_index", MagicMock()).start()

# --- Import App ---
from main import app

# ---------------------------------------------------------------------------
# ---------------------------------------------------------------------------
# Infrastructure Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture(scope="session")
def sync_mongo_client():
    """Shared synchronous MongoDB client for the entire test session."""
    from pymongo import MongoClient
    # Use a longer timeout and reuse the connection to prevent DNS/SRV issues
    client = MongoClient(settings.MONGODB_URI, serverSelectionTimeoutMS=5000)
    try:
        # Ping to verify connection early
        client.admin.command('ping')
        yield client
    finally:
        client.close()

@pytest.fixture(autouse=True)
async def db_cleanup(sync_mongo_client):
    """Clear and seed database before each test."""
    db = sync_mongo_client[settings.DATABASE_NAME]
    
    # Clean up collections using the sync client
    logger.info("Cleaning up database collections")
    collections = db.list_collection_names()
    for col in collections:
        if not col.startswith("system."):
            db[col].delete_many({})
    logger.info("Database cleanup completed")

    # Use in-memory mock Redis for rate limiting tests
    r = mock_redis_client
    await r.flushdb()

    # Seed Admin User
    admin_id = ObjectId("507f1f77bcf86cd799439012")
    db.users.update_one(
        {"_id": admin_id},
        {"$set": {
            "username": "admin",
            "email": "admin@entityease.com",
            "password_hash": hash_password("AdminPassword123!"),
            "role": "admin",
            "status": "active"
        }},
        upsert=True
    )

    # Seed Doctor User
    doctor_id = ObjectId("507f1f77bcf86cd799439011")
    db.users.update_one(
        {"_id": doctor_id},
        {"$set": {
            "username": "doctor",
            "email": "doctor@example.com",
            "password_hash": hash_password("DoctorPassword123!"),
            "role": "doctor",
            "status": "active"
        }},
        upsert=True
    )

    # Seed ICD Codes
    icd_codes = [
        {"code": "BC44.3", "title": "Type 2 diabetes mellitus", "search_text": "diabetes type 2", "confidence": 0.95},
        {"code": "BA00", "title": "Hypertension", "search_text": "hypertension high blood pressure", "confidence": 0.98}
    ]
    for code in icd_codes:
        db.icd_codes.update_one(
            {"code": code["code"]},
            {"$set": code},
            upsert=True
        )

    # Seed Clinical Metadata for semantic mapping tests
    metadata_data = {
        "headache": ["MB40.0", 0.9, "Headache, unspecified"],
        "migraine": ["8A80", 0.9, "Migraine"],
        "hypertension": ["BA00", 0.9, "Hypertension"]
    }
    db.clinical_metadata.update_one(
        {"key": "icd_keyword_mappings"},
        {"$set": {
            "key": "icd_keyword_mappings",
            "data": metadata_data,
            "updated_at": datetime.now(timezone.utc)
        }},
        upsert=True
    )

    # Seed Constants
    db.constants.insert_one({
        "key": "roles",
        "value": {
            "ADMIN": "admin",
            "DOCTOR": "doctor",
            "NURSE": "nurse",
            "PATIENT": "patient",
            "STAFF": "staff",
            "AUDITOR": "auditor"
        }
    })
    db.constants.insert_one({
        "key": "entity_colors",
        "value": {
            "PROBLEM": "#ef4444",
            "MEDICATION": "#3b82f6",
            "SYMPTOM": "#f59e0b",
            "PROCEDURE": "#10b981",
            "ANATOMY": "#8b5cf6"
        }
    })

    # Reset Global db_layer to avoid cross-test loop issues
    # We still do this to ensure each test's event loop has a fresh connection
    if db_layer.client:
        db_layer.client.close()
    db_layer.client = None
    db_layer.db = None
    await connect_to_mongo()

    # Reset Rate Limiter Redis client to in-memory mock
    import services.rate_limiter_service as rl
    rl.redis_client = mock_redis_client

    yield db_layer.db


@pytest.fixture
async def async_client():
    async with AsyncClient(
        transport=ASGITransport(app=app), 
        base_url="http://testserver", 
        follow_redirects=True
    ) as client:
        yield client

@pytest.fixture
async def redis_conn():
    await mock_redis_client.flushdb()
    yield mock_redis_client
    await mock_redis_client.flushdb()

@pytest.fixture
def test_mongodb():
    return db_layer.db

@pytest.fixture
def mock_db(monkeypatch):
    from database.mongodb import db_layer

    def make_collection():
        collection = MagicMock()
        collection.find_one = AsyncMock(return_value=None)
        collection.insert_one = AsyncMock(return_value=None)
        collection.insert_many = AsyncMock(return_value=None)
        collection.delete_one = AsyncMock(return_value=None)
        collection.delete_many = AsyncMock(return_value=None)
        collection.update_one = AsyncMock(return_value=None)
        collection.count_documents = AsyncMock(return_value=0)
        collection.find = MagicMock()
        return collection

    mock_database = MagicMock()
    mock_database.users = make_collection()
    mock_database.notes = make_collection()
    mock_database.extractions = make_collection()
    mock_database.jobs = make_collection()
    mock_database.constants = make_collection()
    mock_database.icd_codes = make_collection()
    mock_database.llm_cache = make_collection()
    mock_database.sessions = make_collection()

    mock_client = MagicMock()

    monkeypatch.setattr(db_layer, "db", mock_database)
    monkeypatch.setattr(db_layer, "client", mock_client)
    monkeypatch.setattr(db_layer, "sync_db", mock_database)
    monkeypatch.setattr(db_layer, "sync_client", mock_client)
    monkeypatch.setattr("database.mongodb.get_async_db", AsyncMock(return_value=mock_database))
    monkeypatch.setattr("database.mongodb.get_sync_db", MagicMock(return_value=mock_database))

    return mock_database

@pytest.fixture(autouse=True)
def mock_startup_deps(monkeypatch):
    monkeypatch.setattr("core.env.validate_env", lambda: None)
    
    # Mock AI pipeline
    mock_pipeline = MagicMock()
    mock_pipeline.process_note = AsyncMock(return_value={
        "success": True,
        "latency": 0.1,
        "icd_code": "MG2A",
        "confidence": 0.95,
        "entities": [{"text": "headache", "type": "SYMPTOM", "icd_code": "MG2A", "icd11_code": "MG2A", "confidence": 0.95}],
        "data": {
            "entities": [{"text": "headache", "type": "SYMPTOM", "icd_code": "MG2A", "icd11_code": "MG2A", "confidence": 0.95}],
            "predictions": {"primary_diagnosis": "headache", "confidence": 0.95, "risk_score": "LOW"},
            "average_confidence": 0.95
        }
    })
    monkeypatch.setattr("services.ai_pipeline.pipeline", mock_pipeline)

    # Mock health metrics
    def mock_get_metrics():
        return {"success": True, "data": {"prometheus": "ok", "redis_ping": True, "mongo_ping": True}}
    monkeypatch.setattr("routes.health.get_metrics", mock_get_metrics)

    # Mock RateLimiterMiddleware
    from middleware.rate_limiter import RateLimiterMiddleware
    async def mock_dispatch(self, request, call_next):
        return await call_next(request)
    monkeypatch.setattr(RateLimiterMiddleware, "dispatch", mock_dispatch)

@pytest.fixture
def mock_auth(monkeypatch):
    user = {
        "_id": ObjectId("507f1f77bcf86cd799439011"), 
        "role": "doctor", 
        "email": "doctor@example.com", 
        "status": "active"
    }
    from middleware.auth_middleware import get_current_user
    app.dependency_overrides[get_current_user] = lambda: user
    yield user
    del app.dependency_overrides[get_current_user]
