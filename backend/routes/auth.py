"""
Authentication Routes for Enticlinx
MongoDB-based authentication endpoints.
"""

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from datetime import datetime, timezone
import structlog
from core.response import SuccessResponse
from core.roles import Role, validate_role
from database.mongodb import get_async_db
from models.user import UserResponse, UserCreateRequest, LoginRequest, UserUpdateRequest
from middleware.auth_middleware import get_current_user
from services.auth_service import AuthService, AuthServiceError
from services.audit_service import log_audit_event

logger = structlog.get_logger(__name__)

router = APIRouter(tags=["Auth"])


def _build_user_payload(user_resp: UserResponse) -> dict:
    return {
        "user": user_resp,
        "id": user_resp.id,
        "username": user_resp.username,
        "email": user_resp.email,
        "role": user_resp.role.name,
        "role_value": user_resp.role.value,
        "created_at": user_resp.created_at,
        "status": user_resp.status,
        "created_by": user_resp.created_by,
    }

@router.post("/login", response_model=SuccessResponse[dict])
async def login(request: LoginRequest, response: Response):
    """
    Authenticate user and return profile information.
    Creates a secure HTTP-only session cookie.
    """
    try:
        from core.session_auth import set_session_cookie
        user, session_id = await AuthService.authenticate_user(request)
        set_session_cookie(response, session_id)

        user_resp = UserResponse(
            id=str(user.id),
            username=user.username,
            email=user.email,
            role=user.role,
            created_at=user.created_at,
            status=user.status,
            created_by=user.created_by
        )
        return SuccessResponse(
            data=_build_user_payload(user_resp),
            message="Login successful"
        )
    except AuthServiceError as e:
        raise HTTPException(status_code=401, detail=str(e))
    except Exception as e:
        logger.error("Login failed", error=str(e))
        raise HTTPException(status_code=500, detail="Authentication service unavailable")


@router.post("/register", response_model=SuccessResponse[dict])
async def register(request: UserCreateRequest, current_user: dict = Depends(get_current_user)):
    """
    Create a new user account with hierarchy enforcement.
    """
    try:
        user = await AuthService.create_user(request, creator=current_user)

        user_resp = UserResponse(
            id=str(user.id),
            username=user.username,
            email=user.email,
            role=user.role,
            created_at=user.created_at,
            status=user.status,
            created_by=user.created_by
        )
        return SuccessResponse(
            data=_build_user_payload(user_resp),
            message="User created successfully"
        )
    except AuthServiceError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error("User creation failed", error=str(e))
        raise HTTPException(status_code=500, detail="User creation failed")


@router.get("/me", response_model=SuccessResponse[dict])
async def get_me(current_user: dict = Depends(get_current_user)):
    """
    Get current user profile.
    """
    if not current_user:
        raise HTTPException(status_code=404, detail="User not found")

    user_role = validate_role(current_user.get("role"))

    user_resp = UserResponse(
        id=str(current_user.get("_id")),
        username=current_user.get("username", ""),
        email=current_user.get("email", ""),
        role=user_role,
        created_at=current_user.get("created_at", datetime.now(timezone.utc)),
        status=current_user.get("status", "active"),
        created_by=current_user.get("created_by")
    )

    return SuccessResponse(data=_build_user_payload(user_resp), message="Current user fetched successfully")


@router.put("/me", response_model=SuccessResponse[dict])
async def update_me(request: UserUpdateRequest, current_user: dict = Depends(get_current_user)):
    """
    Update current user profile.
    """
    db = await get_async_db()
    if db is None:
        raise HTTPException(status_code=500, detail="Database connection unavailable")

    user_id = str(current_user.get("_id"))
    update_data = {}

    if request.password:
        from utils.password import hash_password, is_password_strong
        is_strong, error_msg = is_password_strong(request.password)
        if not is_strong:
            raise HTTPException(status_code=400, detail=error_msg)

        update_data["password_hash"] = hash_password(request.password)
        await AuthService.invalidate_user_sessions(user_id)

    if request.role is not None:
        if current_user.get("role") != Role.ADMIN.value:
            raise HTTPException(status_code=403, detail="Only admins can change roles")
        update_data["role"] = request.role.value.lower()

    if request.status is not None:
        if current_user.get("role") != Role.ADMIN.value:
            raise HTTPException(status_code=403, detail="Only admins can change user status")
        update_data["status"] = request.status
        if request.status != "active":
             await AuthService.invalidate_user_sessions(user_id)

    if not update_data:
        raise HTTPException(status_code=400, detail="No valid updates provided")

    update_data["updated_at"] = datetime.now(timezone.utc)

    try:
        from bson import ObjectId
        result = await db.users.update_one(
            {"_id": ObjectId(user_id)},
            {"$set": update_data}
        )

        if result.modified_count == 0:
            raise HTTPException(status_code=404, detail="User not found")

        updated_user = await db.users.find_one({"_id": ObjectId(user_id)})
        if not updated_user:
            raise HTTPException(status_code=500, detail="Failed to retrieve updated user")

        user_resp = UserResponse(
            id=str(updated_user["_id"]),
            username=updated_user["username"],
            email=updated_user["email"],
            role=validate_role(updated_user["role"]),
            created_at=updated_user["created_at"],
            status=updated_user.get("status", "active"),
            created_by=updated_user.get("created_by")
        )

        await log_audit_event("USER_UPDATED", updated_user["email"], {"user_id": user_id, "updates": list(update_data.keys())})
        return SuccessResponse(data=_build_user_payload(user_resp), message="User updated successfully")

    except Exception as e:
        logger.error("User update failed", error=str(e))
        raise HTTPException(status_code=500, detail="User update failed")


@router.post("/logout", response_model=SuccessResponse[dict])
async def logout(
    response: Response,
    request: Request,
    current_user: dict = Depends(get_current_user)
):
    """
    Logout user by invalidating session in Redis and clearing the cookie.
    """
    from core.session_auth import delete_session, clear_session_cookie, SESSION_COOKIE_NAME
    
    session_id = request.cookies.get(SESSION_COOKIE_NAME)
    if session_id:
        await delete_session(session_id)
    
    clear_session_cookie(response)
    
    await log_audit_event("LOGOUT", current_user.get("email", ""), {"user_id": str(current_user.get("_id"))})
    return SuccessResponse(data={}, message="Logout successful")

