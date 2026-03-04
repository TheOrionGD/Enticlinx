from fastapi import APIRouter, Depends
from typing import List
from core.response import SuccessResponse
from core.roles import Role
from middleware.auth_middleware import require_role
from models.user import UserCreateRequest
from services.user_service import get_all_users, create_user

router = APIRouter(prefix="/api/admin", tags=["Admin"])

@router.get("/users", response_model=SuccessResponse[List[dict]])
async def list_users(user: dict = Depends(require_role(Role.ADMIN))):
    users = await get_all_users()
    return SuccessResponse(data=users, message="Users retrieved")

@router.post("/users", response_model=SuccessResponse[dict])
async def add_user(request: UserCreateRequest, user: dict = Depends(require_role(Role.ADMIN))):
    user_data = await create_user(request.model_dump())
    return SuccessResponse(data=user_data, message="User created")
