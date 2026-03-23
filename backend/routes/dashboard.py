from fastapi import APIRouter, Depends, HTTPException, Request
from database.mongodb import get_db

router = APIRouter(tags=["Dashboard"])

from services.dashboard_service import (
    get_admin_dashboard,
    get_clinician_dashboard,
    get_auditor_dashboard,
)

@router.get("/dashboard")
async def get_dashboard(request: Request, db=Depends(get_db)):
    if not hasattr(request.state, "user") or not request.state.user:
        raise HTTPException(status_code=401, detail="Unauthorized")

    user_data = request.state.user
    role = user_data.get("role", "").upper()
    user_id = str(user_data.get("_id", ""))

    if role == "ADMIN":
        data = await get_admin_dashboard(db)
    elif role == "CLINICIAN":
        if not user_id:
            raise HTTPException(status_code=400, detail="User ID missing from token mapping")
        data = await get_clinician_dashboard(db, user_id)
    elif role == "AUDITOR":
        data = await get_auditor_dashboard(db)
    else:
        raise HTTPException(status_code=403, detail="Forbidden")

    return {
        "role": role,
        "data": data
    }
