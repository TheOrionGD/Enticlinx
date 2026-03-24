from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from typing import Optional
from core.response import SuccessResponse
from core.roles import Role
from middleware.auth_middleware import get_current_user, require_role
from services.extraction_service import process_extraction
from services.rate_limiter_service import check_rate_limit
from services.icd_service import icd_service
import uuid
import logging

logger = logging.getLogger(__name__)

router = APIRouter(tags=["ICD"])


class ICDGenerateRequest(BaseModel):
    note_text: str
    note_id: Optional[str] = None  # If omitted, a temporary ID is generated


class ICDSearchRequest(BaseModel):
    query: str
    limit: int = 50
    offset: int = 0
    chapter: Optional[str] = None
    category: Optional[str] = None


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


@router.get("/search", response_model=SuccessResponse[dict])
async def search_icd_codes(
    q: str = Query(..., min_length=2, description="Search query (code or description)"),
    limit: int = Query(50, ge=1, le=200, description="Maximum number of results"),
    offset: int = Query(0, ge=0, description="Offset for pagination"),
    chapter: Optional[str] = Query(None, description="Filter by chapter"),
    category: Optional[str] = Query(None, description="Filter by category prefix"),
    fuzzy: bool = Query(False, description="Enable fuzzy search for typo tolerance"),
    user: dict = Depends(get_current_user),
):
    """
    Search ICD codes by code or description.
    
    - **q**: Search query (minimum 2 characters)
    - **limit**: Maximum results to return (1-200, default 50)
    - **offset**: Offset for pagination (default 0)
    - **chapter**: Optional filter by chapter
    - **category**: Optional filter by category prefix (e.g., "1A0" for codes starting with 1A0)
    - **fuzzy**: Enable fuzzy search for better typo tolerance
    
    Returns results sorted by relevance, with total count for pagination.
    """
    try:
        # Ensure ICD data is loaded
        icd_service.load_codes()
        
        # Perform search
        if fuzzy:
            search_result = icd_service.fuzzy_search(
                query=q,
                limit=limit,
                offset=offset
            )
        else:
            search_result = icd_service.search(
                query=q,
                limit=limit,
                offset=offset,
                chapter=chapter,
                category=category
            )
        
        logger.info(
            f"ICD search: query='{q}', fuzzy={fuzzy}, "
            f"results={search_result['total']}, limit={limit}, offset={offset}"
        )
        
        return SuccessResponse(
            data=search_result,
            message=f"Found {search_result['total']} matching ICD codes"
        )
        
    except Exception as e:
        logger.error(f"ICD search error: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Search failed: {str(e)}"
        )


@router.get("/codes/{code}", response_model=SuccessResponse[dict])
async def get_icd_code(
    code: str,
    user: dict = Depends(get_current_user),
):
    """
    Get a specific ICD code by its code identifier.
    
    - **code**: The ICD code (e.g., "1A00", "1A03.0")
    """
    try:
        icd_service.load_codes()
        
        # Search for exact match
        result = icd_service.search(
            query=code,
            limit=1,
            offset=0
        )
        
        # Find exact code match
        exact_match = None
        code_upper = code.upper().strip()
        for icd_code in result.get("results", []):
            if icd_code["code"].upper() == code_upper:
                exact_match = icd_code
                break
        
        if not exact_match:
            raise HTTPException(
                status_code=404,
                detail=f"ICD code '{code}' not found"
            )
        
        return SuccessResponse(
            data=exact_match,
            message="ICD code retrieved successfully"
        )
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Get ICD code error: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve ICD code: {str(e)}"
        )


@router.get("/stats", response_model=SuccessResponse[dict])
async def get_icd_stats(
    user: dict = Depends(get_current_user),
):
    """
    Get statistics about the ICD code database.
    """
    try:
        icd_service.load_codes()
        
        # Count codes by first character (chapter indicator)
        chapter_counts: dict[str, int] = {}
        for code in icd_service._codes:
            first_char = code.code[0] if code.code else "?"
            chapter_counts[first_char] = chapter_counts.get(first_char, 0) + 1
        
        return SuccessResponse(
            data={
                "total_codes": len(icd_service._codes),
                "chapter_distribution": chapter_counts,
            },
            message="ICD statistics retrieved successfully"
        )
        
    except Exception as e:
        logger.error(f"ICD stats error: {e}")
        raise HTTPException(
            status_code=500,
            detail=f"Failed to retrieve ICD statistics: {str(e)}"
        )
