"""
Firebase Admin SDK initialisation and token verification.

Credentials are loaded in priority order:
  1. Environment variables: VITE_FIREBASE_CLIENT_EMAIL + VITE_FIREBASE_PRIVATE_KEY
  2. Credentials file:      VITE_GOOGLE_APPLICATION_CREDENTIALS

SECURITY: Never log private key values.
"""
import os
from typing import Optional, Tuple

import firebase_admin
from firebase_admin import credentials, auth
import structlog
from fastapi.concurrency import run_in_threadpool
from datetime import datetime, timezone

from core.config import settings

logger = structlog.get_logger()


# ── Firebase initialisation ────────────────────────────────────────────────────


def _build_firebase_credentials() -> credentials.Base | None:
    """
    Return Firebase credentials built from env vars or a credentials file.
    Returns None if neither source is available.
    """
    # 1. Prefer environment-variable credentials (no file dependency)
    if settings.FIREBASE_CLIENT_EMAIL and settings.FIREBASE_PRIVATE_KEY:
        cred_dict = {
            "type": "service_account",
            "client_email": settings.FIREBASE_CLIENT_EMAIL,
            "private_key": settings.FIREBASE_PRIVATE_KEY_PARSED,
            "token_uri": "https://oauth2.googleapis.com/token",
            "project_id": settings.FIREBASE_PROJECT_ID or "",
        }
        logger.info("Using environment-based Firebase credentials.")
        return credentials.Certificate(cred_dict)

    # 2. Fall back to credentials file
    cred_path = settings.GOOGLE_APPLICATION_CREDENTIALS
    if cred_path and os.path.exists(cred_path):
        logger.info("Using file-based Firebase credentials.", path=cred_path)
        return credentials.Certificate(cred_path)

    return None


def init_firebase() -> None:
    """Initialise the Firebase Admin SDK (idempotent)."""
    if firebase_admin._apps:
        logger.debug("Firebase Admin SDK already initialized")
        return

    try:
        cred = _build_firebase_credentials()
        if cred is None:
            logger.warning(
                "No Firebase credentials available. "
                "Set VITE_FIREBASE_CLIENT_EMAIL + VITE_FIREBASE_PRIVATE_KEY "
                "or VITE_GOOGLE_APPLICATION_CREDENTIALS. "
                "Authentication will fail."
            )
            return

        firebase_admin.initialize_app(cred)
        logger.info("Firebase Admin initialized successfully.")
    except Exception as e:
        logger.error("Failed to initialize Firebase Admin.", error=str(e))


init_firebase()


# ── Token verification ─────────────────────────────────────────────────────────


class TokenVerificationError(Exception):
    """Custom exception for detailed token verification failures."""
    
    def __init__(self, message: str, error_code: str, details: Optional[str] = None):
        self.message = message
        self.error_code = error_code  # "missing", "invalid", "expired", "revoked", "unavailable"
        self.details = details
        super().__init__(self.message)


async def verify_token(token: str) -> dict | None:
    """
    Verify a Firebase ID token and return the decoded payload.

    Runs Firebase's synchronous verification in a thread pool to avoid
    blocking the asyncio event loop.

    Returns None on any failure (invalid token, expiry, Firebase error).
    For detailed error information, use verify_token_detailed().
    """
    try:
        decoded_token = await verify_token_detailed(token)
        return decoded_token
    except TokenVerificationError as e:
        logger.warning(
            "Token verification failed",
            error_code=e.error_code,
            details=e.details
        )
        return None
    except Exception as e:
        logger.error("Unexpected token verification error", error=str(e))
        return None


async def verify_token_detailed(token: str) -> Tuple[dict, Optional[str]]:
    """
    Verify a Firebase ID token with detailed error information.
    
    Args:
        token: The Firebase ID token to verify
        
    Returns:
        Tuple of (decoded_token, error_message)
        - On success: (decoded_token, None)
        - On failure: (None, error_message)
        
    Raises:
        TokenVerificationError: On verification failures with detailed info
    """
    # Step 1: Check if Firebase is initialized
    if not firebase_admin._apps:
        logger.error("Firebase Admin SDK not initialized")
        raise TokenVerificationError(
            message="Authentication service unavailable",
            error_code="unavailable",
            details="Firebase Admin SDK not initialized. Check server configuration."
        )
    
    # Step 2: Validate token format
    if not token or not isinstance(token, str):
        raise TokenVerificationError(
            message="Invalid token format",
            error_code="missing",
            details=f"Token must be a non-empty string, got: {type(token).__name__}"
        )
    
    # Step 3: Verify token with Firebase
    try:
        decoded_token = await run_in_threadpool(
            auth.verify_id_token, 
            token,
            check_revoked=False  # Set to True in production for revocation checking
        )
        
        # Validate decoded token structure
        if not decoded_token or not isinstance(decoded_token, dict):
            raise TokenVerificationError(
                message="Token verification returned invalid data",
                error_code="invalid",
                details="Firebase SDK returned unexpected response"
            )
        
        # Extract user identifier
        uid = decoded_token.get("uid") or decoded_token.get("sub")
        if not uid:
            raise TokenVerificationError(
                message="Token missing user identifier",
                error_code="invalid",
                details="Token must contain a uid or sub claim"
            )
        
        logger.info(
            "Token verified successfully",
            uid=str(uid)[:8] + "..." if len(str(uid)) > 8 else uid,
            project_id=decoded_token.get("aud", "unknown")[:20]
        )
        
        return (decoded_token, None)
        
    except auth.ExpiredIdTokenError as e:
        logger.warning("Token expired", error=str(e))
        raise TokenVerificationError(
            message="Authentication token has expired",
            error_code="expired",
            details="Please re-authenticate and obtain a new token"
        )
        
    except auth.RevokedIdTokenError as e:
        logger.warning("Token revoked", error=str(e))
        raise TokenVerificationError(
            message="Token has been revoked",
            error_code="revoked",
            details="This token is no longer valid. Please re-authenticate."
        )
        
    except auth.InvalidIdTokenError as e:
        logger.warning("Invalid token", error=str(e))
        raise TokenVerificationError(
            message="Invalid authentication token",
            error_code="invalid",
            details="Token signature verification failed. The token may be malformed or tampered."
        )
        
    except auth.CertificateError as e:
        logger.error("Firebase certificate error", error=str(e))
        raise TokenVerificationError(
            message="Authentication service configuration error",
            error_code="unavailable",
            details=f"Firebase certificate error: {str(e)}"
        )
        
    except Exception as e:
        logger.error("Unexpected token verification error", error=str(e), error_type=type(e).__name__)
        raise TokenVerificationError(
            message="Token verification failed",
            error_code="invalid",
            details=str(e)
        )


def get_firebase_user_email(uid: str) -> Optional[str]:
    """
    Get user email from Firebase by UID.
    
    Args:
        uid: Firebase user UID
        
    Returns:
        User email or None if not found
    """
    try:
        user = auth.get_user(uid)
        return user.email
    except auth.UserNotFoundError:
        return None
    except Exception as e:
        logger.warning("Failed to get Firebase user", uid=uid, error=str(e))
        return None
