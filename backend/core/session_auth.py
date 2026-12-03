"""
Core Session Authentication Logic for Enticlinx.
Handles session creation, validation, and cookie management.
"""

import uuid
from datetime import datetime, timezone, timedelta
from typing import Optional, Dict, Any
import structlog
from fastapi import Request, Response
from database.mongodb import get_async_db
from models.session import Session

logger = structlog.get_logger(__name__)

# Constants
SESSION_COOKIE_NAME = "ee_session"
SESSION_EXPIRE_DAYS = 7

async def create_session(user_id: str, role: str) -> str:
    """
    Create a new session in MongoDB and return the session ID.
    """
    db = await get_async_db()
    if db is None:
        raise Exception("Database unavailable")

    session_id = str(uuid.uuid4())
    expires_at = datetime.now(timezone.utc) + timedelta(days=SESSION_EXPIRE_DAYS)

    session = Session(
        session_id=session_id,
        user_id=user_id,
        role=role,
        expires_at=expires_at
    )

    await db.sessions.insert_one(session.to_dict())
    
    logger.info("Session created", user_id=user_id, session_id=session_id)
    return session_id

async def validate_session(session_id: str) -> Optional[Dict[str, Any]]:
    """
    Validate a session ID against MongoDB.
    Returns session data if valid, None otherwise.
    """
    db = await get_async_db()
    if db is None:
        return None

    session_data = await db.sessions.find_one({"session_id": session_id})
    if not session_data:
        return None

    expires_at = session_data.get("expires_at")
    if expires_at and expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        logger.warning("Session expired", session_id=session_id)
        await delete_session(session_id)
        return None

    return session_data

async def delete_session(session_id: str):
    """
    Delete a session from MongoDB.
    """
    db = await get_async_db()
    if db is None:
        return

    await db.sessions.delete_one({"session_id": session_id})
    logger.info("Session deleted", session_id=session_id)

def set_session_cookie(response: Response, session_id: str):
    """
    Set a secure HTTP-only cookie with the session ID.
    """
    from core.config import settings
    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=session_id,
        httponly=True,
        secure=settings.IS_PRODUCTION,
        samesite="lax",
        max_age=SESSION_EXPIRE_DAYS * 24 * 60 * 60
    )

def clear_session_cookie(response: Response):
    """
    Clear the session cookie.
    """
    response.delete_cookie(SESSION_COOKIE_NAME)
