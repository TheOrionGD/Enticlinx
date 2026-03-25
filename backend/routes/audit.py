"""
Audit Routes for EntityEase.

All admin-only endpoints use require_admin() / require_role(Role.ADMIN).
All auditor endpoints use require_auditor_or_admin() so admin users also have access.
Role checks are enforced exclusively via FastAPI Depends() — never with inline
if/raise blocks — to guarantee consistent admin-override behaviour.
"""

from datetime import datetime
from typing import List, Optional

import structlog
from fastapi import APIRouter, Body, Depends, HTTPException, Query

from core.response import SuccessResponse
from core.roles import Role
from middleware.auth_middleware import (
    get_current_user,
    require_admin,
    require_auditor_or_admin,
)
from models.extraction import ExtractionResponse
from services.audit_service import (
    get_audit_log_stats,
    get_audit_logs,
    get_extraction_reviews,
    get_my_reviews,
    get_pending_reviews,
    review_extraction,
)

router = APIRouter(tags=["Audit"])
logger = structlog.get_logger(__name__)


# ── Admin-Only Endpoints ──────────────────────────────────────────────────────


@router.get("/logs", response_model=SuccessResponse[dict])
async def get_system_audit_logs(
    limit: int = Query(50, ge=1, le=200, description="Maximum number of logs to return"),
    skip: int = Query(0, ge=0, description="Number of logs to skip for pagination"),
    role: Optional[str] = Query(None, description="Filter by user role"),
    user: Optional[str] = Query(None, description="Filter by username (partial match)"),
    action: Optional[str] = Query(None, description="Filter by action type"),
    resource: Optional[str] = Query(None, description="Filter by resource type"),
    start_date: Optional[datetime] = Query(None, description="Filter logs from this date"),
    end_date: Optional[datetime] = Query(None, description="Filter logs up to this date"),
    search: Optional[str] = Query(None, description="Full-text search in descriptions"),
    # Admin only — admin override is handled inside require_admin()
    _user: dict = Depends(require_admin()),
):
    """
    Get system-wide audit logs with advanced filtering and pagination.

    Restricted to admin users.  Supports:
    - Pagination (limit / skip)
    - Filtering by role, user, action, resource, date range
    - Full-text search in log descriptions
    """
    result = await get_audit_logs(
        limit=limit,
        skip=skip,
        role_filter=role,
        user=user,
        action=action,
        resource=resource,
        start_date=start_date,
        end_date=end_date,
        search=search,
    )

    return SuccessResponse(
        data={
            "logs": result["logs"],
            "total": result["total"],
            "limit": limit,
            "skip": skip,
            "has_more": skip + len(result["logs"]) < result["total"],
        },
        message="Audit logs retrieved successfully",
    )


@router.get("/logs/stats", response_model=SuccessResponse[dict])
async def get_audit_statistics(
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    _user: dict = Depends(require_admin()),
):
    """
    Aggregated audit statistics for the admin dashboard.

    Returns:
    - Total log count
    - Activity breakdown by role and action type
    - Daily trend for the last 30 days
    """
    stats = await get_audit_log_stats(start_date=start_date, end_date=end_date)
    return SuccessResponse(data=stats, message="Audit statistics retrieved successfully")


# ── Auditor (+ Admin) Endpoints ───────────────────────────────────────────────


@router.get("/my-reviews", response_model=SuccessResponse[List[dict]])
async def get_my_audits(
    user: dict = Depends(require_auditor_or_admin()),
):
    """Get the reviews submitted by the current auditor (or admin)."""
    reviews = await get_my_reviews(user["id"])
    return SuccessResponse(data=reviews, message="My reviews retrieved")


@router.get("/pending", response_model=SuccessResponse[List[ExtractionResponse]])
async def get_pending(
    limit: int = 20,
    skip: int = 0,
    user: dict = Depends(require_auditor_or_admin()),
):
    """List extractions pending auditor review."""
    reviews = await get_pending_reviews(limit, skip)
    return SuccessResponse(data=reviews, message="Pending reviews retrieved")


@router.post("/review/{extraction_id}", response_model=SuccessResponse[dict])
async def perform_review(
    extraction_id: str,
    action_data: dict = Body(
        ...,
        example={"action": "approve", "corrections": {}},
    ),
    user: dict = Depends(require_auditor_or_admin()),
):
    """
    Submit a review decision for an extraction.

    ``action`` must be one of: ``approve``, ``reject``, ``edit``.
    Optionally include ``corrections`` for ``edit`` actions.
    """
    action = action_data.get("action")
    corrections = action_data.get("corrections")

    if action not in {"approve", "reject", "edit"}:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid action '{action}'. Must be one of: approve, reject, edit.",
        )

    result = await review_extraction(extraction_id, action, corrections, user["id"])
    return SuccessResponse(data=result, message="Review completed")


@router.get("/{extraction_id}/history", response_model=SuccessResponse[List[dict]])
async def get_review_history(
    extraction_id: str,
    user: dict = Depends(require_auditor_or_admin()),
):
    """Get the full review history for a specific extraction."""
    history = await get_extraction_reviews(extraction_id)
    return SuccessResponse(data=history, message="Review history retrieved")
@router.get("/export")
async def export_system_audit_logs(
    _user: dict = Depends(require_admin()),
):
    """
    Export all system audit logs as a CSV file.
    Admin only.
    """
    from fastapi.responses import Response
    from services.audit_service import generate_audit_export
    
    csv_data = await generate_audit_export()
    
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={
            "Content-Disposition": f"attachment; filename=audit_logs_{datetime.now().strftime('%Y%m%d_%H%M%S')}.csv"
        }
    )
