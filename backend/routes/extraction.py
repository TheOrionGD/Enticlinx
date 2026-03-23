from fastapi import APIRouter, Depends, HTTPException
from middleware.auth_middleware import require_role
from core.roles import Role
from models.extraction import ExtractionRequest
import services.extraction_service as extraction_service
from services.note_service import get_note_by_id
from services.rate_limiter_service import check_rate_limit

router = APIRouter(tags=["Extraction"])


@router.post("")
async def extract(request: ExtractionRequest, user: dict = Depends(require_role(Role.CLINICIAN))):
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

    # Use note_text directly if provided (avoids ObjectId validation on synthetic IDs)
    note_content = request.note_text if request.note_text else None
    if not note_content:
        note = await get_note_by_id(request.note_id)
        if not note:
            raise HTTPException(status_code=404, detail="Note not found")
        note_content = note["content"]

    result = await extraction_service.trigger_extraction_async(request.note_id, note_content, user_email)
    return result


@router.get("/{id}")
async def get_extraction(id: str, user: dict = Depends(require_role(Role.CLINICIAN))):
    extraction = await extraction_service.get_extraction_by_id(id)
    if not extraction:
        raise HTTPException(status_code=404, detail="Extraction not found")
    from core.response import SuccessResponse
    return SuccessResponse(data=extraction, message="Extraction retrieved")
