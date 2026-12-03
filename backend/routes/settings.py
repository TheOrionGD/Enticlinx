from fastapi import APIRouter, Depends, HTTPException
from core.response import SuccessResponse
from core.roles import Role
from middleware.auth_middleware import require_role
from services.settings_service import get_system_settings, update_system_settings

router = APIRouter(tags=["Settings"])

@router.get("/", response_model=SuccessResponse[dict])
async def get_settings(user: dict = Depends(require_role(Role.ADMIN))):
    """Retrieve system-wide settings. Admin only."""
    settings = await get_system_settings()
    return SuccessResponse(data=settings, message="System settings retrieved")

@router.put("/", response_model=SuccessResponse[dict])
async def update_settings(settings_data: dict, user: dict = Depends(require_role(Role.ADMIN))):
    """Update system-wide settings. Admin only."""
    success = await update_system_settings(settings_data)
    if not success:
        raise HTTPException(status_code=500, detail="Failed to update settings")
    return SuccessResponse(data=settings_data, message="System settings updated successfully")
