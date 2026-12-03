"""
Central HTTP User Resolution and Role Authorization for Enticlinx.

All user identity is resolved explicitly from request input instead of sessions,
JWTs, headers, or cookies.
"""

from datetime import datetime, timezone

import structlog
from fastapi import Depends, HTTPException, Query, Request

from core.exceptions import ForbiddenException
from core.roles import Role, is_valid_role
from database.mongodb import get_async_db

logger = structlog.get_logger()


async def get_current_user(
    request: Request,
    user_email: str | None = Query(None, alias="user_email"),
    explicit_user_id: str | None = Query(None, alias="user_id")
) -> dict:
    """
    Resolve the current user strictly from secure session cookies.
    Query parameter overrides are disabled in production for security.
    """
    from core.config import settings
    identity = None

    # 1. Resolve Identity (Session Cookie is Truth)
    from core.session_auth import SESSION_COOKIE_NAME, validate_session
    session_id = request.cookies.get(SESSION_COOKIE_NAME)
    
    if session_id:
        session_data = await validate_session(session_id)
        if session_data:
            from bson import ObjectId
            user_id = session_data.get("user_id")
            identity = {"_id": ObjectId(user_id) if ObjectId.is_valid(user_id) else user_id}

    # 2. Fallback to Query Params (Only in Non-Production)
    if not identity and not settings.IS_PRODUCTION:
        if user_email:
            identity = {"email": user_email.strip().lower()}
        elif explicit_user_id:
            from bson import ObjectId
            identity = {"_id": ObjectId(explicit_user_id) if ObjectId.is_valid(explicit_user_id) else explicit_user_id}
        
    if not identity:
        raise HTTPException(status_code=401, detail="Authentication required")

    db = await get_async_db()
    if db is None:
        raise HTTPException(status_code=500, detail="Database unavailable")

    try:
        user = await db.users.find_one(identity)
    except Exception:
        raise HTTPException(status_code=401, detail="User not found")

    if not user:
        raise HTTPException(status_code=401, detail="User not found")

    if user.get("status") != "active":
        raise ForbiddenException("User account is inactive")

    user_role = (user.get("role") or "").strip().lower()
    if not is_valid_role(user_role):
        logger.critical(
            "System Truth Break: Invalid role in database",
            user_id=str(user.get("_id")),
            role=user_role
        )
        raise ForbiddenException("Invalid user role")

    try:
        from bson import ObjectId
        user_id_value = user.get("_id")
        if isinstance(user_id_value, str) and ObjectId.is_valid(user_id_value):
            user_id_value = ObjectId(user_id_value)

        await db.users.update_one(
            {"_id": user_id_value},
            {"$set": {"last_login": datetime.now(timezone.utc)}},
        )
    except Exception as e:
        logger.error("Failed to update last_login", error=str(e))

    request.state.user = user
    return user


def require_role(required_role: Role):
    """Dependency factory: require a specific role (admin always allowed)."""
    async def _role_checker(user: dict = Depends(get_current_user)) -> dict:
        user_role = (user.get("role") or "").strip().lower()

        if user_role == Role.ADMIN.value:
            return user

        if user_role != required_role.value:
            logger.warning(
                "Access denied: Role mismatch",
                user_id=str(user.get("_id")),
                user_role=user_role,
                required_role=required_role.value
            )
            raise ForbiddenException(f"Access denied. Required role: '{required_role.value}'")
        return user

    return _role_checker


def require_any_role(*roles: Role):
    """Dependency factory: require one of several roles (admin always allowed)."""
    async def _role_checker(user: dict = Depends(get_current_user)) -> dict:
        user_role = (user.get("role") or "").strip().lower()

        if user_role == Role.ADMIN.value:
            return user

        allowed = [r.value for r in roles]
        if user_role not in allowed:
            logger.warning(
                "Access denied: Role mismatch",
                user_id=str(user.get("_id")),
                user_role=user_role,
                allowed_roles=allowed
            )
            raise ForbiddenException(f"Access denied. Allowed roles: {allowed}")
        return user

    return _role_checker


def require_authenticated():
    """Dependency: require only that the user is authenticated (any role)."""
    async def _checker(user: dict = Depends(get_current_user)) -> dict:
        return user
    return _checker


def require_permission(permission: str):
    """Dependency factory: require a specific permission."""
    from core.roles import has_permission

    async def _permission_checker(user: dict = Depends(get_current_user)) -> dict:
        user_role = (user.get("role") or "").strip().lower()
        if not has_permission(user_role, permission):
            logger.warning(
                "Permission denied",
                user_id=str(user.get("_id")),
                role=user_role,
                required_permission=permission
            )
            raise ForbiddenException(f"Access denied. Missing permission: '{permission}'")
        return user
    return _permission_checker


def require_admin():
    return require_role(Role.ADMIN)


def require_doctor_or_admin():
    return require_any_role(Role.DOCTOR, Role.ADMIN)


def require_staff_or_admin():
    return require_any_role(Role.STAFF, Role.ADMIN)
