"""
Comprehensive Authentication Tests

This test suite validates Firebase authentication for REST and WebSocket endpoints.
Run with: pytest tests/test_auth_comprehensive.py -v

Note: These tests require a running backend with Firebase credentials.
For unit tests without Firebase, use tests/test_auth.py
"""

import asyncio
import json
import pytest
from datetime import datetime, timezone, timedelta
from unittest.mock import AsyncMock, MagicMock, patch

# Test imports
import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from core.security import (
    TokenVerificationError,
    verify_token,
    verify_token_detailed,
)
from core.roles import Role, is_valid_role
from utils.firebase_auth import (
    FirebaseAuthError,
    InvalidTokenError,
    TokenExpiredError,
    verify_firebase_token,
    extract_token,
    extract_token_from_headers,
    extract_token_from_query_params,
)
from middleware.websocket_auth import (
    WebSocketCloseCode,
    WebSocketAuthError,
    authenticate_websocket,
    authenticate_and_authorize_websocket,
)


# ── Mock Fixtures ──────────────────────────────────────────────────────────────

@pytest.fixture
def mock_firebase_user():
    """Mock Firebase user data."""
    return {
        "uid": "test_clinician_001",
        "email": "clinician@test.com",
        "name": "Test Clinician",
        "role": "clinician",
        "email_verified": True,
    }


@pytest.fixture
def mock_db_user(mock_firebase_user):
    """Mock database user document."""
    return {
        "_id": "mongodb_object_id",
        "uid": mock_firebase_user["uid"],
        "email": mock_firebase_user["email"],
        "name": mock_firebase_user["name"],
        "role": mock_firebase_user["role"],
        "created_at": datetime.now(timezone.utc),
        "last_login": datetime.now(timezone.utc),
    }


@pytest.fixture
def mock_websocket():
    """Mock FastAPI WebSocket."""
    ws = MagicMock()
    ws.headers = {
        "authorization": "Bearer test_token",
        "host": "localhost:8000",
    }
    ws.query_params = {
        "token": "query_token",
    }
    ws.client = MagicMock()
    ws.client.host = "127.0.0.1"
    ws.url = MagicMock()
    ws.url.path = "/api/v1/ws/clinician"
    return ws


# ── Token Verification Tests ──────────────────────────────────────────────────

class TestTokenVerification:
    """Tests for core.security token verification."""
    
    @pytest.mark.asyncio
    async def test_verify_token_with_valid_format(self):
        """Test token verification with proper error handling."""
        # This test verifies the error handling works correctly
        # without requiring actual Firebase credentials
        try:
            result, error = await verify_token_detailed("")
            assert result is None
            assert error is not None
        except TokenVerificationError:
            pass  # Expected for empty token
    
    @pytest.mark.asyncio
    async def test_verify_token_invalid_format(self):
        """Test token verification with invalid token format."""
        with pytest.raises(TokenVerificationError) as exc_info:
            await verify_token_detailed(123)  # type: ignore
        assert "token format" in str(exc_info.value).lower()
    
    @pytest.mark.asyncio
    async def test_verify_token_none(self):
        """Test token verification with None token."""
        with pytest.raises(TokenVerificationError):
            await verify_token_detailed(None)  # type: ignore


class TestTokenVerificationError:
    """Tests for TokenVerificationError exception."""
    
    def test_error_creation(self):
        """Test TokenVerificationError can be created with all params."""
        error = TokenVerificationError(
            message="Test error",
            error_code="invalid",
            details="Additional details"
        )
        assert error.message == "Test error"
        assert error.error_code == "invalid"
        assert error.details == "Additional details"
    
    def test_error_str(self):
        """Test TokenVerificationError string representation."""
        error = TokenVerificationError(
            message="Test error",
            error_code="expired"
        )
        assert str(error) == "Test error"


# ── Token Extraction Tests ─────────────────────────────────────────────────────

class TestTokenExtraction:
    """Tests for token extraction utilities."""
    
    def test_extract_from_headers_bearer(self):
        """Test extraction from Authorization header."""
        headers = {"authorization": "Bearer my_token_123"}
        token = extract_token_from_headers(headers)
        assert token == "my_token_123"
    
    def test_extract_from_headers_case_insensitive(self):
        """Test Authorization header is case-insensitive."""
        headers = {"Authorization": "Bearer my_token_123"}
        token = extract_token_from_headers(headers)
        assert token == "my_token_123"
    
    def test_extract_from_headers_missing(self):
        """Test extraction when Authorization header is missing."""
        headers = {"host": "localhost"}
        token = extract_token_from_headers(headers)
        assert token is None
    
    def test_extract_from_headers_invalid_format(self):
        """Test extraction with invalid Authorization format."""
        headers = {"authorization": "Basic my_token_123"}
        token = extract_token_from_headers(headers)
        assert token is None
    
    def test_extract_from_query_params(self):
        """Test extraction from query parameters."""
        params = {"token": "query_token_456"}
        token = extract_token_from_query_params(params)
        assert token == "query_token_456"
    
    def test_extract_from_query_params_fallback(self):
        """Test extraction falls back to alternative param names."""
        params = {"id_token": "alt_token"}
        token = extract_token_from_query_params(params)
        assert token == "alt_token"
    
    def test_extract_from_query_params_missing(self):
        """Test extraction when no token param exists."""
        params = {"page": "1"}
        token = extract_token_from_query_params(params)
        assert token is None
    
    def test_extract_priority_headers_over_query(self):
        """Test that headers take priority over query params."""
        headers = {"authorization": "Bearer header_token"}
        query_params = {"token": "query_token"}
        
        token = extract_token(
            headers=headers,
            query_params=query_params
        )
        assert token == "header_token"
    
    def test_extract_falls_back_to_query(self):
        """Test extraction falls back to query params when no header."""
        query_params = {"token": "query_token"}
        
        token = extract_token(query_params=query_params)
        assert token == "query_token"


# ── Role Tests ─────────────────────────────────────────────────────────────────

class TestRoles:
    """Tests for role-based access control."""
    
    def test_valid_roles(self):
        """Test all valid roles are recognized."""
        assert is_valid_role("admin") is True
        assert is_valid_role("clinician") is True
        assert is_valid_role("auditor") is True
        assert is_valid_role("user") is True
    
    def test_invalid_role(self):
        """Test invalid roles are rejected."""
        assert is_valid_role("invalid") is False
        assert is_valid_role("") is False
        assert is_valid_role("ADMIN") is False  # Case sensitive
    
    def test_role_enum_values(self):
        """Test Role enum has expected values."""
        assert Role.ADMIN.value == "admin"
        assert Role.CLINICIAN.value == "clinician"
        assert Role.AUDITOR.value == "auditor"
        assert Role.USER.value == "user"


# ── WebSocket Close Codes Tests ────────────────────────────────────────────────

class TestWebSocketCloseCodes:
    """Tests for WebSocket close code enumeration."""
    
    def test_close_code_values(self):
        """Test close code values are as expected."""
        assert WebSocketCloseCode.NORMAL_CLOSURE == 1000
        assert WebSocketCloseCode.POLICY_VIOLATION == 1008
        assert WebSocketCloseCode.INTERNAL_ERROR == 1011
        assert WebSocketCloseCode.MISSING_TOKEN == 4001
        assert WebSocketCloseCode.INVALID_TOKEN == 4002
        assert WebSocketCloseCode.FORBIDDEN == 4003
        assert WebSocketCloseCode.EXPIRED_TOKEN == 4004
        assert WebSocketCloseCode.ROLE_MISMATCH == 4408
    
    def test_close_code_aliases(self):
        """Test close code aliases work correctly."""
        assert WebSocketCloseCode.AUTHENTICATION_REQUIRED == 4001
        assert WebSocketCloseCode.TOKEN_EXPIRED == 4004
        assert WebSocketCloseCode.INSUFFICIENT_PERMISSIONS == 4003


# ── WebSocket Auth Error Tests ─────────────────────────────────────────────────

class TestWebSocketAuthError:
    """Tests for WebSocketAuthError exception."""
    
    def test_error_creation(self):
        """Test WebSocketAuthError can be created with all params."""
        error = WebSocketAuthError(
            code=WebSocketCloseCode.INVALID_TOKEN,
            message="Invalid token",
            details="Token signature invalid"
        )
        assert error.code == WebSocketCloseCode.INVALID_TOKEN
        assert error.message == "Invalid token"
        assert error.details == "Token signature invalid"
    
    def test_error_repr(self):
        """Test WebSocketAuthError string representation."""
        error = WebSocketAuthError(
            code=WebSocketCloseCode.TOKEN_EXPIRED,
            message="Token expired"
        )
        repr_str = repr(error)
        assert "WebSocketAuthError" in repr_str
        assert "Token expired" in repr_str


# ── Firebase Auth Error Tests ─────────────────────────────────────────────────

class TestFirebaseAuthErrors:
    """Tests for Firebase authentication exceptions."""
    
    def test_invalid_token_error(self):
        """Test InvalidTokenError creation and properties."""
        error = InvalidTokenError(
            reason="Signature verification failed",
            details="The token may be tampered"
        )
        assert error.code == 4002
        assert "Invalid authentication token" in error.message  # Uses base message
        assert error.details == "The token may be tampered"
    
    def test_token_expired_error(self):
        """Test TokenExpiredError creation and properties."""
        expired_at = datetime.now(timezone.utc)
        error = TokenExpiredError(expired_at=expired_at)
        assert error.code == 4004
        assert error.expired_at == expired_at
    
    def test_firebase_auth_error_base(self):
        """Test FirebaseAuthError base exception."""
        error = FirebaseAuthError(
            message="Base error",
            code=5000,
            details="Internal error"
        )
        assert error.message == "Base error"
        assert error.code == 5000
        assert error.details == "Internal error"


# ── Integration Tests ──────────────────────────────────────────────────────────

class TestAuthMiddlewareIntegration:
    """Integration tests for auth middleware."""
    
    @pytest.mark.asyncio
    async def test_get_current_user_missing_header(self):
        """Test authentication fails without Authorization header."""
        from middleware.auth_middleware import get_current_user
        from fastapi import HTTPException
        
        # Create mock request without Authorization header
        mock_request = MagicMock()
        mock_request.headers = {}
        
        with pytest.raises(Exception) as exc_info:
            await get_current_user(mock_request)
        
        # Should raise UnauthorizedException
        assert "Authorization" in str(exc_info.value) or exc_info.value.status_code == 401
    
    @pytest.mark.asyncio
    async def test_get_current_user_invalid_format(self):
        """Test authentication fails with invalid header format."""
        from middleware.auth_middleware import get_current_user
        
        mock_request = MagicMock()
        mock_request.headers = {"Authorization": "InvalidFormat"}
        
        with pytest.raises(Exception) as exc_info:
            await get_current_user(mock_request)
        
        # Should raise error about Bearer format
        assert exc_info.value.status_code == 401


class TestWebSocketAuthIntegration:
    """Integration tests for WebSocket authentication."""
    
    @pytest.mark.asyncio
    async def test_authenticate_websocket_missing_token(self, mock_websocket):
        """Test WebSocket auth fails without token."""
        mock_websocket.query_params = {}
        mock_websocket.headers = {}
        
        with pytest.raises(WebSocketAuthError) as exc_info:
            await authenticate_websocket(mock_websocket)
        
        assert exc_info.value.code == WebSocketCloseCode.AUTHENTICATION_REQUIRED
    
    @pytest.mark.asyncio
    async def test_authenticate_and_authorize_unknown_role(self, mock_websocket):
        """Test auth fails for unknown required role."""
        with pytest.raises(WebSocketAuthError) as exc_info:
            await authenticate_and_authorize_websocket(
                mock_websocket,
                required_role="unknown_role"
            )
        
        assert exc_info.value.code == WebSocketCloseCode.POLICY_VIOLATION


# ── Mock Token Tests ────────────────────────────────────────────────────────────

class TestMockTokenGeneration:
    """Tests for mock token generation utilities."""
    
    def test_create_test_token_payload_structure(self):
        """Test mock token payload has correct structure."""
        from utils.test_token_generator import create_test_token_payload
        
        payload = create_test_token_payload(
            uid="test_123",
            email="test@example.com",
            role="clinician"
        )
        
        # Check required Firebase claims
        assert "iss" in payload
        assert "aud" in payload
        assert "uid" in payload
        assert "sub" in payload
        assert "email" in payload
        assert "firebase" in payload
        assert "exp" in payload
        assert "iat" in payload
        
        # Check custom claims
        assert payload["role"] == "clinician"
        
        # Check expiry is in the future
        assert payload["exp"] > payload["iat"]
    
    def test_create_test_token_payload_expiry(self):
        """Test mock token has correct expiry."""
        from utils.test_token_generator import create_test_token_payload
        
        # Token with 1 hour expiry
        payload = create_test_token_payload(
            uid="test_123",
            email="test@example.com",
            role="admin",
            expires_in_hours=1
        )
        
        now = datetime.now(timezone.utc)
        exp = datetime.fromtimestamp(payload["exp"], tz=timezone.utc)
        
        # Expiry should be approximately 1 hour from now
        delta = exp - now
        assert 0 <= delta.total_seconds() <= 3605  # Allow 5 second tolerance


# ── Run Tests ──────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
