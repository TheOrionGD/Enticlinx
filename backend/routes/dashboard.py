from fastapi import APIRouter, Depends
from core.response import SuccessResponse
from middleware.auth_middleware import get_current_user
from services.dashboard_service import get_role_dashboard_stats

router = APIRouter(tags=["Dashboard"])

@router.get("/stats", response_model=SuccessResponse[dict])
async def dashboard_stats(
    role: str, 
    user_id: str = None,
    current_user: dict = Depends(get_current_user)
):
    if user_id is None:
        user_id = current_user["id"]
    stats = await get_role_dashboard_stats(role, user_id)
    return SuccessResponse(data=stats, message=f"{role.title()} dashboard stats retrieved")
