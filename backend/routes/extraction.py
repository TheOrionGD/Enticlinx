from fastapi import APIRouter, Depends, HTTPException
from core.response import SuccessResponse
from middleware.auth_middleware import require_role
from core.roles import Role
from models.extraction import ExtractionRequest
from services.extraction_service import process_extraction, get_extraction_by_id, trigger_extraction_async
from services.note_service import get_note_by_id
from services.rate_limiter_service import check_rate_limit

router = APIRouter(tags=["Extraction"])

@router.post("", response_model=SuccessResponse[dict])
async def extract(request: ExtractionRequest, user: dict = Depends(require_role(Role.CLINICIAN))):
    # Check rate limit
    user_email = user.get("email", "unknown")
    allowed, current_count, reset_timestamp = await check_rate_limit(
        user_email, "extraction", max_requests=10, time_window_seconds=60
    )
    
    if not allowed:
        raise HTTPException(
            status_code=429, 
            detail=f"Rate limit exceeded. {current_count}/10 requests per minute. Try again after {reset_timestamp}."
        )
    
    note = await get_note_by_id(request.note_id)
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
        
    result = await trigger_extraction_async(request.note_id, note["content"], user_email)
    return result

@router.get("/{id}", response_model=SuccessResponse[dict])
async def get_extraction(id: str, user: dict = Depends(require_role(Role.CLINICIAN))):
    extraction = await get_extraction_by_id(id)
    if not extraction:
        raise HTTPException(status_code=404, detail="Extraction not found")
    return SuccessResponse(data=extraction, message="Extraction retrieved")
