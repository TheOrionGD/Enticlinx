from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import Optional
from core.response import SuccessResponse
from core.roles import Role
from middleware.auth_middleware import get_current_user, require_role
from services.extraction_service import process_extraction
from services.rate_limiter_service import check_rate_limit
import uuid

router = APIRouter(tags=["ICD"])


class ICDGenerateRequest(BaseModel):
    note_text: str
    note_id: Optional[str] = None  # If omitted, a temporary ID is generated


@router.post("/generate", response_model=SuccessResponse[dict])
async def generate_icd_codes(
    request: ICDGenerateRequest,
    user: dict = Depends(require_role(Role.CLINICIAN)),
):
    """
    Generate ICD codes from clinical note text using the AI pipeline.
    Returns extracted entities with ICD codes and confidence scores.
    """
    user_email = user.get("email", "unknown")

    # Rate limit check
    allowed, current_count, reset_timestamp = await check_rate_limit(
        user_email, "icd_generate", max_requests=15, time_window_seconds=60
    )
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail=f"Rate limit exceeded. {current_count}/15 requests per minute.",
        )

    if not request.note_text or len(request.note_text.strip()) < 10:
        raise HTTPException(
            status_code=400,
            detail="Note text must be at least 10 characters.",
        )

    note_id = request.note_id or f"icd-gen-{uuid.uuid4().hex[:12]}"

    result = await process_extraction(note_id, request.note_text)

    if not result.get("success"):
        raise HTTPException(
            status_code=500,
            detail=result.get("message", "ICD generation failed"),
        )

    data = result.get("data", {})
    icd_codes = []
    for entity in data.get("entities", []):
        icd_codes.append({
            "code": entity.get("icd11_code", ""),
            "text": entity.get("text", ""),
            "type": entity.get("type", ""),
            "confidence": entity.get("confidence", 0.0),
        })

    return SuccessResponse(
        data={
            "icd_codes": icd_codes,
            "average_confidence": data.get("average_confidence", 0.0),
            "entity_count": len(icd_codes),
        },
        message="ICD codes generated successfully",
    )
