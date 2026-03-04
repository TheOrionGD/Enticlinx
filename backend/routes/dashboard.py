from fastapi import APIRouter, Depends
from core.response import SuccessResponse
from middleware.auth_middleware import get_current_user
from services.dashboard_service import get_dashboard_stats

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])

@router.get("/stats", response_model=SuccessResponse[dict])
async def dashboard_stats(user: dict = Depends(get_current_user)):
    stats = await get_dashboard_stats()
    return SuccessResponse(data=stats, message="Dashboard stats retrieved")
