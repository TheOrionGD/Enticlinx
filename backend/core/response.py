"""
Standard API Response Format for Enticlinx
All API endpoints MUST return responses in this format.

Response Format:
{
    "success": boolean,
    "state": "HEALTHY | DEGRADED | FAILED",
    "error_code": "STRING_OR_NULL",
    "data": {}
}
"""

from typing import Any, Optional, Generic, TypeVar
from pydantic import BaseModel, Field  # type: ignore
from datetime import datetime

T = TypeVar('T')


class SuccessResponse(BaseModel, Generic[T]):
    """Standard success response with truth-consistency metadata."""
    success: bool = True
    state: str = "HEALTHY"  # HEALTHY, DEGRADED, FAILED
    error_code: Optional[str] = None
    data: T | None = None
    message: Optional[str] = None
    timestamp: datetime = Field(default_factory=lambda: datetime.now())


class ErrorResponse(BaseModel):
    """Standard error response."""
    success: bool = False
    state: str = "FAILED"
    error_code: str
    data: Optional[Any] = None
    message: Optional[str] = None
    timestamp: datetime = datetime.now()


class PaginatedResponse(BaseModel):
    """Paginated response wrapper."""
    success: bool = True
    state: str = "HEALTHY"
    error_code: Optional[str] = None
    data: list = []
    total: int = 0
    page: int = 1
    page_size: int = 10
    message: Optional[str] = None
    timestamp: datetime = Field(default_factory=lambda: datetime.now())
    pagination: dict = {}
    message: Optional[str] = None


def success_response(
    data: Any = None, 
    message: Optional[str] = None,
    state: str = "HEALTHY",
    error_code: Optional[str] = None,
    system_mode: str = "normal",
    source_of_truth: str = "primary",
    warnings: list[str] | None = None
) -> dict:
    """
    Create a standardized success response with observability metadata.
    """
    response = {
        "success": True,
        "state": state,
        "error_code": error_code,
        "data": data,
        "system_mode": system_mode,
        "source_of_truth": source_of_truth,
        "warnings": warnings or []
    }
    if message:
        response["message"] = message
    return response


def error_response(error: str, code: Optional[str] = None, details: Any = None) -> dict:
    """
    Create a standardized error response.
    
    Args:
        error: Error message
        code: Optional error code
        details: Optional error details
        
    Returns:
        Standardized error dictionary
    """
    response = {
        "success": False,
        "error": error
    }
    if code:
        response["code"] = code
    if details:
        response["details"] = details
    return response


def paginated_response(
    items: list,
    total: int,
    page: int,
    per_page: int,
    message: Optional[str] = None
) -> dict:
    """
    Create a standardized paginated response.
    
    Args:
        items: List of items for current page
        total: Total number of items
        page: Current page number
        per_page: Items per page
        message: Optional message
        
    Returns:
        Standardized paginated response
    """
    return {
        "success": True,
        "data": items,
        "pagination": {
            "total": total,
            "page": page,
            "per_page": per_page,
            "total_pages": (total + per_page - 1) // per_page,
            "has_next": page * per_page < total,
            "has_prev": page > 1
        },
        "message": message
    }
