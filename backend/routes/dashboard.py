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

# === NEW ENDPOINTS FOR STATIC DATA MIGRATION ===
from services.static_data_service import (
    get_constants, get_constant_by_key, get_active_departments,
    search_icd_codes, get_icd_code_by_code
)

@router.get("/constants")
async def api_get_constants(db=Depends(get_db)):
    """Get all system constants (roles, colors, etc.) - replaces frontend static"""
    return await get_constants(db)

@router.get("/constants/{key}")
async def api_get_constant(key: str, db=Depends(get_db)):
    """Get specific constant by key"""
    const = await get_constant_by_key(db, key)
    if not const:
        raise HTTPException(status_code=404, detail="Constant not found")
    return const

@router.get("/departments")
async def api_get_departments(db=Depends(get_db)):
    """Get active departments for dashboards/charts"""
    return await get_active_departments(db)

@router.get("/icd-codes/search")
async def api_search_icd_codes(q: str, limit: int = 50, db=Depends(get_db)):
    """ICD-11 code search - replaces CSV usage"""
    if len(q) < 2:
        raise HTTPException(status_code=400, detail="Query must be 2+ characters")
    return await search_icd_codes(db, q, limit)

@router.get("/icd-codes/{code}")
async def api_get_icd_code(code: str, db=Depends(get_db)):
    """Get specific ICD code"""
    icd = await get_icd_code_by_code(db, code)
    if not icd:
        raise HTTPException(status_code=404, detail="ICD code not found")
    return icd
