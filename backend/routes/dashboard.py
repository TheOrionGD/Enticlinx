"""
Dashboard Routes for Enticlinx
Role-based dashboard endpoints with standardized response format.
"""

from fastapi import APIRouter, Depends, HTTPException, Request
from database.mongodb import get_async_db
from core.response import success_response, error_response
from middleware.auth_middleware import get_current_user

router = APIRouter(tags=["Dashboard"])

@router.get("/stats")
async def get_dashboard(request: Request, db=Depends(get_async_db), current_user: dict = Depends(get_current_user)):
    """
    Get role-based dashboard data.
    
    Returns different data based on user role:
    - ADMIN: System-wide statistics
    - DOCTOR: Personal statistics
    - AUDITOR: Review queue statistics
    - NURSE: Entity validation statistics
    """
    if not hasattr(request.state, "user") or not request.state.user:
        raise HTTPException(status_code=401, detail="Unauthorized")

    user_data = request.state.user
    role = user_data.get("role", "").upper()
    uid = str(user_data.get("_id", ""))

    from services.dashboard_service import (
        get_admin_dashboard,
        get_clinician_dashboard,
        get_auditor_dashboard,
        get_nurse_dashboard,
    )

    if role == "ADMIN":
        data = await get_admin_dashboard(db)
    elif role == "DOCTOR":
        if not uid:
            raise HTTPException(status_code=400, detail="User ID missing from session context")
        data = await get_clinician_dashboard(db, uid)
    elif role == "AUDITOR" or role == "STAFF":
        data = await get_auditor_dashboard(db)
    elif role == "NURSE":
        data = await get_nurse_dashboard(db)
    else:
        raise HTTPException(status_code=403, detail=f"No dashboard defined for role: {role}")

    return success_response(
        data={
            "role": role,
            **data
        },
        message=f"{role} dashboard loaded"
    )


# === Static Data Endpoints ===

from services.static_data_service import (
    get_constants, get_constant_by_key, get_active_departments,
    search_icd_codes, get_icd_code_by_code
)


@router.get("/constants")
async def api_get_constants(db=Depends(get_async_db)):
    """Get all system constants (roles, colors, etc.) - replaces frontend static data."""
    constants = await get_constants(db)
    return success_response(data=constants, message="Constants retrieved")


@router.get("/constants/{key}")
async def api_get_constant(key: str, db=Depends(get_async_db)):
    """Get specific constant by key."""
    const = await get_constant_by_key(db, key)
    if not const:
        return error_response(
            error=f"Constant '{key}' not found",
            code="CONSTANT_NOT_FOUND"
        )
    return success_response(data=const, message="Constant retrieved")


@router.get("/departments")
async def api_get_departments(db=Depends(get_async_db)):
    """Get active departments for dashboards/charts."""
    departments = await get_active_departments(db)
    return success_response(data=departments, message="Departments retrieved")


@router.get("/icd-codes/search")
async def api_search_icd_codes(q: str, limit: int = 50, db=Depends(get_async_db)):
    """ICD-11 code search - replaces CSV usage."""
    if len(q) < 2:
        return error_response(
            error="Query must be at least 2 characters",
            code="INVALID_QUERY"
        )
    results = await search_icd_codes(db, q, limit)
    return success_response(data=results, message=f"Found {len(results)} ICD codes")


@router.get("/icd-codes/{code}")
async def api_get_icd_code(code: str, db=Depends(get_async_db)):
    """Get specific ICD code by code identifier."""
    icd = await get_icd_code_by_code(db, code)
    if not icd:
        return error_response(
            error=f"ICD code '{code}' not found",
            code="ICD_NOT_FOUND"
        )
    return success_response(data=icd, message="ICD code retrieved")
