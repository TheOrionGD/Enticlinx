from fastapi import APIRouter, Depends, HTTPException, Body, Query
from typing import List, Optional
from datetime import datetime
from core.response import SuccessResponse
from middleware.auth_middleware import get_current_user
from core.roles import Role
from services.audit_service import (
    get_pending_reviews, 
    review_extraction, 
    get_extraction_reviews,
    get_my_reviews,
    get_audit_logs,
    get_audit_log_stats
)
from models.extraction import ExtractionResponse

router = APIRouter(tags=["Audit"])


@router.get("/logs", response_model=SuccessResponse[dict])
async def get_system_audit_logs(
    limit: int = Query(50, ge=1, le=200, description="Maximum number of logs to return"),
    skip: int = Query(0, ge=0, description="Number of logs to skip for pagination"),
    role: Optional[str] = Query(None, description="Filter by user role (clinician, admin, auditor)"),
    user: Optional[str] = Query(None, description="Filter by username (partial match)"),
    action: Optional[str] = Query(None, description="Filter by action type"),
    resource: Optional[str] = Query(None, description="Filter by resource type"),
    start_date: Optional[datetime] = Query(None, description="Filter logs from this date"),
    end_date: Optional[datetime] = Query(None, description="Filter logs up to this date"),
    search: Optional[str] = Query(None, description="Full-text search in descriptions"),
    user_data: dict = Depends(get_current_user)
):
    """Get system-wide audit logs with advanced filtering and pagination.
    
    This endpoint is restricted to admin users only. It supports:
    - Pagination with limit/offset
    - Filtering by role, user, action type, and resource
    - Date range filtering
    - Full-text search in descriptions
    
    Returns a paginated response with logs and total count for client-side pagination.
    """
    if user_data.get("role") != Role.ADMIN:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    result = await get_audit_logs(
        limit=limit,
        skip=skip,
        role_filter=role,
        user=user,
        action=action,
        resource=resource,
        start_date=start_date,
        end_date=end_date,
        search=search
    )
    
    return SuccessResponse(
        data={
            "logs": result["logs"],
            "total": result["total"],
            "limit": limit,
            "skip": skip,
            "has_more": skip + len(result["logs"]) < result["total"]
        },
        message="Audit logs retrieved successfully"
    )


@router.get("/logs/stats", response_model=SuccessResponse[dict])
async def get_audit_statistics(
    start_date: Optional[datetime] = Query(None, description="Start date for statistics"),
    end_date: Optional[datetime] = Query(None, description="End date for statistics"),
    user_data: dict = Depends(get_current_user)
):
    """Get aggregated audit statistics for admin dashboard.
    
    Returns statistics including:
    - Total log count
    - Activity breakdown by role
    - Activity breakdown by action type
    - Daily activity trend (last 30 days)
    """
    if user_data.get("role") != Role.ADMIN:
        raise HTTPException(status_code=403, detail="Admin access required")
    
    stats = await get_audit_log_stats(start_date=start_date, end_date=end_date)
    
    return SuccessResponse(data=stats, message="Audit statistics retrieved successfully")


@router.get("/my-reviews", response_model=SuccessResponse[List[dict]])
async def get_my_audits(
    user: dict = Depends(get_current_user)
):
    if user.get("role") != Role.AUDITOR:
        raise HTTPException(status_code=403, detail="Auditor access only")
    reviews = await get_my_reviews(user["id"])
    return SuccessResponse(data=reviews, message="My reviews retrieved")


@router.get("/pending", response_model=SuccessResponse[List[ExtractionResponse]])
async def get_pending(
    limit: int = 20,
    skip: int = 0,
    user: dict = Depends(get_current_user)
):
    if user.get("role") != Role.AUDITOR:
        raise HTTPException(status_code=403, detail="Auditor access only")
    reviews = await get_pending_reviews(limit, skip)
    return SuccessResponse(data=reviews, message="Pending reviews retrieved")

@router.post("/review/{extraction_id}", response_model=SuccessResponse[dict])
async def perform_review(
    extraction_id: str,
    action_data: dict = Body(...),  # {"action": "approve|reject|edit", "corrections": {} optional}
    user: dict = Depends(get_current_user)
):
    if user.get("role") != Role.AUDITOR:
        raise HTTPException(status_code=403, detail="Auditor access only")
    
    action = action_data.get("action")
    corrections = action_data.get("corrections")
    
    if action not in ["approve", "reject", "edit"]:
        raise HTTPException(status_code=400, detail="Invalid action")
    
    result = await review_extraction(extraction_id, action, corrections, user["id"])
    return SuccessResponse(data=result, message="Review completed")

@router.get("/{extraction_id}/history", response_model=SuccessResponse[List[dict]])
async def get_review_history(
    extraction_id: str,
    user: dict = Depends(get_current_user)
):
    if user.get("role") != Role.AUDITOR:
        raise HTTPException(status_code=403, detail="Auditor access only")
    history = await get_extraction_reviews(extraction_id)
    return SuccessResponse(data=history, message="Review history retrieved")
