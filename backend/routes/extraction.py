"""
Extraction Routes for Enticlinx
Clinical entity extraction endpoints with standardized response format.
"""

from fastapi import APIRouter, Body, Depends, HTTPException
from middleware.auth_middleware import require_permission, require_authenticated
from core.roles import Role
from core.response import success_response, error_response
from models.extraction import ExtractionRequest
from models.workflow import WorkflowStatus
import services.extraction_service as extraction_service
from services.note_service import get_note_by_id
from services.rate_limiter_service import check_rate_limit
import structlog

logger = structlog.get_logger()

router = APIRouter(tags=["Extraction"])


@router.post("/ai/analyze-note")
async def analyze_note_endpoint(
    payload: dict = Body(...),
    user: dict = Depends(require_authenticated())
):
    """
    Auto-trigger clinical analysis for a note.
    Payload: { note_id: "...", text: "...", context: "clinical_note" }
    """
    note_id = payload.get("note_id")
    note_text = payload.get("text")
    
    if not note_id and not note_text:
        raise HTTPException(status_code=400, detail="Either note_id or text must be provided")
    
    if note_id and not note_text:
        note = await get_note_by_id(note_id)
        if not note:
            raise HTTPException(status_code=404, detail="Note not found")
        note_text = note.get("content")

    # Map to process_extraction
    result = await extraction_service.process_extraction(
        note_id=note_id,
        note_text=note_text or "",
        user_id=user.get("email", "system")
    )
    
    if not result.get("success"):
        raise HTTPException(status_code=500, detail=result.get("error", "Analysis failed"))
        
    return success_response(data=result.get("data"), message="Analysis complete")


@router.post("")
@router.post("/")
async def extract(
    request: ExtractionRequest,
    sync: bool = False,
    user: dict = Depends(require_permission("notes.submit"))
):
    """
    Trigger clinical entity extraction for a note.
    """
    # ROUTE VALIDATION: Reject invalid path parameters
    if request.note_id is not None:
        # Check for undefined/null/invalid IDs
        if request.note_id == "undefined" or request.note_id == "null" or not request.note_id.strip():
            logger.warning("Invalid note_id parameter", note_id=request.note_id)
            raise HTTPException(
                status_code=400,
                detail="Invalid note_id parameter: cannot be undefined, null, or empty"
            )
        
        # Validate ObjectId format if it's supposed to be MongoDB ObjectId
        try:
            from bson import ObjectId
            ObjectId(request.note_id)
        except Exception:
            logger.warning("Invalid ObjectId format", note_id=request.note_id)
            raise HTTPException(
                status_code=400,
                detail="Invalid note_id format: must be valid ObjectId"
            )

    logger.info("Extraction endpoint reached", note_id=request.note_id, user=user.get("email"))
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

    if request.note_id:
        # If note_id is provided, it MUST exist in the DB.
        note = await get_note_by_id(request.note_id)
        if not note:
            logger.warning("Extraction failed: Note not found", note_id=request.note_id)
            raise HTTPException(
                status_code=404,
                detail="Note not found"
            )
        # Use DB content.
        note_content = note.get("content")
    else:
        # Only use provided text if no note_id was specified.
        note_content = request.note_text

    if not note_content:
        raise HTTPException(
            status_code=400,
            detail="Either note_id or note_text must be provided"
        )

    try:
        if sync:
            logger.info("Triggering synchronous extraction", note_id=request.note_id)
            result = await extraction_service.process_extraction(
                request.note_id,
                note_content,
                user_id=user_email
            )
            
            if not result.get("success"):
                return error_response(error=result.get("error", "Sync extraction failed"))
            
            return success_response(
                data=result.get("data"),
                message="Extraction successful (sync)"
            )

        logger.info("Triggering extraction service", note_id=request.note_id)
        result = await extraction_service.trigger_extraction_async(
            request.note_id,
            note_content,
            user_email
        )
        
        if isinstance(result, dict) and not result.get("success", True):
            return error_response(
                error=result.get("error", result.get("message", "Extraction failed"))
            )
        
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
    except Exception as e:
        raise HTTPException(
            status_code=422,
            detail=f"Extraction failed: {str(e)}"
        )


@router.get("/{extraction_id}")
async def get_extraction(
    extraction_id: str,
    user: dict = Depends(require_permission("results.view"))
):
    """
    Get extraction result by ID.
    
    Required permission: 'results.view' (DOCTOR, NURSE, AUDITOR, ADMIN)
    """
    extraction = await extraction_service.get_extraction_by_id(extraction_id)
    if not extraction:
        raise HTTPException(status_code=404, detail="Extraction not found")
    
    return success_response(data=extraction, message="Extraction retrieved")


@router.get("/job/{job_id}")
async def get_extraction_by_job(
    job_id: str,
    user: dict = Depends(require_permission("results.view"))
):
    """Get extraction result by job ID."""
    extraction = await extraction_service.get_extraction_by_job_id(job_id)
    if not extraction:
        raise HTTPException(status_code=404, detail="Extraction not found for this job")
    
    return success_response(data=extraction, message="Extraction retrieved")


@router.post("/{extraction_id}/review")
async def review_extraction_entity(
    extraction_id: str,
    review_data: dict = Body(..., example={"action": "edit", "entityIndex": 0, "payload": {"icd_code": "E11.9"}}),
    user: dict = Depends(require_permission("entity.review"))
):
    """
    Submit a review decision or clinical correction for an extracted entity.
    
    Actions: 'approve', 'reject', 'edit'
    Required permission: 'entity.review' (AUDITOR, ADMIN)
    """
    action = review_data.get("action")
    entity_index = review_data.get("entityIndex")
    payload = review_data.get("payload")
    
    if action not in ["approve", "reject", "edit"]:
        raise HTTPException(status_code=400, detail="Action must be 'approve', 'reject', or 'edit'")
        
    if entity_index is None or not isinstance(entity_index, int):
        raise HTTPException(status_code=400, detail="entityIndex is required and must be an integer")
        
    result = await extraction_service.review_entity(extraction_id, entity_index, action, user, payload)
    
    if not result.get("success"):
        error_msg = result.get("error", "Review failed")
        status_code = 403 if "Insufficient" in error_msg else 404
        raise HTTPException(status_code=status_code, detail=error_msg)
        
    return success_response(data=result, message=f"Entity {action} recorded successfully")


@router.post("/{extraction_id}/transition")
async def transition_extraction(
    extraction_id: str,
    transition_data: dict = Body(..., example={"next_status": WorkflowStatus.AI_PROCESSED}),
    user: dict = Depends(require_authenticated())
):
    """
    Transition extraction through the workflow.
    Ownership is enforced within the service layer.
    """
    next_status = transition_data.get("next_status")
    if not next_status:
        raise HTTPException(status_code=400, detail="next_status is required")
        
    result = await extraction_service.transition_workflow(extraction_id, next_status, user)
    
    if not result.get("success"):
        status_code = 403 if "Ownership" in result.get("error", "") else 400
        raise HTTPException(status_code=status_code, detail=result.get("error"))
        
    return success_response(data=result, message="Workflow transitioned successfully")
