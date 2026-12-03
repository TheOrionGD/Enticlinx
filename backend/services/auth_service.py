"""
Authentication Service for Enticlinx
MongoDB-based user authentication with server-side sessions.
"""

import structlog
from datetime import datetime, timezone
from typing import Optional, Dict, Any
from bson import ObjectId

from database.mongodb import get_async_db
from models.user import UserInDB, UserCreateRequest, LoginRequest
from core.roles import Role
from utils.password import hash_password, verify_password, is_password_strong
from services.audit_service import log_audit_event

logger = structlog.get_logger(__name__)


class AuthServiceError(Exception):
    """Authentication service error."""
    pass


class AuthService:
    """MongoDB-based authentication service."""

    @staticmethod
    async def create_user(request: UserCreateRequest, creator: Optional[dict] = None) -> UserInDB:
        """
        Create a new user with hierarchical role enforcement.
        """
        db = await get_async_db()
        if db is None:
            raise AuthServiceError("Database connection unavailable")

        # ── ROLE HIERARCHY ENFORCEMENT
        if creator:
            creator_role = creator.get("role")
            target_role = request.role.value.lower()
            
            from core.roles import can_create_role
            if not can_create_role(creator_role, target_role):
                logger.warning("Hierarchy violation", creator_id=str(creator.get("_id")), creator_role=creator_role, target_role=target_role)
                raise AuthServiceError(f"Unauthorized hierarchy: {creator_role} cannot create {target_role}")
        else:
            logger.warning("User creation without creator context")
            if request.role != Role.ADMIN:
                 raise AuthServiceError("Initial user must be an admin")

        is_strong, error_msg = is_password_strong(request.password)
        if not is_strong:
            raise AuthServiceError(f"Password validation failed: {error_msg}")

        existing_email = await db.users.find_one({"email": request.email.lower()})
        if existing_email:
            raise AuthServiceError("User with this email already exists")
            
        existing_username = await db.users.find_one({"username": request.username})
        if existing_username:
            raise AuthServiceError("Username is already taken")

        try:
            password_hash = hash_password(request.password)
        except Exception as e:
            logger.error("Password hashing failed", error=str(e))
            raise AuthServiceError("Failed to process password")

        now = datetime.now(timezone.utc)
        user_data = {
            "username": request.username,
            "email": request.email.lower(),
            "password_hash": password_hash,
            "role": request.role.value.lower(),
            "created_by": str(creator.get("_id")) if creator else "system",
            "status": "active",
            "created_at": now,
            "updated_at": now
        }

        result = await db.users.insert_one(user_data)
        user_data["_id"] = result.inserted_id

        user = UserInDB(**user_data)

        await log_audit_event("USER_CREATED", request.email.lower(), {
            "user_id": str(result.inserted_id),
            "role": request.role.value.lower(),
            "created_by": str(creator.get("_id")) if creator else "system"
        })

        return user

    @staticmethod
    async def authenticate_user(request: LoginRequest) -> tuple[UserInDB, str]:
        """
        Authenticate user and create a session.
        """
        db = await get_async_db()
        if db is None:
            raise AuthServiceError("Database connection unavailable")

        # Find user by email or username
        query = {
            "$or": [
                {"email": request.username_or_email.lower()},
                {"username": request.username_or_email}
            ]
        }
        user_data = await db.users.find_one(query)
        
        # Strict 401 for user not found
        if user_data is None:
            await log_audit_event("LOGIN_FAILED", request.username_or_email, {"reason": "user_not_found"})
            raise AuthServiceError("Unauthorized login")

        user = UserInDB(**user_data)

        # Check status
        if user.status != "active":
            await log_audit_event("LOGIN_FAILED", user.email, {"reason": "account_inactive"})
            raise AuthServiceError("Unauthorized login")

        # Verify password - Strict 401 for invalid password
        if not verify_password(request.password, user.password_hash):
            await log_audit_event("LOGIN_FAILED", user.email, {"reason": "invalid_password"})
            raise AuthServiceError("Unauthorized login")

        now = datetime.now(timezone.utc)
        await db.users.update_one(
            {"_id": user.id},
            {"$set": {"last_login": now, "updated_at": now}}
        )

        await log_audit_event("LOGIN_SUCCESS", user.email, {
            "user_id": str(user.id), 
            "role": user.role.value.lower()
        })

        from core.session_auth import create_session
        session_id = await create_session(str(user.id), user.role.value.lower())

        return user, session_id

    @staticmethod
    async def get_user_by_id(user_id: str) -> Optional[UserInDB]:
        db = await get_async_db()
        if db is None: return None
        try:
            user_data = await db.users.find_one({"_id": ObjectId(user_id)})
            return UserInDB(**user_data) if user_data else None
        except Exception:
            return None

    @staticmethod
    async def invalidate_user_sessions(user_id: str) -> bool:
        db = await get_async_db()
        if db is None: return False
        try:
            result = await db.sessions.delete_many({"user_id": user_id})
            await log_audit_event("SESSIONS_INVALIDATED", "", {"user_id": user_id, "deleted_count": result.deleted_count})
            return True
        except Exception as e:
            logger.error("Session invalidation failed", error=str(e))
            return False

    @staticmethod
    async def update_user_password(user_id: str, new_password: str) -> bool:
        is_strong, error_msg = is_password_strong(new_password)
        if not is_strong:
            raise AuthServiceError(f"Password validation failed: {error_msg}")

        db = await get_async_db()
        if db is None: return False

        try:
            password_hash = hash_password(new_password)
            now = datetime.now(timezone.utc)
            await db.users.update_one(
                {"_id": ObjectId(user_id)},
                {"$set": {"password_hash": password_hash, "updated_at": now}}
            )
            await AuthService.invalidate_user_sessions(user_id)
            await log_audit_event("PASSWORD_CHANGED", "", {"user_id": user_id})
            return True
        except Exception as e:
            logger.error("Password update failed", error=str(e))
            return False
