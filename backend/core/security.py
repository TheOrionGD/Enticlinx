"""
Firebase Admin SDK initialisation and token verification.

Credentials are loaded in priority order:
  1. Environment variables: VITE_FIREBASE_CLIENT_EMAIL + VITE_FIREBASE_PRIVATE_KEY
  2. Credentials file:      VITE_GOOGLE_APPLICATION_CREDENTIALS

SECURITY: Never log private key values.
"""
import os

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
        logger.info("Firebase Admin initialised successfully.")
    except Exception as e:
        logger.error("Failed to initialise Firebase Admin.", error=str(e))


init_firebase()


# ── Token verification ─────────────────────────────────────────────────────────


async def verify_token(token: str) -> dict | None:
    """
    Verify a Firebase ID token and return the decoded payload.

    Runs Firebase's synchronous verification in a thread pool to avoid
    blocking the asyncio event loop.

    Returns None on any failure (invalid token, expiry, Firebase error).
    """
    try:
        decoded_token = await run_in_threadpool(auth.verify_id_token, token)

        # Extra expiration guard (Firebase SDK should already handle this)
        exp_timestamp = decoded_token.get("exp")
        if exp_timestamp:
            current_time = datetime.now(timezone.utc).timestamp()
            if current_time > exp_timestamp:
                logger.warning(
                    "Token expired", exp=exp_timestamp, current=current_time
                )
                return None

        return decoded_token
    except Exception as e:
        logger.error("Token verification failed.", error=str(e))
        return None
