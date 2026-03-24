"""
Standard API Response Format for EntityEase
All API endpoints MUST return responses in this format.

Response Format:
{
    "success": true,
    "data": {...},
    "message": "Optional message"
}

Error Format:
{
    "success": false,
    "error": "Error message",
    "code": "ERROR_CODE"
}
"""

from typing import Any, Optional, Generic, TypeVar
from pydantic import BaseModel
from datetime import datetime

T = TypeVar('T')


class SuccessResponse(BaseModel, Generic[T]):
    """Standard success response with generic data type."""
    success: bool = True
    data: T | None = None
    message: Optional[str] = None
    timestamp: datetime = datetime.now()


class ErrorResponse(BaseModel):
    """Standard error response."""
    success: bool = False
    error: str
    code: Optional[str] = None
    details: Optional[Any] = None
    timestamp: datetime = datetime.now()


class PaginatedResponse(BaseModel):
    """Paginated response wrapper."""
    success: bool = True
    data: list = []
    pagination: dict = {}
    message: Optional[str] = None


def success_response(data: Any = None, message: Optional[str] = None) -> dict:
    """
    Create a standardized success response.
    
    Args:
        data: Response data
        message: Optional success message
        
    Returns:
        Standardized response dictionary
    """
    response = {
        "success": True,
        "data": data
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
