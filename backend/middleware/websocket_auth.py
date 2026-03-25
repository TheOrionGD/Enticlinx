"""
Central WebSocket Authentication & Authorization Module for EntityEase.

Production-ready WebSocket auth using Firebase JWT tokens.

Features:
  - Firebase JWT verification (delegates to utils.firebase_auth)
  - Role-based access control: clinician, admin, auditor
  - RFC 6455 compliant close codes: 1008, 1011, 4001–4004
  - WebSocket.accept() is called before sending ANY error response,
    preventing 403 Forbidden responses (browsers / clients require this)
  - Graceful handling of expired, missing, or invalid tokens
  - Admin users bypass all role restrictions (admin-has-all-access policy)
  - No circular imports: only imports from core.* and utils.firebase_auth

Close code reference:
  1008  Policy violation  — generic auth/policy failure
  1011  Internal error    — unexpected server error
   503  Service unavailable — non-standard, used only in error payloads
  4001  Missing / missing auth — no token provided at all
  4002  Invalid token     — token malformed, signature bad, user not found
  4003  Forbidden / insufficient permissions — token valid but role insufficient
  4004  Expired token     — token has expired; refresh and reconnect
  4408  Role mismatch     — authenticated but role doesn't match channel
"""

from __future__ import annotations

import json
from enum import IntEnum
from typing import Optional, Tuple

import structlog
from fastapi import WebSocket

from bson import ObjectId
from database.mongodb import get_database
from core.roles import Role, is_valid_role
from utils.firebase_auth import (
    FirebaseAuthError,
    FirebaseServiceUnavailableError,
    InvalidTokenError,
    TokenExpiredError,
    extract_token,
    get_user_from_firebase_token,
)

logger = structlog.get_logger(__name__)


# ── RFC 6455 Close Codes ──────────────────────────────────────────────────────


class WebSocketCloseCode(IntEnum):
    """
    WebSocket close codes used by EntityEase.

    Standard RFC 6455 codes:
      1000  Normal closure
      1008  Policy violation  — auth failures, forbidden access
      1011  Internal error    — unexpected server-side failures

    Non-standard (used only in JSON error payloads, not raw WS close frames):
       503  Service unavailable — Firebase / DB down

    Application-defined codes (4000–4999):
      4001  Missing token / AUTHENTICATION_REQUIRED — no token supplied
      4002  Invalid token       — malformed, bad signature, or unknown user
      4003  Forbidden / INSUFFICIENT_PERMISSIONS — role insufficient
      4004  Expired token / TOKEN_EXPIRED — token has expired
      4408  Role mismatch / ROLE_MISMATCH — role doesn't match the channel

    Enum aliases (second name for same value, for backward compatibility):
      AUTHENTICATION_REQUIRED  == MISSING_TOKEN    (4001)
      TOKEN_EXPIRED            == EXPIRED_TOKEN    (4004)
      INSUFFICIENT_PERMISSIONS == FORBIDDEN        (4003)
    """

    # Standard codes
    NORMAL_CLOSURE          = 1000
    POLICY_VIOLATION        = 1008
    INTERNAL_ERROR          = 1011

    # Non-standard (used only in JSON payloads)
    SERVICE_UNAVAILABLE     = 503

    # Application codes
    MISSING_TOKEN           = 4001
    AUTHENTICATION_REQUIRED = 4001   # alias — same value as MISSING_TOKEN
    INVALID_TOKEN           = 4002
    FORBIDDEN               = 4003
    INSUFFICIENT_PERMISSIONS = 4003  # alias — same value as FORBIDDEN
    EXPIRED_TOKEN           = 4004
    TOKEN_EXPIRED           = 4004   # alias — same value as EXPIRED_TOKEN
    ROLE_MISMATCH           = 4408   # role doesn't match the requested channel


# ── WebSocket Auth Exception ──────────────────────────────────────────────────


class WebSocketAuthError(Exception):
    """
    Exception raised for WebSocket authentication or authorization failures.

    Attributes:
        code     — WebSocketCloseCode to use when closing the socket
        message  — Human-readable error message (sent to the client)
        details  — Optional internal detail (logged only, never sent to client)
    """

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

    def __repr__(self) -> str:
        return (
            f"WebSocketAuthError(code={self.code!r}, "
            f"message={self.message!r}, details={self.details!r})"
        )


# ── Low-Level Error Responder ─────────────────────────────────────────────────


async def _send_auth_rejection(
    websocket: WebSocket,
    code: WebSocketCloseCode,
    message: str,
) -> None:
    """
    Accept (if not already accepted), send a JSON rejection payload, then close.

    This is the lowest-level helper that GUARANTEES ``accept()`` is called
    before any close attempt, which prevents browsers from receiving a raw
    ``403 Forbidden`` HTTP upgrade response.

    Args:
        websocket: The FastAPI WebSocket connection (may or may not be accepted).
        code: The WebSocketCloseCode for the close frame.
        message: Human-readable reason sent in the JSON body and close reason.
    """
    # Always accept first — a second call to accept() is a no-op in Starlette
    try:
        await websocket.accept()
    except Exception as acc_exc:
        logger.debug("accept() failed (may already be accepted)", error=str(acc_exc))

    payload = json.dumps(
        {
            "type": "auth_rejected",
            "code": int(code),
            "message": message,
        }
    )

    try:
        await websocket.send_text(payload)
    except Exception as send_exc:
        logger.debug(
            "Could not send auth rejection payload (connection may be gone)",
            error=str(send_exc),
        )

    # RFC 6455 reason string must be ≤ 123 bytes
    reason = message[:120] if len(message) > 120 else message
    try:
        await websocket.close(code=int(code), reason=reason)
    except Exception as close_exc:
        logger.debug("Could not close WebSocket cleanly", error=str(close_exc))


# ── Core Authentication ───────────────────────────────────────────────────────


async def authenticate_websocket(
    websocket: WebSocket,
    token: Optional[str] = None,
) -> dict:
    """
    Verify a Firebase JWT token for a WebSocket connection and return the user.

    Token extraction order (first non-empty value wins):
      1. ``token`` argument — pre-extracted from the path/query by FastAPI
      2. ``Authorization: Bearer <token>`` header
      3. Query parameters: ``?token=``, ``?id_token=``, ``?access_token=``

    NOTE: The endpoint should call ``await websocket.accept()`` BEFORE calling
    this function to comply with RFC 6455. If not pre-accepted and an auth error
    occurs, ``_send_auth_rejection`` will call ``accept()`` first before closing.

    Args:
        websocket: FastAPI WebSocket instance.
        token: Optional pre-extracted token string.

    Returns:
        Authenticated user document dict from MongoDB.

    Raises:
        WebSocketAuthError: On any authentication failure.
    """
    # Safely extract headers (MagicMock-safe for testing)
    try:
        headers = dict(websocket.headers)
    except Exception:
        headers = {}

    try:
        query_params = dict(websocket.query_params)
    except Exception:
        query_params = {}

    # Resolve token from all sources
    resolved_token = extract_token(
        token_source=token,
        query_params=query_params,
        headers=headers,
    )

    if not resolved_token:
        logger.warning(
            "WebSocket auth failed: no token supplied",
            client=_client_host(websocket),
            path=_ws_path(websocket),
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.AUTHENTICATION_REQUIRED,
            message=(
                "Authentication token required. "
                "Connect with ?token=<firebase_id_token> or "
                "'Authorization: Bearer <token>' header."
            ),
        )

    # Verify token with Firebase and load user from DB
    try:
        user = await get_user_from_firebase_token(resolved_token)

    except TokenExpiredError as exc:
        logger.warning(
            "WebSocket auth failed: token expired",
            client=_client_host(websocket),
            details=exc.details,
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.TOKEN_EXPIRED,
            message="Authentication token has expired. Please re-authenticate.",
            details=exc.details,
        )

    except InvalidTokenError as exc:
        logger.warning(
            "WebSocket auth failed: invalid token",
            client=_client_host(websocket),
            reason=exc.message,
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.INVALID_TOKEN,
            message=f"Invalid authentication token: {exc.message}",
            details=exc.details,
        )

    except FirebaseServiceUnavailableError as exc:
        logger.error(
            "WebSocket auth failed: Firebase service unavailable",
            details=exc.details,
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.INTERNAL_ERROR,
            message="Authentication service temporarily unavailable. Please try again later.",
            details=exc.details,
        )

    except FirebaseAuthError as exc:
        logger.error(
            "WebSocket auth failed: Firebase error",
            message=exc.message,
            details=exc.details,
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.INVALID_TOKEN,
            message=exc.message,
            details=exc.details,
        )

    except Exception as exc:
        logger.exception(
            "WebSocket auth failed: unexpected error",
            error=str(exc),
            error_type=type(exc).__name__,
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.INTERNAL_ERROR,
            message="Authentication failed due to an internal error.",
            details=str(exc),
        )

    uid = user.get("uid", "unknown")
    role = user.get("role", "unknown")
    logger.info(
        "WebSocket authenticated",
        uid=_truncate(uid),
        role=role,
        path=_ws_path(websocket),
    )
    return user


async def authenticate_with_user_id(
    websocket: WebSocket,
    user_id: Optional[str] = None,
) -> dict:
    """
    Verify a MongoDB user_id for a WebSocket connection and return the user.

    User ID extraction order:
      1. ``user_id`` argument — pre-extracted from query by FastAPI
      2. Query parameters: ``?user_id=``

    Args:
        websocket: FastAPI WebSocket instance.
        user_id: Optional pre-extracted user_id string.

    Returns:
        Authenticated user document dict from MongoDB.

    Raises:
        WebSocketAuthError: On any authentication failure.
    """
    if not user_id:
        user_id = websocket.query_params.get("user_id")

    if not user_id:
        logger.warning(
            "WebSocket auth failed: no user_id supplied",
            client=_client_host(websocket),
            path=_ws_path(websocket),
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.AUTHENTICATION_REQUIRED,
            message="User ID required. Connect with ?user_id=<mongodb_user_id>.",
        )

    # Validate ObjectId format
    if not ObjectId.is_valid(user_id):
        logger.warning(
            "WebSocket auth failed: invalid user_id format",
            client=_client_host(websocket),
            user_id=user_id,
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.INVALID_TOKEN,
            message=f"Invalid User ID format: {user_id}",
        )

    # Look up user in database
    try:
        db = await get_database()
        user = await db.users.find_one({"_id": ObjectId(user_id)})
        
        if not user:
            logger.warning("User not found in database", user_id=user_id)
            raise WebSocketAuthError(
                code=WebSocketCloseCode.INVALID_TOKEN,
                message="User not found in system.",
            )

        if not user.get("is_active", True):
            logger.warning("Inactive user attempted connection", user_id=user_id)
            raise WebSocketAuthError(
                code=WebSocketCloseCode.FORBIDDEN,
                message="User account is inactive.",
            )

    except WebSocketAuthError:
        raise
    except Exception as exc:
        logger.exception(
            "WebSocket auth failed: database error",
            error=str(exc),
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.INTERNAL_ERROR,
            message="Authentication failed due to a database error.",
            details=str(exc),
        )

    # Normalize role
    role = user.get("role", "unknown")
    logger.info(
        "WebSocket authenticated via user_id",
        user_id=user_id,
        role=role,
        path=_ws_path(websocket),
    )
    return user


# ── Role-Based Authorization ──────────────────────────────────────────────────


async def authenticate_and_authorize_websocket(
    websocket: WebSocket,
    required_role: str,
    token: Optional[str] = None,
) -> dict:
    """
    Authenticate a WebSocket connection and enforce role-based access control.

    Authorization rules:
      - Admin users are granted access to ALL channels unconditionally.
      - Other users must have a role that exactly matches ``required_role``
        (case-insensitive comparison after stripping whitespace).
      - An unrecognized ``required_role`` (unknown channel) is always rejected.
      - A user with an unrecognized database role is rejected.

    NOTE: The endpoint should call ``await websocket.accept()`` BEFORE calling
    this function.

    Args:
        websocket: FastAPI WebSocket instance.
        required_role: The role string for this channel, e.g. ``"clinician"``.
        token: Optional pre-extracted token string.

    Returns:
        Authenticated and authorized user document dict.

    Raises:
        WebSocketAuthError: On authentication or authorization failure.
    """
    required_role_norm = (required_role or "").strip().lower()

    # Validate the channel/role name
    if not is_valid_role(required_role_norm):
        logger.error(
            "authenticate_and_authorize_websocket: unknown channel",
            required_role=required_role,
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.POLICY_VIOLATION,
            message=(
                f"Unknown channel '{required_role}'. "
                "Valid channels: clinician, admin, auditor."
            ),
        )

    # Authenticate first (token verification + DB user lookup)
    user = await authenticate_websocket(websocket, token=token)

    # Validate the user's stored role
    user_role = (user.get("role") or "").strip().lower()
    if not is_valid_role(user_role):
        logger.error(
            "WebSocket authz failed: user has invalid role in database",
            uid=_truncate(user.get("uid", "")),
            role=user_role,
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.INVALID_TOKEN,
            message="Your account has an unrecognized role. Please contact support.",
        )

    # Admin override — admin users can access all channels
    if user_role == Role.ADMIN.value:
        logger.info(
            "WebSocket authorized (admin override)",
            uid=_truncate(user.get("uid", "")),
            channel=required_role_norm,
        )
        return user

    # Enforce exact role match for non-admin users
    if user_role != required_role_norm:
        logger.warning(
            "WebSocket authorization denied: role mismatch",
            uid=_truncate(user.get("uid", "")),
            user_role=user_role,
            required_role=required_role_norm,
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.ROLE_MISMATCH,
            message=(
                f"Access denied. This channel requires role '{required_role_norm}'. "
                f"Your role is '{user_role}'."
            ),
        )

    logger.info(
        "WebSocket authorized",
        uid=_truncate(user.get("uid", "")),
        role=user_role,
        channel=required_role_norm,
    )
    return user


async def authenticate_and_authorize_user_id_websocket(
    websocket: WebSocket,
    required_role: str,
    user_id: Optional[str] = None,
) -> dict:
    """
    Authenticate a WebSocket connection via user_id and enforce RBAC.
    """
    required_role_norm = (required_role or "").strip().lower()

    # Validate the channel/role name
    if not is_valid_role(required_role_norm):
        raise WebSocketAuthError(
            code=WebSocketCloseCode.POLICY_VIOLATION,
            message=f"Unknown channel '{required_role}'.",
        )

    # Authenticate via user_id
    user = await authenticate_with_user_id(websocket, user_id=user_id)

    # Validate user role
    user_role = (user.get("role") or "").strip().lower()
    
    # Admin override
    if user_role == Role.ADMIN.value:
        logger.info("WebSocket authorized (admin override)", user_id=str(user["_id"]))
        return user

    # Exact match for others
    if user_role != required_role_norm:
        logger.warning(
            "WebSocket authz denied: role mismatch",
            user_id=str(user["_id"]),
            user_role=user_role,
            required_role=required_role_norm,
        )
        raise WebSocketAuthError(
            code=WebSocketCloseCode.ROLE_MISMATCH,
            message=f"Access denied. Channel requires {required_role_norm}, your role is {user_role}.",
        )

    return user


def check_role_permission(
    user: Optional[dict],
    required_role: str,
) -> Tuple[bool, str]:
    """
    Check whether a user has permission to access a role-gated WebSocket channel.

    Admin users always return ``(True, "")``.

    Args:
        user: Authenticated user document (may be ``None`` or empty).
        required_role: The role required for the channel (case-insensitive).

    Returns:
        ``(allowed: bool, reason: str)`` — reason is empty when allowed.
    """
    if not user:
        return (False, "No user provided")

    user_role = (user.get("role") or "").strip().lower()
    if not user_role:
        return (False, "User has no role assigned")

    # Admin has universal access
    if user_role == Role.ADMIN.value:
        return (True, "")

    required_norm = (required_role or "").strip().lower()
    if user_role == required_norm:
        return (True, "")

    return (
        False,
        f"Role mismatch: user has '{user_role}', channel requires '{required_norm}'",
    )


# ── Error Response Helpers ────────────────────────────────────────────────────


async def handle_websocket_auth_failure(
    websocket: WebSocket,
    error: WebSocketAuthError,
) -> None:
    """
    Accept (if needed), send a structured JSON error, and close the WebSocket.

    Delegates to ``_send_auth_rejection``. Safe to call regardless of whether
    the socket has already been accepted — a second ``accept()`` is a no-op.

    Args:
        websocket: The FastAPI WebSocket connection.
        error: The WebSocketAuthError that triggered the failure.
    """
    await _send_auth_rejection(websocket, error.code, error.message)


# ── Private Helpers ───────────────────────────────────────────────────────────


def _client_host(websocket: WebSocket) -> str:
    """Safely extract the client's host address."""
    try:
        return websocket.client.host if websocket.client else "unknown"
    except Exception:
        return "unknown"


def _ws_path(websocket: WebSocket) -> str:
    """Safely extract the WebSocket path."""
    try:
        return str(websocket.url.path)
    except Exception:
        return "unknown"


def _truncate(value: str, max_len: int = 12) -> str:
    """Truncate a string for safe logging."""
    if len(value) <= max_len:
        return value
    return value[:max_len] + "..."
