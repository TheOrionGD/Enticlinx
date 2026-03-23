from fastapi import APIRouter, Depends, HTTPException, Body
from typing import List
from core.response import SuccessResponse
from middleware.auth_middleware import get_current_user
from core.roles import Role
from services.audit_service import (
    get_pending_reviews, 
    review_extraction, 
    get_extraction_reviews,
    get_my_reviews
)
from models.extraction import ExtractionResponse

router = APIRouter(prefix="/audit", tags=["Audit"])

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

@router.get("/my-reviews", response_model=SuccessResponse[List[dict]])
async def get_my_audits(
    user: dict = Depends(get_current_user)
):
    if user.get("role") != Role.AUDITOR:
        raise HTTPException(status_code=403, detail="Auditor access only")
    reviews = await get_my_reviews(user["id"])
    return SuccessResponse(data=reviews, message="My reviews retrieved")
