"""
Firebase Authentication Utilities for WebSocket Authentication.

This module provides robust Firebase JWT token verification specifically
designed for WebSocket connections where HTTP headers cannot be used.

Key Features:
- Async-safe token verification using Firebase Admin SDK
- Comprehensive error handling with specific error types
- Detailed logging for debugging authentication issues
- Token claim validation (expiry, issuer, audience)
- Support for both uid and sub claims (Firebase compatibility)
- Integration with core.security for shared verification logic
"""

import structlog
from datetime import datetime, timezone
from typing import Optional, Tuple

import firebase_admin
from firebase_admin import auth
from fastapi.concurrency import run_in_threadpool

# Import from core.security for shared verification logic
from core.security import (
    verify_token_detailed as _core_verify_token,
    TokenVerificationError as _CoreTokenError,
)

logger = structlog.get_logger(__name__)


class FirebaseAuthError(Exception):
    """Base exception for Firebase authentication failures."""
    
    def __init__(
        self, 
        message: str, 
        code: int = 4002, 
        details: Optional[str] = None
    ):
        self.message = message
        self.code = code
        self.details = details
        super().__init__(self.message)


class TokenExpiredError(FirebaseAuthError):
    """Raised when the Firebase token has expired."""
    
    def __init__(self, expired_at: datetime, details: Optional[str] = None):
        super().__init__(
            message="Authentication token has expired",
            code=4004,
            details=details or f"Token expired at {expired_at.isoformat()}"
        )
        self.expired_at = expired_at


class InvalidTokenError(FirebaseAuthError):
    """Raised when the token is invalid or malformed."""
    
    def __init__(self, reason: str, details: Optional[str] = None):
        super().__init__(
            message="Invalid authentication token",
            code=4002,
            details=details or reason
        )


class TokenMissingClaimError(FirebaseAuthError):
    """Raised when required claims are missing from the token."""
    
    def __init__(self, claim: str, details: Optional[str] = None):
        super().__init__(
            message=f"Token missing required claim: {claim}",
            code=4002,
            details=details
        )


class FirebaseServiceUnavailableError(FirebaseAuthError):
    """Raised when Firebase Admin SDK is not properly initialized."""
    
    def __init__(self, details: Optional[str] = None):
        super().__init__(
            message="Authentication service unavailable",
            code=503,
            details=details or "Firebase Admin SDK not initialized"
        )


def _is_firebase_initialized() -> bool:
    """Check if Firebase Admin SDK is properly initialized."""
    return bool(firebase_admin._apps)


async def verify_firebase_token(token: str) -> dict:
    """
    Verify a Firebase ID token and return the decoded payload.
    
    This function performs comprehensive token validation:
    1. Checks Firebase Admin SDK is initialized
    2. Verifies JWT signature using Firebase
    3. Validates token expiration
    4. Validates issuer (iss) claim
    5. Validates audience (aud) claim
    6. Extracts user identifier (uid or sub)
    
    This function delegates to core.security.verify_token_detailed for
    the actual verification logic to maintain consistency across the codebase.
    
    Args:
        token: The Firebase ID token to verify
        
    Returns:
        The decoded token payload as a dictionary
        
    Raises:
        FirebaseServiceUnavailableError: If Firebase SDK not initialized
        InvalidTokenError: If token is invalid or verification fails
        TokenExpiredError: If token has expired
        TokenMissingClaimError: If required claims are missing
    """
    # Delegate to core security module for consistent verification
    try:
        decoded_token, error = await _core_verify_token(token)
        
        if error:
            # Map core errors to firebase_auth specific exceptions
            if "expired" in error.lower():
                raise TokenExpiredError(
                    expired_at=datetime.now(timezone.utc),
                    details=error
                )
            elif "unavailable" in error.lower():
                raise FirebaseServiceUnavailableError(details=error)
            else:
                raise InvalidTokenError(reason=error, details=error)
        
        return decoded_token
        
    except _CoreTokenError as e:
        # Handle errors from core module
        if "expired" in e.error_code.lower():
            raise TokenExpiredError(
                expired_at=datetime.now(timezone.utc),
                details=e.details
            )
        elif "unavailable" in e.error_code.lower():
            raise FirebaseServiceUnavailableError(details=e.details)
        else:
            raise InvalidTokenError(reason=e.message, details=e.details)


async def get_user_from_firebase_token(token: str) -> dict:
    """
    Get user information from Firebase token and verify in database.
    
    This function:
    1. Verifies the Firebase token
    2. Extracts the user ID (uid)
    3. Looks up the user in the database
    4. Validates the user's role
    
    Args:
        token: The Firebase ID token
        
    Returns:
        The authenticated user document from the database
        
    Raises:
        FirebaseAuthError subclasses: On any authentication/authorization failure
    """
    # Verify the token
    decoded_token = await verify_firebase_token(token)
    
    # Extract user ID
    uid = decoded_token.get("uid") or decoded_token.get("sub")
    if not uid:
        raise TokenMissingClaimError("uid/sub")
    
    logger.info("Token verified successfully, looking up user in database", uid=uid[:20] if len(uid) > 20 else uid)
    
    # Database lookup
    from database.mongodb import get_db
    
    db = get_db()
    if db is None:
        logger.error("Database unavailable during user lookup")
        raise FirebaseServiceUnavailableError(
            "Database connection unavailable"
        )
    
    user = await db.users.find_one({"uid": uid})
    if not user:
        logger.warning("User not found in database", uid=uid)
        raise InvalidTokenError(
            reason="User not found",
            details=f"No user record found for uid: {uid[:20]}..."
        )
    
    logger.info("User found in database", uid=uid[:20] if len(uid) > 20 else uid, user_role=user.get("role"))
    
    # Validate user role
    user_role = user.get("role")
    if not user_role:
        logger.warning("User has no role assigned", uid=uid)
        raise InvalidTokenError(
            reason="User has no assigned role",
            details="Please contact support to assign a role"
        )
    
    # Validate role is a known value
    from core.roles import Role
    try:
        Role(user_role)
    except ValueError:
        logger.warning("User has invalid role", uid=uid, role=user_role)
        raise InvalidTokenError(
            reason="Invalid user role",
            details=f"User has an unrecognized role: {user_role}"
        )
    
    logger.info(
        "User authenticated via Firebase token",
        uid=uid,
        role=user_role,
        email=user.get("email", "unknown")
    )
    
    return user


def extract_token_from_query_params(query_params: dict) -> Optional[str]:
    """
    Extract authentication token from WebSocket query parameters.
    
    Supports multiple parameter names for flexibility:
    - token
    - id_token
    - access_token
    
    Args:
        query_params: Dictionary of query parameters
        
    Returns:
        The token string if found, None otherwise
    """
    # Try different parameter names (in order of preference)
    for param_name in ["token", "id_token", "access_token"]:
        token = query_params.get(param_name)
        if token:
            logger.debug(f"Token extracted from '{param_name}' parameter")
            return token
    
    logger.debug("No token found in query parameters")
    return None


def extract_token_from_headers(headers: dict) -> Optional[str]:
    """
    Extract authentication token from request headers.
    
    Supports the standard Authorization header format:
    - Authorization: Bearer <id_token>
    
    Args:
        headers: Dictionary of request headers (case-insensitive keys)
        
    Returns:
        The token string if found (without 'Bearer ' prefix), None otherwise
    """
    # Check for Authorization header (case-insensitive)
    auth_header = None
    for key, value in headers.items():
        if key.lower() == "authorization":
            auth_header = value
            break
    
    if not auth_header:
        logger.debug("No Authorization header found")
        return None
    
    # Parse Bearer token format
    parts = auth_header.split()
    if len(parts) == 2 and parts[0].lower() == "bearer":
        token = parts[1]
        logger.debug("Token extracted from Authorization header")
        return token
    
    # Invalid format - not a Bearer token
    logger.warning(
        "Invalid Authorization header format",
        expected_format="Bearer <token>",
        received_format=auth_header[:50] + "..." if len(auth_header) > 50 else auth_header
    )
    return None


def extract_token(token_source: str = None, query_params: dict = None, headers: dict = None) -> Optional[str]:
    """
    Extract authentication token from multiple sources.
    
    This is the main token extraction function that tries multiple sources
    in order of preference:
    1. Direct token parameter (explicitly provided)
    2. Authorization header (Bearer token)
    3. Query parameters (token, id_token, access_token)
    
    Args:
        token_source: Direct token value if already extracted
        query_params: Dictionary of query parameters
        headers: Dictionary of request headers
        
    Returns:
        The token string if found, None otherwise
    """
    # Priority 1: Already extracted token
    if token_source:
        return token_source
    
    # Priority 2: Authorization header
    if headers:
        token = extract_token_from_headers(headers)
        if token:
            return token
    
    # Priority 3: Query parameters
    if query_params:
        token = extract_token_from_query_params(query_params)
        if token:
            return token
    
    logger.debug("No token found in any source")
    return None
