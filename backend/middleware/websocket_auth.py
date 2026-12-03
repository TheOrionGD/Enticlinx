"""
Central WebSocket Authentication & Authorization Module for Enticlinx.

Production-ready WebSocket auth using server-side sessions.
"""

from __future__ import annotations

import json
from enum import IntEnum
from typing import Optional, Tuple

import structlog
from fastapi import WebSocket

from bson import ObjectId
from core.roles import Role, is_valid_role
from database.mongodb import get_async_db, get_database

logger = structlog.get_logger(__name__)


# ── RFC 6455 Close Codes ──────────────────────────────────────────────────────


class WebSocketCloseCode(IntEnum):
    """
    WebSocket close codes used by Enticlinx.
    """
    NORMAL_CLOSURE          = 1000
    POLICY_VIOLATION        = 1008
    INTERNAL_ERROR          = 1011
    SERVICE_UNAVAILABLE     = 503

    # Application codes
    AUTHENTICATION_REQUIRED = 4001
    INVALID_SESSION         = 4002
    FORBIDDEN               = 4003
    SESSION_EXPIRED         = 4004
    ROLE_MISMATCH           = 4408


# ── WebSocket Auth Exception ──────────────────────────────────────────────────


class WebSocketAuthError(Exception):
    """Exception raised for WebSocket authentication or authorization failures."""
    def __init__(
        self,
        code: WebSocketCloseCode,
        message: str,
        details: Optional[str] = None,
    ) -> None:
        self.code = code
        self.message = message
        self.details = details
        super().__init__(message)


# ── Low-Level Error Responder ─────────────────────────────────────────────────


async def _send_auth_rejection(
    websocket: WebSocket,
    code: WebSocketCloseCode,
    message: str,
) -> None:
    """Accept (if not already accepted), send a JSON rejection payload, then close."""
    try:
        await websocket.accept()
    except Exception as e: logger.warning("Silent error suppressed", error=str(e))

    payload = json.dumps({
        "type": "auth_rejected",
        "code": int(code),
        "message": message,
    })

    try:
        await websocket.send_text(payload)
    except Exception as e: logger.warning("Silent error suppressed", error=str(e))

    safe_msg = str(message)
    reason = safe_msg[:120] if len(safe_msg) > 120 else safe_msg
    try:
        await websocket.close(code=int(code), reason=reason)
    except Exception as e: logger.warning("Silent error suppressed", error=str(e))


# ── Core Authentication ───────────────────────────────────────────────────────


async def authenticate_websocket(websocket: WebSocket) -> dict:
    """Verify a session cookie for a WebSocket connection."""
    from core.session_auth import SESSION_COOKIE_NAME, validate_session

    session_id = websocket.cookies.get(SESSION_COOKIE_NAME)

    if not session_id:
        logger.warning("WebSocket auth failed: no session cookie", client=_client_host(websocket))
        raise WebSocketAuthError(
            code=WebSocketCloseCode.AUTHENTICATION_REQUIRED,
            message="Authentication session required. Please login.",
        )

    session = await validate_session(session_id)
    if not session:
        raise WebSocketAuthError(
            code=WebSocketCloseCode.SESSION_EXPIRED,
            message="Invalid or expired session. Please re-authenticate.",
        )

    user_id = session.get("user_id")
    if not user_id:
        raise WebSocketAuthError(code=WebSocketCloseCode.INTERNAL_ERROR, message="Session corrupted.")

    try:
        db = await get_async_db()
        if db is None:
            raise WebSocketAuthError(code=WebSocketCloseCode.SERVICE_UNAVAILABLE, message="Database unavailable.")
        user = await db.users.find_one({"_id": ObjectId(user_id)})
    except WebSocketAuthError:
        raise
    except Exception as exc:
        logger.error("WebSocket auth DB lookup failed", error=str(exc))
        raise WebSocketAuthError(code=WebSocketCloseCode.INTERNAL_ERROR, message="Internal database error.")

    if not user:
        raise WebSocketAuthError(code=WebSocketCloseCode.INVALID_SESSION, message="User not found.")

    if user.get("status") != "active":
        raise WebSocketAuthError(code=WebSocketCloseCode.FORBIDDEN, message="Account is inactive.")

    return user


async def authenticate_and_authorize_websocket(
    websocket: WebSocket,
    required_role: str,
) -> dict:
    """Authenticate and enforce role-based access control."""
    required_role_norm = (required_role or "").strip().lower()

    if not is_valid_role(required_role_norm):
        raise WebSocketAuthError(
            code=WebSocketCloseCode.POLICY_VIOLATION,
            message=f"Unknown channel '{required_role}'.",
        )

    user = await authenticate_websocket(websocket)

    user_role = (user.get("role") or "").strip().lower()
    if not is_valid_role(user_role):
        raise WebSocketAuthError(code=WebSocketCloseCode.INVALID_SESSION, message="Invalid role configuration.")

    if user_role == Role.ADMIN.value:
        return user

    if user_role != required_role_norm:
        logger.warning("WebSocket authz denied: role mismatch", user_id=str(user.get("_id")), user_role=user_role, required_role=required_role_norm)
        raise WebSocketAuthError(
            code=WebSocketCloseCode.ROLE_MISMATCH,
            message=f"Access denied. Channel requires '{required_role_norm}'. Your role is '{user_role}'.",
        )

    return user


async def handle_websocket_auth_failure(websocket: WebSocket, error: WebSocketAuthError) -> None:
    """Handle WebSocket auth failure by sending rejection and closing."""
    await _send_auth_rejection(websocket, error.code, error.message)


# ── Private Helpers ───────────────────────────────────────────────────────────


def _client_host(websocket: WebSocket) -> str:
    try:
        return websocket.client.host if websocket.client else "unknown"
    except Exception:
        return "unknown"
