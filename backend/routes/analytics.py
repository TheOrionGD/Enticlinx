from fastapi import APIRouter, Depends, Query, HTTPException
from typing import Dict, Any
from core.response import SuccessResponse
from middleware.auth_middleware import get_current_user
from core.roles import Role
from services.analytics_service import get_analytics_data

router = APIRouter(prefix="/analytics", tags=["Analytics"])

@router.get("/{role}", response_model=SuccessResponse[Dict[str, Any]])
async def get_role_analytics(
    role: str,
    days: int = Query(default=30, ge=7, le=365),
    user_id: str = None,
    current_user: dict = Depends(get_current_user)
):
    """
    Role-specific analytics data for dashboard graphs.
    """
    if current_user["role"] != role and current_user["role"] != Role.ADMIN.value:
        raise HTTPException(status_code=403, detail="Role mismatch or insufficient permissions")
    
    if user_id and current_user["role"] != Role.ADMIN.value:
        raise HTTPException(status_code=403, detail="Admin only for other users")
    
    analytics = await get_analytics_data(role, days, user_id or str(current_user["_id"]))
    return SuccessResponse(
        data=analytics,
        message=f"{role} analytics data retrieved for last {days} days"
    )

