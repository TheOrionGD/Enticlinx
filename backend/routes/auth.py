from fastapi import APIRouter, Depends
from core.response import SuccessResponse
from models.user import UserResponse
from middleware.auth_middleware import get_current_user

router = APIRouter(prefix="/api/auth", tags=["Auth"])

@router.get("/me", response_model=SuccessResponse[UserResponse])
async def get_me(current_user: dict = Depends(get_current_user)):
    user_resp = UserResponse(
        id=str(current_user.get("_id", current_user.get("id"))),
        email=current_user["email"],
        role=current_user["role"],
        created_at=current_user["created_at"]
    )
    return SuccessResponse(data=user_resp, message="Current user fetched")
