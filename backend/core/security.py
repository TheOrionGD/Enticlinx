import os
import firebase_admin
from firebase_admin import credentials, auth
import structlog

from core.config import settings

logger = structlog.get_logger()

# Initialize Firebase Admin SDK
def init_firebase():
    if not firebase_admin._apps:
        try:
            cred_path = settings.FIREBASE_CREDENTIALS_PATH
            if not os.path.exists(cred_path):
                logger.warning(f"Firebase credentials not found at {cred_path}. Authentication will fail.")
            else:
                cred = credentials.Certificate(cred_path)
                firebase_admin.initialize_app(cred)
                logger.info("Firebase Admin initialized successfully.")
        except Exception as e:
            logger.error(f"Failed to initialize Firebase Admin: {e}")

init_firebase()

async def verify_token(token: str) -> dict | None:
    """
    Verifies a Firebase ID token and returns the decoded token payload.
    """
    try:
        decoded_token = auth.verify_id_token(token)
        return decoded_token
    except Exception as e:
        logger.error(f"Token verification failed: {e}")
        return None
