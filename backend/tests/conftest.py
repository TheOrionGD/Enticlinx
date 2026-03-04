import pytest
from unittest.mock import AsyncMock, MagicMock
from fastapi.testclient import TestClient

from main import app
from core import security
from database import mongodb

@pytest.fixture
def client():
    return TestClient(app)

@pytest.fixture
def mock_db(monkeypatch):
    mock = MagicMock()
    # Mock collections
    mock.users = AsyncMock()
    mock.notes = AsyncMock()
    mock.extractions = AsyncMock()
    
    monkeypatch.setattr(mongodb, "get_db", lambda: mock)
    return mock

@pytest.fixture
def mock_auth(monkeypatch):
    async def mock_verify(token):
        if token == "valid_token":
            return {"email": "test@example.com"}
        if token == "admin_token":
            return {"email": "admin@example.com"}
        if token == "doctor_token":
            return {"email": "doctor@example.com"}
        return None
        
    monkeypatch.setattr(security, "verify_token", mock_verify)
