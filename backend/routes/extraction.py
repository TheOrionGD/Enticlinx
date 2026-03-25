"""
Extraction Routes for EntityEase
Clinical entity extraction endpoints with standardized response format.
"""

from fastapi import APIRouter, Body, Depends, HTTPException
from middleware.auth_middleware import require_role
from core.roles import Role
from core.response import success_response, error_response
from models.extraction import ExtractionRequest
import services.extraction_service as extraction_service
from services.note_service import get_note_by_id
from services.rate_limiter_service import check_rate_limit

router = APIRouter(tags=["Extraction"])


@router.post("")
async def extract(
    request: ExtractionRequest,
    user: dict = Depends(require_role(Role.CLINICIAN))
):
    """
    Trigger clinical entity extraction for a note.
    
    Returns a job_id for tracking extraction progress.
    """
    user_email = user.get("email", "unknown")

    # Rate limit check
    allowed, current_count, reset_timestamp = await check_rate_limit(
        user_email, "extraction", max_requests=10, time_window_seconds=60
    )
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded. {current_count}/10 requests per minute. Try again after {reset_timestamp}."
        )

    # Use note_text directly if provided
    note_content = request.note_text if request.note_text else None
    if not note_content:
        note = await get_note_by_id(request.note_id)
        if not note:
            raise HTTPException(
                status_code=404,
                detail="Note not found"
            )
        note_content = note["content"]

    try:
        result = await extraction_service.trigger_extraction_async(
            request.note_id,
            note_content,
            user_email
        )
        
        # Handle service-level errors returned as dict (e.g., broker failure)
        # Return 200 with success: False to allow graceful degradation
        if isinstance(result, dict) and not result.get("success", True):
            return error_response(
                error=result.get("error", result.get("message", "Extraction failed"))
            )
        
        # Standardize response format
        return success_response(
            data={
                "job_id": result.get("job_id"),
                "note_id": request.note_id,
                "status": "PENDING"
            },
            message="Extraction job started"
        )
        
    except HTTPException:
        raise
    except ValueError as e:
        raise HTTPException(
            status_code=422,
            detail=str(e)
        )
    except Exception as e:
        raise HTTPException(
            status_code=422,
            detail=f"Extraction failed: {str(e)}"
        )


@router.get("/{extraction_id}")
async def get_extraction(
    extraction_id: str,
    user: dict = Depends(require_role(Role.CLINICIAN))
):
    """
    Get extraction result by ID.
    """
    extraction = await extraction_service.get_extraction_by_id(extraction_id)
    if not extraction:
        raise HTTPException(
            status_code=404,
            detail="Extraction not found"
        )
    
    return success_response(
        data=extraction,
        message="Extraction retrieved"
    )


@router.get("/job/{job_id}")
async def get_extraction_by_job(
    job_id: str,
    user: dict = Depends(require_role(Role.CLINICIAN))
):
    """
    Get extraction result by job ID.
    """
    extraction = await extraction_service.get_extraction_by_job_id(job_id)
    if not extraction:
        raise HTTPException(
            status_code=404,
            detail="Extraction not found for this job"
        )
    
    return success_response(
        data=extraction,
        message="Extraction retrieved"
    )
@router.post("/{extraction_id}/review")
async def review_extraction_entity(
    extraction_id: str,
    review_data: dict = Body(..., example={"action": "approve", "entityIndex": 0}),
    user: dict = Depends(require_role([Role.CLINICIAN, Role.AUDITOR]))
):
    """
    Submit a review decision for a specific extracted entity.
    """
    # If clinician, verify ownership
    if user["role"] == Role.CLINICIAN:
        extraction = await extraction_service.get_extraction_by_id(extraction_id)
        if not extraction or extraction.get("user_id") != str(user["_id"]):
             raise HTTPException(status_code=403, detail="Not authorized to review this extraction")

    action = review_data.get("action")
    entity_index = review_data.get("entityIndex")
    
    if action not in ["approve", "reject"]:
        raise HTTPException(status_code=400, detail="Action must be 'approve' or 'reject'")
        
    if entity_index is None or not isinstance(entity_index, int):
        raise HTTPException(status_code=400, detail="entityIndex is required and must be an integer")
        
    user_email = user.get("email", "unknown")
    result = await extraction_service.review_entity(extraction_id, entity_index, action, user_email)
    
    if not result.get("success"):
        raise HTTPException(status_code=404, detail=result.get("error"))
        
    return success_response(data=result, message="Entity review recorded")


# Import Body for review data
from fastapi import Body
