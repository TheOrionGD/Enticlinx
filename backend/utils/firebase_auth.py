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
"""

import structlog
from datetime import datetime, timezone
from typing import Optional

import firebase_admin
from firebase_admin import auth
from fastapi.concurrency import run_in_threadpool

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
    # Step 1: Check Firebase initialization
    if not _is_firebase_initialized():
        logger.error("Firebase Admin SDK not initialized")
        raise FirebaseServiceUnavailableError(
            "Firebase Admin SDK has not been initialized. "
            "Check server configuration and credentials."
        )
    
    # Step 2: Validate token format (basic check)
    if not token or not isinstance(token, str):
        logger.warning("Invalid token format received", 
                      token_type=type(token).__name__)
        raise InvalidTokenError(
            reason="Token must be a non-empty string",
            details=f"Received token type: {type(token).__name__}"
        )
    
    # Step 3: Verify token with Firebase (runs in thread pool for async safety)
    try:
        decoded_token = await run_in_threadpool(
            auth.verify_id_token, 
            token,
            check_revoked=False  # Set to True for production with revocation checking
        )
    except auth.InvalidIdTokenError as e:
        logger.warning("Invalid Firebase ID token", error=str(e))
        raise InvalidTokenError(
            reason="Token signature verification failed",
            details=f"The token may be malformed or tampered: {str(e)}"
        )
    except auth.ExpiredIdTokenError as e:
        logger.warning("Firebase token expired", error=str(e))
        exp_timestamp = e.args[0] if e.args else None
        if exp_timestamp:
            try:
                expired_at = datetime.fromtimestamp(exp_timestamp, tz=timezone.utc)
                raise TokenExpiredError(expired_at)
            except (ValueError, TypeError):
                pass
        raise TokenExpiredError(
            expired_at=datetime.now(timezone.utc),
            details="Token has expired"
        )
    except auth.RevokedIdTokenError as e:
        logger.warning("Firebase token revoked", error=str(e))
        raise InvalidTokenError(
            reason="Token has been revoked",
            details="This token is no longer valid. Please re-authenticate."
        )
    except auth.CertificateError as e:
        logger.error("Firebase certificate error", error=str(e))
        raise FirebaseServiceUnavailableError(
            details=f"Firebase certificate configuration error: {str(e)}"
        )
    except Exception as e:
        logger.error("Unexpected error during token verification", 
                    error=str(e), 
                    error_type=type(e).__name__)
        raise InvalidTokenError(
            reason="Token verification failed",
            details=str(e)
        )
    
    # Step 4: Validate decoded token structure
    if not decoded_token or not isinstance(decoded_token, dict):
        logger.error("Invalid decoded token structure", 
                    token_type=type(decoded_token).__name__)
        raise InvalidTokenError(
            reason="Token verification returned invalid data",
            details="The Firebase SDK returned an unexpected response"
        )
    
    # Step 5: Validate issuer (iss claim)
    # Firebase tokens should have iss ending with googleapis.com
    iss = decoded_token.get("iss", "")
    if not iss.endswith("googleapis.com"):
        logger.warning("Invalid token issuer", iss=iss)
        raise InvalidTokenError(
            reason="Invalid token issuer",
            details=f"Expected issuer ending with 'googleapis.com', got: {iss}"
        )
    
    # Step 6: Validate audience (aud claim) - should match Firebase project
    aud = decoded_token.get("aud")
    if not aud:
        logger.warning("Token missing audience claim")
        raise TokenMissingClaimError("aud", "Token must have an audience (aud) claim")
    
    # Step 7: Extract user identifier
    # Firebase uses both 'uid' and 'sub' claims - support both for compatibility
    uid = decoded_token.get("uid") or decoded_token.get("sub")
    if not uid:
        logger.warning("Token missing user identifier", 
                      available_claims=list(decoded_token.keys()))
        raise TokenMissingClaimError(
            "uid/sub", 
            "Token must contain a user identifier (uid or sub claim)"
        )
    
    # Step 8: Additional validation - check Firebase claims
    if "firebase" not in decoded_token:
        logger.debug("Token does not contain Firebase-specific claims")
    
    # Log successful verification (truncated for security)
    logger.info(
        "Firebase token verified successfully",
        uid=str(uid)[:20] + "..." if len(str(uid)) > 20 else uid,
        iss=iss,
        aud=str(aud)[:20] + "..." if len(str(aud)) > 20 else aud
    )
    
    return decoded_token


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
