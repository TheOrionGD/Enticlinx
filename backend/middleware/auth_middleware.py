"""
Central HTTP Authentication & Authorization Middleware for EntityEase.

Production-ready authentication using Firebase JWT tokens for HTTP endpoints.

Security Features:
  - Firebase ID token verification (shared logic with websocket_auth)
  - MongoDB user lookup by Firebase UID
  - Role-based access control via FastAPI Depends()
  - Admin-has-all-access policy: admin users bypass any role restriction
  - NO token logging (security requirement)
  - Proper HTTPException status codes: 401 Unauthorized / 403 Forbidden

Usage examples:
  # Require any authenticated user
  @router.get("/me")
  async def profile(user: dict = Depends(get_current_user)): ...

  # Require a specific role (admin also allowed)
  @router.post("/notes")
  async def create(user: dict = Depends(require_role(Role.CLINICIAN))): ...

  # Require one of several roles (admin also allowed)
  @router.get("/report")
  async def report(user: dict = Depends(require_any_role(Role.AUDITOR, Role.CLINICIAN))): ...

  # Convenience shorthands
  @router.get("/admin")
  async def admin_view(user: dict = Depends(require_admin())): ...
"""

from datetime import datetime, timezone

import structlog
from fastapi import Depends, HTTPException, Request

from core.exceptions import ForbiddenException, UnauthorizedException
from core.roles import Role, is_valid_role
from core.security import verify_token, verify_token_detailed, TokenVerificationError
from database.mongodb import get_db

logger = structlog.get_logger()


# ── HTTP Bearer Token Extraction & Verification ───────────────────────────────


async def get_current_user(request: Request) -> dict:
    """
    Extract and validate the current user from the HTTP Authorization header.

    Expected header format:
        Authorization: Bearer <firebase_id_token>

    Flow:
      1. Extract Bearer token from Authorization header
      2. Verify Firebase ID token (async, thread-pool safe)
      3. Look up user in MongoDB by Firebase UID
      4. Validate the user's role
      5. Update last_login timestamp (fire-and-forget)

    Security:
      - The token itself is NEVER logged
      - Only a truncated uid is logged for audit purposes

    Raises:
        UnauthorizedException (401): Missing/invalid/expired token, user not found
        HTTPException (503): Database unavailable
    """
    auth_header = request.headers.get("Authorization")

    if not auth_header:
        raise UnauthorizedException(
            "Missing Authorization header. "
            "Provide 'Authorization: Bearer <firebase_id_token>'."
        )

    if not auth_header.startswith("Bearer "):
        raise UnauthorizedException(
            "Invalid Authorization header format. Expected 'Bearer <token>'."
        )

    parts = auth_header.split(" ", 1)
    if len(parts) < 2 or not parts[1].strip():
        raise UnauthorizedException("Empty token in Authorization header.")

    token = parts[1].strip()

    # Verify with Firebase using detailed verification (NEVER log the raw token)
    try:
        decoded_token, error_msg = await verify_token_detailed(token)
        if decoded_token is None:
            raise UnauthorizedException(
                "Invalid or expired Firebase token. Please re-authenticate."
            )
    except TokenVerificationError as e:
        logger.warning(
            "Token verification failed",
            error_code=e.error_code,
            details=e.details
        )
        raise UnauthorizedException(e.message)

    uid = decoded_token.get("uid")
    if not uid:
        raise UnauthorizedException(
            "Token does not contain a user identifier (uid)."
        )

    db = get_db()
    if db is None:
        raise HTTPException(
            status_code=503,
            detail="Database unavailable. Please try again later.",
        )

    user = await db.users.find_one({"uid": uid})
    if not user:
        raise UnauthorizedException(
            "User not found. Please contact support if you believe this is an error."
        )

    user_role = user.get("role")
    if not is_valid_role(user_role):
        logger.error(
            "Invalid role in database",
            user_id=uid[:8] + "...",
            role=user_role,
        )
        raise UnauthorizedException(
            f"Invalid user role '{user_role}'. Please contact support."
        )

    # Security: log only truncated uid + role, NEVER the token
    logger.info(
        "HTTP user authenticated",
        user_id=uid[:8] + "...",
        role=user_role,
    )

    # Update last_login — fire-and-forget; never fail auth because of this
    try:
        await db.users.update_one(
            {"uid": uid},
            {"$set": {"last_login": datetime.now(timezone.utc)}},
        )
    except Exception:
        pass

    request.state.user = user
    return user


# ── Role-Based Access Control Dependencies ────────────────────────────────────


def require_role(required_role: Role):
    """
    Dependency factory: require a specific role (admin always allowed).

    Admin users bypass this check unconditionally.

    Args:
        required_role: The Role enum value that must match the user's role.

    Returns:
        FastAPI dependency callable.

    Example::

        @router.post("/notes")
        async def create_note(user: dict = Depends(require_role(Role.CLINICIAN))):
            ...
    """
    async def _role_checker(user: dict = Depends(get_current_user)) -> dict:
        user_role = (user.get("role") or "").strip().lower()

        # Admin has universal access to all endpoints
        if user_role == Role.ADMIN.value:
            return user

        if user_role != required_role.value:
            raise ForbiddenException(
                f"Access denied. Required role: '{required_role.value}'. "
                f"Your role: '{user_role}'."
            )
        return user

    return _role_checker


def require_any_role(*roles: Role):
    """
    Dependency factory: require one of several roles (admin always allowed).

    Admin users bypass this check unconditionally.

    Args:
        *roles: One or more Role enum values that are permitted.

    Returns:
        FastAPI dependency callable.

    Example::

        @router.get("/report")
        async def report(
            user: dict = Depends(require_any_role(Role.AUDITOR, Role.CLINICIAN))
        ):
            ...
    """
    async def _role_checker(user: dict = Depends(get_current_user)) -> dict:
        user_role = (user.get("role") or "").strip().lower()

        # Admin has universal access to all endpoints
        if user_role == Role.ADMIN.value:
            return user

        allowed = [r.value for r in roles]
        if user_role not in allowed:
            raise ForbiddenException(
                f"Access denied. Allowed roles: {allowed}. "
                f"Your role: '{user_role}'."
            )
        return user

    return _role_checker


def require_authenticated():
    """
    Dependency: require only that the user is authenticated (any role).

    Returns:
        FastAPI dependency callable.
    """
    async def _checker(user: dict = Depends(get_current_user)) -> dict:
        return user

    return _checker


# ── Convenience Shorthands ────────────────────────────────────────────────────


def require_admin():
    """Shorthand — require ADMIN role."""
    return require_role(Role.ADMIN)


def require_clinician_or_admin():
    """Shorthand — require CLINICIAN or ADMIN role."""
    return require_any_role(Role.CLINICIAN, Role.ADMIN)


def require_auditor_or_admin():
    """Shorthand — require AUDITOR or ADMIN role."""
    return require_any_role(Role.AUDITOR, Role.ADMIN)
