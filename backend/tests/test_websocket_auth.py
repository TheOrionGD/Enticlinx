"""
Tests for WebSocket Authentication.

These tests verify the WebSocket authentication flow works correctly,
including proper error handling that prevents 403 Forbidden errors.
"""

import pytest
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timezone

# Import the modules under test
from middleware.websocket_auth import (
    WebSocketAuthError,
    WebSocketCloseCode,
    authenticate_websocket,
    check_role_permission,
    _send_auth_rejection,
    handle_websocket_auth_failure,
    authenticate_and_authorize_websocket,
)

from utils.firebase_auth import (
    FirebaseAuthError,
    InvalidTokenError,
    TokenExpiredError,
    TokenMissingClaimError,
    FirebaseServiceUnavailableError,
    extract_token_from_query_params,
)


class TestCheckRolePermission:
    """Tests for role permission checking."""
    
    def test_admin_has_universal_access(self):
        """Admin users should have access to all roles."""
        user = {"role": "admin", "uid": "admin-123"}
        
        assert check_role_permission(user, "clinician")[0] is True
        assert check_role_permission(user, "auditor")[0] is True
        assert check_role_permission(user, "admin")[0] is True
    
    def test_exact_role_match_required(self):
        """Non-admin users must have exact role match."""
        clinician = {"role": "clinician", "uid": "clinician-123"}
        auditor = {"role": "auditor", "uid": "auditor-123"}
        
        # Clinician can only access clinician channel
        assert check_role_permission(clinician, "clinician")[0] is True
        assert check_role_permission(clinician, "auditor")[0] is False
        
        # Auditor can only access auditor channel
        assert check_role_permission(auditor, "auditor")[0] is True
        assert check_role_permission(auditor, "clinician")[0] is False
    
    def test_role_match_is_case_insensitive(self):
        """Role matching should be case-insensitive."""
        user = {"role": "Clinician", "uid": "user-123"}
        
        assert check_role_permission(user, "clinician")[0] is True
        assert check_role_permission(user, "CLINICIAN")[0] is True
    
    def test_no_user_returns_false(self):
        """No user should return False."""
        assert check_role_permission(None, "clinician")[0] is False
        assert check_role_permission({}, "clinician")[0] is False
    
    def test_user_without_role_returns_false(self):
        """User without role should return False."""
        user = {"uid": "user-123"}
        assert check_role_permission(user, "clinician")[0] is False


class TestExtractTokenFromQueryParams:
    """Tests for token extraction from query parameters."""
    
    def test_extract_from_token_param(self):
        """Should extract from 'token' parameter."""
        params = {"token": "test-token-123"}
        assert extract_token_from_query_params(params) == "test-token-123"
    
    def test_extract_from_id_token_param(self):
        """Should extract from 'id_token' parameter."""
        params = {"id_token": "test-token-456"}
        assert extract_token_from_query_params(params) == "test-token-456"
    
    def test_extract_from_access_token_param(self):
        """Should extract from 'access_token' parameter."""
        params = {"access_token": "test-token-789"}
        assert extract_token_from_query_params(params) == "test-token-789"
    
    def test_token_takes_precedence(self):
        """'token' parameter should take precedence over others."""
        params = {
            "token": "primary-token",
            "id_token": "secondary-token"
        }
        assert extract_token_from_query_params(params) == "primary-token"
    
    def test_returns_none_when_no_token(self):
        """Should return None when no token parameter exists."""
        params = {"other": "value"}
        assert extract_token_from_query_params(params) is None
    
    def test_returns_none_for_empty_params(self):
        """Should return None for empty params."""
        assert extract_token_from_query_params({}) is None


class TestSendAuthRejection:
    """Tests for auth rejection handling."""
    
    @pytest.mark.asyncio
    async def test_accepts_before_close(self):
        """Should always accept WebSocket before closing."""
        mock_ws = AsyncMock()
        mock_ws.accept = AsyncMock()
        mock_ws.send_text = AsyncMock()
        mock_ws.close = AsyncMock()
        mock_ws.client.host = "127.0.0.1"
        
        await _send_auth_rejection(
            mock_ws,
            WebSocketCloseCode.INVALID_TOKEN,
            "Invalid token"
        )
        
        # Should accept first
        mock_ws.accept.assert_called_once()
        # Should send rejection message
        mock_ws.send_text.assert_called_once()
        # Should close with proper code
        mock_ws.close.assert_called_once_with(
            code=WebSocketCloseCode.INVALID_TOKEN.value,
            reason="Invalid token"
        )
    
    @pytest.mark.asyncio
    async def test_handles_websocket_disconnect(self):
        """Should handle WebSocketDisconnect gracefully."""
        mock_ws = AsyncMock()
        mock_ws.accept.side_effect = Exception("WebSocket already closed")
        mock_ws.client.host = "127.0.0.1"
        
        # Should not raise
        await _send_auth_rejection(
            mock_ws,
            WebSocketCloseCode.INVALID_TOKEN,
            "Invalid token"
        )


class TestAuthenticateWebsocket:
    """Tests for WebSocket authentication."""
    
    @pytest.mark.asyncio
    async def test_no_token_raises_auth_error(self):
        """Should raise WebSocketAuthError when no token provided."""
        mock_ws = MagicMock()
        mock_ws.query_params = {}
        mock_ws.client.host = "127.0.0.1"
        mock_ws.url.path = "/ws/clinician"
        
        with pytest.raises(WebSocketAuthError) as exc_info:
            await authenticate_websocket(mock_ws, token=None)
        
        assert exc_info.value.code == WebSocketCloseCode.AUTHENTICATION_REQUIRED
    
    @pytest.mark.asyncio
    async def test_invalid_token_raises_auth_error(self):
        """Should raise WebSocketAuthError for invalid token."""
        mock_ws = MagicMock()
        mock_ws.query_params = {"token": "invalid-token"}
        mock_ws.client.host = "127.0.0.1"
        mock_ws.url.path = "/ws/clinician"
        
        with patch(
            'middleware.websocket_auth.get_user_from_firebase_token',
            new_callable=AsyncMock
        ) as mock_verify:
            mock_verify.side_effect = InvalidTokenError(
                reason="Invalid signature"
            )
            
            with pytest.raises(WebSocketAuthError) as exc_info:
                await authenticate_websocket(mock_ws, token="invalid-token")
            
            assert exc_info.value.code == WebSocketCloseCode.INVALID_TOKEN
    
    @pytest.mark.asyncio
    async def test_expired_token_raises_auth_error(self):
        """Should raise WebSocketAuthError for expired token."""
        mock_ws = MagicMock()
        mock_ws.query_params = {"token": "expired-token"}
        mock_ws.client.host = "127.0.0.1"
        mock_ws.url.path = "/ws/clinician"
        
        with patch(
            'middleware.websocket_auth.get_user_from_firebase_token',
            new_callable=AsyncMock
        ) as mock_verify:
            mock_verify.side_effect = TokenExpiredError(
                expired_at=datetime.now(timezone.utc)
            )
            
            with pytest.raises(WebSocketAuthError) as exc_info:
                await authenticate_websocket(mock_ws, token="expired-token")
            
            assert exc_info.value.code == WebSocketCloseCode.TOKEN_EXPIRED


class TestAuthenticateAndAuthorizeWebsocket:
    """Tests for combined auth and authorization."""
    
    @pytest.mark.asyncio
    async def test_authentication_failure(self):
        """Should raise WebSocketAuthError on auth failure."""
        mock_ws = MagicMock()
        mock_ws.query_params = {}
        mock_ws.client.host = "127.0.0.1"
        mock_ws.url.path = "/ws/clinician"
        
        with pytest.raises(WebSocketAuthError):
            await authenticate_and_authorize_websocket(
                mock_ws,
                required_role="clinician",
                token=None
            )
    
    @pytest.mark.asyncio
    async def test_authorization_failure(self):
        """Should raise WebSocketAuthError on role mismatch."""
        mock_ws = MagicMock()
        mock_ws.query_params = {"token": "valid-token"}
        mock_ws.client.host = "127.0.0.1"
        mock_ws.url.path = "/ws/clinician"
        
        with patch(
            'middleware.websocket_auth.authenticate_websocket',
            new_callable=AsyncMock
        ) as mock_auth:
            # Return a user with different role
            mock_auth.return_value = {
                "uid": "user-123",
                "role": "auditor",
                "email": "auditor@example.com"
            }
            
            with pytest.raises(WebSocketAuthError) as exc_info:
                await authenticate_and_authorize_websocket(
                    mock_ws,
                    required_role="clinician",
                    token="valid-token"
                )
            
            assert exc_info.value.code == WebSocketCloseCode.ROLE_MISMATCH
    
    @pytest.mark.asyncio
    async def test_successful_auth_and_authz(self):
        """Should return user on successful auth and authz."""
        mock_ws = MagicMock()
        mock_ws.query_params = {"token": "valid-token"}
        mock_ws.client.host = "127.0.0.1"
        mock_ws.url.path = "/ws/clinician"
        
        with patch(
            'middleware.websocket_auth.authenticate_websocket',
            new_callable=AsyncMock
        ) as mock_auth:
            mock_auth.return_value = {
                "uid": "clinician-123",
                "role": "clinician",
                "email": "clinician@example.com"
            }
            
            user = await authenticate_and_authorize_websocket(
                mock_ws,
                required_role="clinician",
                token="valid-token"
            )
            
            assert user["uid"] == "clinician-123"
            assert user["role"] == "clinician"


class TestWebSocketCloseCodes:
    """Tests for WebSocket close code values."""
    
    def test_close_code_values(self):
        """Verify close code values match expectations."""
        assert WebSocketCloseCode.AUTHENTICATION_REQUIRED.value == 4001
        assert WebSocketCloseCode.INVALID_TOKEN.value == 4002
        assert WebSocketCloseCode.INSUFFICIENT_PERMISSIONS.value == 4003
        assert WebSocketCloseCode.TOKEN_EXPIRED.value == 4004
        assert WebSocketCloseCode.ROLE_MISMATCH.value == 4408
        assert WebSocketCloseCode.INTERNAL_ERROR.value == 1011
        assert WebSocketCloseCode.SERVICE_UNAVAILABLE.value == 503


# ── Integration Tests ─────────────────────────────────────────────────────────

class TestWebSocketAuthIntegration:
    """
    Integration tests that verify the complete auth flow.
    
    These tests mock Firebase and database to test the full flow.
    """
    
    @pytest.mark.asyncio
    async def test_full_auth_flow_success(self):
        """Test complete successful auth flow."""
        mock_ws = MagicMock()
        mock_ws.query_params = {"token": "valid-clinician-token"}
        mock_ws.client.host = "192.168.1.100"
        mock_ws.url.path = "/ws/clinician"
        
        with patch(
            'middleware.websocket_auth.get_user_from_firebase_token',
            new_callable=AsyncMock
        ) as mock_verify:
            mock_verify.return_value = {
                "uid": "clinician-abc",
                "role": "clinician",
                "email": "dr.smith@hospital.com",
                "display_name": "Dr. Smith"
            }
            
            user = await authenticate_and_authorize_websocket(
                mock_ws,
                required_role="clinician",
                token="valid-clinician-token"
            )
            
            assert user["uid"] == "clinician-abc"
            assert user["role"] == "clinician"
            assert user["email"] == "dr.smith@hospital.com"
    
    @pytest.mark.asyncio
    async def test_full_auth_flow_admin_access(self):
        """Test admin has universal access."""
        mock_ws = MagicMock()
        mock_ws.query_params = {"token": "admin-token"}
        mock_ws.client.host = "192.168.1.1"
        mock_ws.url.path = "/ws/clinician"
        
        with patch(
            'middleware.websocket_auth.authenticate_websocket',
            new_callable=AsyncMock
        ) as mock_auth:
            mock_auth.return_value = {
                "uid": "admin-001",
                "role": "admin",
                "email": "admin@system.com"
            }
            
            # Admin should access any role
            user = await authenticate_and_authorize_websocket(
                mock_ws,
                required_role="clinician",
                token="admin-token"
            )
            
            assert user["role"] == "admin"
    
    @pytest.mark.asyncio
    async def test_error_does_not_cause_403(self):
        """
        CRITICAL TEST: Verify that auth errors don't cause 403.
        
        This test ensures that when authentication fails, we properly
        accept the WebSocket, send error, then close - never causing
        a 403 Forbidden response.
        """
        mock_ws = AsyncMock()
        mock_ws.query_params = {}
        mock_ws.client.host = "10.0.0.1"
        mock_ws.url.path = "/ws/clinician"
        
        # Simulate the flow that causes 403
        try:
            await authenticate_websocket(mock_ws, token=None)
        except WebSocketAuthError as e:
            # Handle the error
            await handle_websocket_auth_failure(mock_ws, e)
        
        # Verify WebSocket was accepted (this prevents 403)
        mock_ws.accept.assert_called_once()
        
        # Verify we sent an error message
        mock_ws.send_text.assert_called_once()
        
        # Verify we closed with proper code
        mock_ws.close.assert_called_once()


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
