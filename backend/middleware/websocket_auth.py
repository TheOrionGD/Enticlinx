"""
WebSocket Authentication Middleware - Production-Ready Implementation.

This module provides robust WebSocket authentication that prevents the
common 403 Forbidden errors caused by improper WebSocket closure.

ROOT CAUSE FIX:
The 403 Forbidden error occurs when trying to close a WebSocket that
hasn't been accepted. This middleware ensures:
1. Always call websocket.accept() before any close operation
2. Use proper exception handling at every stage
3. Provide meaningful error messages to clients

WebSocket Close Codes:
- 4001: Authentication required (no token)
- 4002: Invalid token
- 4003: Insufficient permissions  
- 4004: Token expired
- 4408: Role mismatch (forbidden)
- 1011: Internal error
"""

import structlog
from enum import Enum
from typing import Optional, Callable
from fastapi import WebSocket, WebSocketDisconnect

from utils.firebase_auth import (
    FirebaseAuthError,
    InvalidTokenError,
    TokenExpiredError,
    TokenMissingClaimError,
    FirebaseServiceUnavailableError,
    get_user_from_firebase_token,
    extract_token_from_query_params,
)

logger = structlog.get_logger()


class WebSocketCloseCode(int, Enum):
    """Standard WebSocket close codes for authentication failures."""
    AUTHENTICATION_REQUIRED = 4001
    INVALID_TOKEN = 4002
    INSUFFICIENT_PERMISSIONS = 4003
    TOKEN_EXPIRED = 4004
    ROLE_MISMATCH = 4408
    INTERNAL_ERROR = 1011
    SERVICE_UNAVAILABLE = 503


class WebSocketAuthError(Exception):
    """
    Custom exception for WebSocket authentication failures.
    
    This exception is designed to be caught and handled properly
    to prevent 403 errors by ensuring clean WebSocket closure.
    """
    
    def __init__(
        self, 
        code: WebSocketCloseCode,
        message: str, 
        details: Optional[str] = None,
        user_id: Optional[str] = None,
        role: Optional[str] = None
    ):
        self.code = code
        self.message = message
        self.details = details
        self.user_id = user_id
        self.role = role
        super().__init__(f"[{code.value}] {message}")


async def _send_auth_rejection(
    websocket: WebSocket,
    code: WebSocketCloseCode,
    message: str,
    details: Optional[str] = None
) -> None:
    """
    Send authentication rejection message and close WebSocket properly.
    
    CRITICAL: This function ALWAYS accepts the WebSocket first, then
    sends a rejection message, then closes. This prevents 403 errors.
    
    Args:
        websocket: The WebSocket connection
        code: Close code to use
        message: User-friendly error message
        details: Additional details for logging (not sent to client)
    """
    client_host = websocket.client.host if websocket.client else "unknown"
    
    try:
        # IMPORTANT: Always accept first to prevent 403
        await websocket.accept()
        
        # Send rejection as a JSON message
        import json
        await websocket.send_text(json.dumps({
            "type": "auth_rejected",
            "code": code.value,
            "message": message,
            "details": None  # Never expose details to client
        }))
        
        # Close with the appropriate code
        await websocket.close(code=code.value, reason=message)
        
        logger.info(
            "WebSocket authentication rejected",
            code=code.value,
            message=message,
            client=client_host,
            internal_details=details
        )
        
    except WebSocketDisconnect:
        # Client disconnected before we could send rejection
        logger.debug("Client disconnected during auth rejection")
    except Exception as e:
        # Last resort - force close
        logger.error(
            "Failed to send auth rejection",
            error=str(e),
            client=client_host
        )
        try:
            await websocket.close(code=code.value)
        except Exception:
            pass


async def authenticate_websocket(
    websocket: WebSocket,
    token: Optional[str] = None
) -> dict:
    """
    Authenticate a WebSocket connection using Firebase JWT.
    
    This function:
    1. Extracts token from query parameters if not provided
    2. Validates token presence
    3. Verifies Firebase JWT
    4. Looks up user in database
    5. Returns authenticated user document
    
    CRITICAL: This function handles ALL errors internally and never
    raises exceptions that could cause 403. Use _send_auth_rejection
    for sending error responses.
    
    Args:
        websocket: The WebSocket connection
        token: Optional pre-extracted token
        
    Returns:
        Authenticated user document
        
    Raises:
        WebSocketAuthError: On any authentication failure (handled by caller)
    """
    client_host = websocket.client.host if websocket.client else "unknown"
    
    # Step 1: Extract token from query parameters if not provided
    if not token:
        # Access query params directly from websocket
        query_params = dict(websocket.query_params)
        token = extract_token_from_query_params(query_params)
    
    # Step 2: Check token presence
    if not token:
        logger.warning(
            "WebSocket rejected: no token provided",
            client=client_host,
            path=websocket.url.path if websocket.url else "unknown"
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.AUTHENTICATION_REQUIRED,
            message="Authentication required",
            details="No token provided in query parameters"
        )
    
    # Step 3: Log token info (truncated for security)
    token_preview = f"{token[:15]}...{token[-5:]}" if len(token) > 25 else "***"
    logger.debug(
        "Authenticating WebSocket",
        client=client_host,
        token_preview=token_preview
    )
    
    # Step 4: Verify Firebase token and get user
    try:
        user = await get_user_from_firebase_token(token)
        
        logger.info(
            "WebSocket authenticated successfully",
            user_id=user.get("uid"),
            role=user.get("role"),
            email=user.get("email"),
            client=client_host
        )
        
        return user
        
    except TokenExpiredError as e:
        logger.warning(
            "WebSocket token expired",
            client=client_host,
            expired_at=e.expired_at.isoformat() if e.expired_at else "unknown"
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.TOKEN_EXPIRED,
            message="Authentication token has expired",
            details=str(e),
            user_id=None,
            role=None
        )
        
    except TokenMissingClaimError as e:
        logger.warning(
            "WebSocket token missing claim",
            client=client_host,
            details=e.details
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.INVALID_TOKEN,
            message="Invalid authentication token",
            details=e.details,
            user_id=None,
            role=None
        )
        
    except InvalidTokenError as e:
        logger.warning(
            "WebSocket invalid token",
            client=client_host,
            details=e.details
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.INVALID_TOKEN,
            message="Invalid authentication token",
            details=e.details,
            user_id=None,
            role=None
        )
        
    except FirebaseServiceUnavailableError as e:
        logger.error(
            "WebSocket auth service unavailable",
            client=client_host,
            details=e.details
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.SERVICE_UNAVAILABLE,
            message="Authentication service temporarily unavailable",
            details=e.details,
            user_id=None,
            role=None
        )
        
    except FirebaseAuthError as e:
        logger.error(
            "WebSocket auth failed",
            client=client_host,
            error=e.message,
            details=e.details
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.INVALID_TOKEN,
            message="Authentication failed",
            details=str(e),
            user_id=None,
            role=None
        )
        
    except Exception as e:
        # Unexpected error - log full details
        logger.exception(
            "Unexpected error during WebSocket authentication",
            client=client_host,
            error=str(e),
            error_type=type(e).__name__
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.INTERNAL_ERROR,
            message="Authentication failed due to internal error",
            details=f"Error type: {type(e).__name__}",
            user_id=None,
            role=None
        )


def check_role_permission(user: dict, required_role: str) -> tuple[bool, Optional[str]]:
    """
    Check if a user has permission to access a specific WebSocket channel.
    
    Args:
        user: The authenticated user document
        required_role: The role required for the WebSocket channel
        
    Returns:
        Tuple of (has_permission, error_message)
        - (True, None) if user has permission
        - (False, error_message) if user lacks permission
    """
    if not user:
        return False, "User not authenticated"
    
    user_role = user.get("role")
    if not user_role:
        return False, "User has no assigned role"
    
    # Admin has universal access
    if user_role == "admin":
        return True, None
    
    # Exact role match required (case-insensitive for flexibility)
    if user_role.lower() != required_role.lower():
        return False, (
            f"Role mismatch: user role '{user_role}' "
            f"does not match required role '{required_role}'"
        )
    
    return True, None


async def handle_websocket_auth_failure(
    websocket: WebSocket,
    error: WebSocketAuthError
) -> None:
    """
    Handle WebSocket authentication failure gracefully.
    
    This function ensures the WebSocket is properly closed with
    appropriate error codes to prevent 403 errors.
    
    Args:
        websocket: The WebSocket connection
        error: The WebSocketAuthError that occurred
    """
    client_host = websocket.client.host if websocket.client else "unknown"
    
    logger.warning(
        "WebSocket connection rejected",
        code=error.code.value,
        message=error.message,
        user_id=error.user_id,
        role=error.role,
        client=client_host,
        internal_details=error.details
    )
    
    await _send_auth_rejection(
        websocket=websocket,
        code=error.code,
        message=error.message,
        details=error.details
    )


async def authenticate_and_authorize_websocket(
    websocket: WebSocket,
    required_role: str,
    token: Optional[str] = None
) -> Optional[dict]:
    """
    Complete WebSocket authentication and authorization flow.
    
    This is the main entry point for WebSocket authentication.
    It handles both authentication and role-based authorization.
    
    Args:
        websocket: The WebSocket connection
        required_role: The role required for this endpoint
        token: Optional pre-extracted token
        
    Returns:
        Authenticated user document if successful
        
    Raises:
        WebSocketAuthError: On any authentication/authorization failure
    """
    client_host = websocket.client.host if websocket.client else "unknown"
    
    # Step 1: Authenticate
    try:
        user = await authenticate_websocket(websocket, token)
    except WebSocketAuthError:
        raise  # Re-raise to be handled by caller
    
    # Step 2: Authorize (check role)
    has_permission, error_message = check_role_permission(user, required_role)
    
    if not has_permission:
        logger.warning(
            "WebSocket authorization failed",
            user_id=user.get("uid"),
            user_role=user.get("role"),
            required_role=required_role,
            client=client_host,
            reason=error_message
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.ROLE_MISMATCH,
            message="Insufficient permissions",
            details=error_message,
            user_id=user.get("uid"),
            role=user.get("role")
        )
    
    logger.info(
        "WebSocket authorized successfully",
        user_id=user.get("uid"),
        role=user.get("role"),
        required_role=required_role,
        client=client_host
    )
    
    return user
