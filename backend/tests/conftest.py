import os
import sys
import numpy as np
import motor.motor_asyncio as motor
import redis
import asyncio

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from fastapi.testclient import TestClient
from httpx import AsyncClient, ASGITransport
from bson import ObjectId

# Ensure Backend package is importable during tests
BASE_DIR = os.path.dirname(os.path.dirname(__file__))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

# --- EARLY MOCKS (Must run before 'from main import app') ---
from unittest.mock import AsyncMock, MagicMock, patch

# Mock redis.asyncio globally to prevent connection attempts during import/init
mock_redis_client = MagicMock()
mock_redis_client.ping = AsyncMock(return_value=True)
mock_redis_client.incr = AsyncMock(return_value=1)
mock_redis_client.expire = AsyncMock(return_value=True)
mock_redis_client.ttl = AsyncMock(return_value=60)
mock_redis_client.get = AsyncMock(return_value=None)
mock_redis_client.delete = AsyncMock(return_value=True)
mock_redis_client.aclose = AsyncMock()

# Start global patches before importing the app
redis_patcher = patch("redis.asyncio.from_url", return_value=mock_redis_client)
redis_patcher.start()

from main import app
from core import security
from core.security import TokenVerificationError
from database.mongodb import db_layer
from database import mongodb
from middleware import auth_middleware
from ML_core.icd_semantic_engine import ICDSemanticEngine
from services.ai_pipeline import pipeline
from utils.firebase_auth import get_user_from_firebase_token, FirebaseAuthError, InvalidTokenError

# Also patch the specific instances in modules that might have already imported/initialized them
if hasattr(sys.modules.get("middleware.rate_limiter"), "redis_client"):
    sys.modules["middleware.rate_limiter"].redis_client = mock_redis_client
if hasattr(sys.modules.get("services.rate_limiter_service"), "redis_client"):
    sys.modules["services.rate_limiter_service"].redis_client = mock_redis_client


# ---------------------------------------------------------------------------
# Tiny in-memory MongoDB fake (supports insert/update/delete/find/find_one)
# ---------------------------------------------------------------------------

class FakeCursor:
    def __init__(self, docs, query):
        self._docs = [d.copy() for d in docs]
        self._query = query
        self._skip_n = 0
        self._limit_n = None

    def skip(self, n):
        self._skip_n = n
        return self

    def limit(self, n):
        self._limit_n = n
        return self

    def sort(self, key, direction=None):
        return self

    async def to_list(self, length=None):
        results = [d for d in self._docs if self._match(d)]
        if self._skip_n:
            results = results[self._skip_n:]
        if self._limit_n is not None:
            results = results[:self._limit_n]
        if length is not None:
            results = results[:length]
        return results

    def _match(self, doc):
        for k, v in self._query.items():
            if isinstance(v, dict):
                for op, val in v.items():
                    doc_val = doc.get(k)
                    if op == "$lt":
                        if doc_val is None or not doc_val < val:
                            return False
                    elif op == "$gt":
                        if doc_val is None or not doc_val > val:
                            return False
                    elif op == "$in":
                        if doc_val not in val:
                            return False
            else:
                if doc.get(k) != v:
                    return False
        return True


class FakeMongoCollection:
    def __init__(self):
        self._docs: dict = {}

    async def insert_one(self, doc):
        doc = dict(doc)
        _id = doc.get("_id", ObjectId())
        doc["_id"] = _id
        self._docs[str(_id)] = doc
        result = MagicMock()
        result.inserted_id = _id
        return result

    async def find_one(self, query=None):
        if not query:
            docs = list(self._docs.values())
            return docs[0].copy() if docs else None
        for doc in self._docs.values():
            if self._match(doc, query):
                return doc.copy()
        return None

    def find(self, query=None):
        return FakeCursor(list(self._docs.values()), query or {})

    async def update_one(self, query, update):
        for key, doc in self._docs.items():
            if self._match(doc, query):
                if "$set" in update:
                    self._docs[key].update(update["$set"])
                result = MagicMock()
                result.modified_count = 1
                return result
        result = MagicMock()
        result.modified_count = 0
        return result

    async def update_many(self, query, update):
        count = 0
        for key in list(self._docs.keys()):
            if self._match(self._docs[key], query):
                if "$set" in update:
                    self._docs[key].update(update["$set"])
                count += 1
        result = MagicMock()
        result.modified_count = count
        return result

    async def delete_one(self, query):
        for key in list(self._docs.keys()):
            if self._match(self._docs[key], query):
                del self._docs[key]
                result = MagicMock()
                result.deleted_count = 1
                return result
        result = MagicMock()
        result.deleted_count = 0
        return result

    def _match(self, doc, query):
        for k, v in query.items():
            if isinstance(v, dict):
                for op, val in v.items():
                    doc_val = doc.get(k)
                    if op == "$lt":
                        if doc_val is None or not doc_val < val:
                            return False
                    elif op == "$gt":
                        if doc_val is None or not doc_val > val:
                            return False
                    elif op == "$in":
                        if doc_val not in val:
                            return False
            else:
                if doc.get(k) != v:
                    return False
        return True


class FakeDatabase:
    def __init__(self):
        self.users = FakeMongoCollection()
        self.notes = FakeMongoCollection()
        self.extractions = FakeMongoCollection()
        self.jobs = FakeMongoCollection()
        self.llm_cache = FakeMongoCollection()
        self.audit_logs = FakeMongoCollection()

    def __getattr__(self, name):
        col = FakeMongoCollection()
        setattr(self, name, col)
        return col


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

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
    """In-memory fake MongoDB – no Docker required. Wires into db_layer.db."""
    fake_db = FakeDatabase()
    original_db = db_layer.db
    db_layer.db = fake_db
    yield fake_db
    db_layer.db = original_db


@pytest.fixture
async def test_redis():
    """Mock Redis fixture for tests"""
    mock_r = MagicMock()
    mock_r.ping = AsyncMock(return_value=True)
    mock_r.flushdb = AsyncMock()
    mock_r.aclose = AsyncMock()
    yield mock_r


@pytest.fixture
def mock_db():
    """Return the global db mock so tests can configure it directly."""
    return db_layer.db


@pytest.fixture
def mock_auth(monkeypatch):
    async def mock_verify(token):
        if token == "valid_token":
            return {"email": "test@example.com", "role": "clinician", "uid": "uid_test"}
        if token == "admin_token":
            return {"email": "admin@example.com", "role": "admin", "uid": "uid_admin"}
        if token == "clinician_token":
            return {"email": "clinician@example.com", "role": "clinician", "uid": "uid_clinician"}
        return None

    monkeypatch.setattr(security, "verify_token", mock_verify)


@pytest.fixture(autouse=True)
def mock_startup_deps(monkeypatch):
    monkeypatch.setattr("core.env.validate_env", lambda: None)
    monkeypatch.setattr("database.mongodb.connect_to_mongo", AsyncMock())
    monkeypatch.setattr("database.indexes.create_indexes", AsyncMock())
    monkeypatch.setattr("database.mongodb.close_mongo_connection", AsyncMock())

    class MockRedis:
        async def ping(self):
            return True
        async def aclose(self):
            pass

    def mock_redis_from_url(*args, **kwargs):
        return MockRedis()

    monkeypatch.setattr("redis.asyncio.from_url", mock_redis_from_url)

    monkeypatch.setattr("google.genai.Client", MagicMock(return_value=MagicMock()))
    monkeypatch.setattr("firebase_admin.initialize_app", lambda *a, **kw: None)

    async def mock_verify(token):
        if token == "valid_token":
            return {"email": "test@example.com", "role": "clinician", "uid": "uid_test"}
        if token == "admin_token":
            return {"email": "admin@example.com", "role": "admin", "uid": "uid_admin"}
        if token == "clinician_token":
            return {"email": "clinician@example.com", "role": "clinician", "uid": "uid_clinician"}
        return None

    # Mock verify_token_detailed to return (decoded_token, None) tuple format
    async def mock_verify_detailed(token):
        if token == "valid_token":
            return ({"email": "test@example.com", "role": "clinician", "uid": "uid_test"}, None)
        if token == "admin_token":
            return ({"email": "admin@example.com", "role": "admin", "uid": "uid_admin"}, None)
        if token == "clinician_token":
            return ({"email": "clinician@example.com", "role": "clinician", "uid": "uid_clinician"}, None)
        return (None, TokenVerificationError("Invalid token", "invalid", "Token verification failed"))

    monkeypatch.setattr(security, "verify_token", mock_verify)
    monkeypatch.setattr(auth_middleware, "verify_token", mock_verify)
    monkeypatch.setattr(security, "verify_token_detailed", mock_verify_detailed)
    monkeypatch.setattr(auth_middleware, "verify_token_detailed", mock_verify_detailed)

    # Mock get_user_from_firebase_token for WebSocket auth
    async def mock_get_user_from_firebase_token(token: str):
        # For test tokens, return mock users
        if token == "valid_token":
            return {"uid": "uid_test", "email": "test@example.com", "role": "clinician"}
        if token == "admin_token":
            return {"uid": "uid_admin", "email": "admin@example.com", "role": "admin"}
        if token == "clinician_token":
            return {"uid": "uid_clinician", "email": "clinician@example.com", "role": "clinician"}
        # For other tokens (including real Firebase JWTs), extract UID from token
        # and return a mock user with clinician role
        try:
            import base64
            import json as json_lib
            # Try to decode the JWT payload to get the UID
            parts = token.split('.')
            if len(parts) >= 2:
                payload = parts[1]
                # Add padding if needed
                padding = 4 - len(payload) % 4
                if padding != 4:
                    payload += '=' * padding
                decoded = base64.urlsafe_b64decode(payload)
                claims = json_lib.loads(decoded)
                uid = claims.get("uid") or claims.get("sub")
                if uid:
                    return {"uid": uid, "email": claims.get("email", "user@example.com"), "role": "clinician"}
        except Exception:
            pass
        raise InvalidTokenError("Invalid token", "Token verification failed")

    monkeypatch.setattr("utils.firebase_auth.get_user_from_firebase_token", mock_get_user_from_firebase_token)
    monkeypatch.setattr("middleware.websocket_auth.get_user_from_firebase_token", mock_get_user_from_firebase_token)

    # Enhanced ML mocks
    class MockICDSemanticEngine(MagicMock):
        model = "sentence-transformers_all-MiniLM-L6-v2"
        index = MagicMock()
        icd_data = [{"code": "I10", "title": "Hypertension"}]
        embeddings = np.array([0.1])

        def map_term(self, term):
            if "hypertension" in term.lower():
                return {"term": term, "icd_code": "I10", "confidence": 0.95}
            return {"term": term, "icd_code": "UNKNOWN", "confidence": 0.0}

    monkeypatch.setattr("ML_core.icd_semantic_engine.ICDSemanticEngine", MockICDSemanticEngine)

    # Celery task with proper attributes for tests
    class MockCeleryTask(MagicMock):
        max_retries = 3
        default_retry_delay = 60

    monkeypatch.setattr("worker.tasks.extract_entities_task", MockCeleryTask())
    monkeypatch.setattr("worker.celery_app.celery_app.send_task", AsyncMock())
    
    class MockControl:
        def ping(self, *args, **kwargs):
            return [{"worker1": "pong"}]
            
    monkeypatch.setattr("worker.celery_app.celery_app.control", MockControl())

    # ----------------------------------------------------------------
    # Global db_layer.db mock with proper async cursor chains
    # ----------------------------------------------------------------
    mock_global_db = MagicMock()
    mock_global_db.command = AsyncMock(return_value={"ok": 1.0})

    # --- users ---
    mock_global_db.users = MagicMock()
    # Dynamic side_effect: returns a fresh copy of whatever return_value is currently set to.
    # This allows tests to override return_value and get their custom data back.
    _users_find_one_mock = AsyncMock()
    _users_find_one_mock.return_value = {"_id": "user123", "role": "clinician", "email": "clinician@example.com"}

    def _user_find_one_effect(*a, **kw):
        rv = _users_find_one_mock.return_value
        if rv is None:
            return None
        return dict(rv) if isinstance(rv, dict) else rv

    _users_find_one_mock.side_effect = _user_find_one_effect
    mock_global_db.users.find_one = _users_find_one_mock
    mock_global_db.users.insert_one = AsyncMock(
        return_value=MagicMock(inserted_id=ObjectId("507f1f77bcf86cd799439011"))
    )
    mock_global_db.users.update_one = AsyncMock(return_value=MagicMock(modified_count=1))

    # users cursor: find().limit().to_list()
    _users_to_list = AsyncMock(return_value=[])
    _users_limit = MagicMock()
    _users_limit.to_list = _users_to_list
    _users_find = MagicMock()
    _users_find.limit = MagicMock(return_value=_users_limit)
    mock_global_db.users.find = MagicMock(return_value=_users_find)

    # --- notes ---
    mock_global_db.notes = MagicMock()
    _notes_find_one_mock = AsyncMock()
    _notes_find_one_mock.return_value = {
        "_id": ObjectId("507f1f77bcf86cd799439011"),
        "title": "Test Note",
        "content": "Test content",
        "created_by": "clinician@example.com",
        "created_at": "2024-01-01T00:00:00Z"
    }

    def _note_find_one_effect(*a, **kw):
        rv = _notes_find_one_mock.return_value
        if rv is None:
            return None
        return dict(rv) if isinstance(rv, dict) else rv

    _notes_find_one_mock.side_effect = _note_find_one_effect
    mock_global_db.notes.find_one = _notes_find_one_mock
    mock_global_db.notes.insert_one = AsyncMock(
        return_value=MagicMock(inserted_id=ObjectId("507f1f77bcf86cd799439011"))
    )
    mock_global_db.notes.update_one = AsyncMock(return_value=MagicMock(modified_count=1))
    mock_global_db.notes.delete_one = AsyncMock(return_value=MagicMock(deleted_count=1))

    # notes cursor: find().skip().limit().sort().to_list()
    _notes_to_list = AsyncMock(return_value=[
        {
            "_id": ObjectId("507f1f77bcf86cd799439011"),
            "title": "Note 1",
            "content": "Content 1",
            "created_by": "test@example.com",
            "created_at": "2024-01-01T00:00:00Z",
            "extraction_status": "pending"
        }
    ])
    _notes_sort = MagicMock()
    _notes_sort.to_list = _notes_to_list
    _notes_limit = MagicMock()
    _notes_limit.sort = MagicMock(return_value=_notes_sort)
    _notes_skip = MagicMock()
    _notes_skip.limit = MagicMock(return_value=_notes_limit)
    _notes_find = MagicMock()
    _notes_find.skip = MagicMock(return_value=_notes_skip)
    mock_global_db.notes.find = MagicMock(return_value=_notes_find)

    # --- extractions / jobs / llm_cache ---
    mock_global_db.extractions = AsyncMock()
    mock_global_db.jobs = AsyncMock()
    mock_global_db.llm_cache = AsyncMock()
    mock_global_db.audit_logs = AsyncMock()

    db_layer.db = mock_global_db

    # AI pipeline mock
    class MockPipeline:
        async def process_note(self, text):
            return {
                "icd_code": "R51",
                "confidence": 0.87,
                "entities": [{"text": "headache", "type": "Symptom", "confidence": 0.92, "icd11_code": "MG2A", "icd_confidence": 0.5}],
                "success": True,
                "latency": 1.2
            }

    monkeypatch.setattr("services.ai_pipeline.pipeline", MockPipeline())

    # Gemini service
    class MockGeminiService:
        async def extract_entities(self, text):
            return {"success": True, "latency": 0.0, "data": {"entities": [{"text": "headache", "type": "Symptom"}]}}

    monkeypatch.setattr("services.gemini_service", MockGeminiService())

    # Health metrics mock
    def mock_get_metrics():
        return {"success": True, "data": {"prometheus": "ok", "redis_ping": True, "mongo_ping": True}}

    monkeypatch.setattr("routes.health.get_metrics", mock_get_metrics)
