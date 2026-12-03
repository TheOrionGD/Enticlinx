"""
Input Validation Module for Enticlinx
Strict schema validation with no illusions - invalid data is rejected.

Features:
- Pydantic-based validation with custom validators
- Strict mode: no extra fields allowed
- Comprehensive error messages
- Type coercion disabled
"""

from typing import Any, Dict, List, Optional, Union
from pydantic import BaseModel, Field, validator, ValidationError
import re
from datetime import datetime


class ValidationErrorResponse(BaseModel):
    """Standard validation error response."""
    error: str = "Validation failed"
    details: List[Dict[str, Any]] = Field(default_factory=list)
    field: Optional[str] = None


# ─────────────────────────────────────────────────────────────────────────────
# Common Validators
# ─────────────────────────────────────────────────────────────────────────────

def validate_email(email: str) -> str:
    """Validate email format."""
    if not email or not isinstance(email, str):
        raise ValueError("Email must be a non-empty string")

    email_pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    if not re.match(email_pattern, email):
        raise ValueError("Invalid email format")

    if len(email) > 254:  # RFC 5321 limit
        raise ValueError("Email too long")

    return email.lower().strip()


def validate_password(password: str) -> str:
    """Validate password strength."""
    if not password or not isinstance(password, str):
        raise ValueError("Password must be a non-empty string")

    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters")

    if len(password) > 128:
        raise ValueError("Password too long")

    # Check for at least one uppercase, one lowercase, one digit
    if not re.search(r'[A-Z]', password):
        raise ValueError("Password must contain at least one uppercase letter")

    if not re.search(r'[a-z]', password):
        raise ValueError("Password must contain at least one lowercase letter")

    if not re.search(r'\d', password):
        raise ValueError("Password must contain at least one digit")

    return password


def validate_name(name: str, field_name: str = "name") -> str:
    """Validate name fields."""
    if not name or not isinstance(name, str):
        raise ValueError(f"{field_name} must be a non-empty string")

    name = name.strip()
    if len(name) < 1:
        raise ValueError(f"{field_name} cannot be empty")

    if len(name) > 100:
        raise ValueError(f"{field_name} too long (max 100 characters)")

    # Only allow letters, spaces, hyphens, apostrophes
    if not re.match(r"^[a-zA-Z\s\-']+$", name):
        raise ValueError(f"{field_name} contains invalid characters")

    return name


def validate_text_content(text: str, field_name: str = "text", max_length: int = 10000) -> str:
    """Validate text content fields."""
    if not isinstance(text, str):
        raise ValueError(f"{field_name} must be a string")

    if len(text) > max_length:
        raise ValueError(f"{field_name} too long (max {max_length} characters)")

    return text.strip()


# ─────────────────────────────────────────────────────────────────────────────
# Request Schemas
# ─────────────────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    """Login request validation."""
    email: str
    password: str

    class Config:
        extra = "forbid"  # No extra fields allowed

    @validator('email')
    def validate_email_field(cls, v):
        return validate_email(v)

    @validator('password')
    def validate_password_field(cls, v):
        if not v or not isinstance(v, str):
            raise ValueError("Password is required")
        return v


class RegisterRequest(BaseModel):
    """Registration request validation."""
    email: str
    password: str
    first_name: str
    last_name: str
    role: str = "user"

    class Config:
        extra = "forbid"

    @validator('email')
    def validate_email_field(cls, v):
        return validate_email(v)

    @validator('password')
    def validate_password_field(cls, v):
        return validate_password(v)

    @validator('first_name')
    def validate_first_name_field(cls, v):
        return validate_name(v, "first_name")

    @validator('last_name')
    def validate_last_name_field(cls, v):
        return validate_name(v, "last_name")

    @validator('role')
    def validate_role_field(cls, v):
        valid_roles = ["user", "admin"]
        if v not in valid_roles:
            raise ValueError(f"Role must be one of: {', '.join(valid_roles)}")
        return v


class UpdateUserRequest(BaseModel):
    """User update request validation."""
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    email: Optional[str] = None

    class Config:
        extra = "forbid"

    @validator('first_name')
    def validate_first_name_field(cls, v):
        return validate_name(v, "first_name") if v is not None else v

    @validator('last_name')
    def validate_last_name_field(cls, v):
        return validate_name(v, "last_name") if v is not None else v

    @validator('email')
    def validate_email_field(cls, v):
        return validate_email(v) if v is not None else v


class CreateNoteRequest(BaseModel):
    """Note creation request validation."""
    title: str
    content: str
    patient_id: Optional[str] = None

    class Config:
        extra = "forbid"

    @validator('title')
    def validate_title_field(cls, v):
        return validate_text_content(v, "title", 200)

    @validator('content')
    def validate_content_field(cls, v):
        return validate_text_content(v, "content", 50000)

    @validator('patient_id')
    def validate_patient_id_field(cls, v):
        if v is not None:
            if not isinstance(v, str) or len(v.strip()) == 0:
                raise ValueError("patient_id must be a non-empty string")
            if len(v) > 50:
                raise ValueError("patient_id too long")
        return v.strip() if v else v


class UpdateNoteRequest(BaseModel):
    """Note update request validation."""
    title: Optional[str] = None
    content: Optional[str] = None
    patient_id: Optional[str] = None

    class Config:
        extra = "forbid"

    @validator('title')
    def validate_title_field(cls, v):
        return validate_text_content(v, "title", 200) if v is not None else v

    @validator('content')
    def validate_content_field(cls, v):
        return validate_text_content(v, "content", 50000) if v is not None else v

    @validator('patient_id')
    def validate_patient_id_field(cls, v):
        if v is not None:
            if not isinstance(v, str) or len(v.strip()) == 0:
                raise ValueError("patient_id must be a non-empty string")
            if len(v) > 50:
                raise ValueError("patient_id too long")
        return v.strip() if v else v


class ChatMessageRequest(BaseModel):
    """Chat message request validation."""
    message: str
    conversation_id: Optional[str] = None

    class Config:
        extra = "forbid"

    @validator('message')
    def validate_message_field(cls, v):
        return validate_text_content(v, "message", 5000)

    @validator('conversation_id')
    def validate_conversation_id_field(cls, v):
        if v is not None:
            if not isinstance(v, str) or len(v.strip()) == 0:
                raise ValueError("conversation_id must be a non-empty string")
            if len(v) > 50:
                raise ValueError("conversation_id too long")
        return v.strip() if v else v


class JobStatusRequest(BaseModel):
    """Job status check request validation."""
    job_id: str

    class Config:
        extra = "forbid"

    @validator('job_id')
    def validate_job_id_field(cls, v):
        if not v or not isinstance(v, str):
            raise ValueError("job_id is required")
        if len(v) > 50:
            raise ValueError("job_id too long")
        return v.strip()


# ─────────────────────────────────────────────────────────────────────────────
# Validation Functions
# ─────────────────────────────────────────────────────────────────────────────

def validate_request_data(schema_class: type, data: Dict[str, Any]) -> Union[BaseModel, ValidationErrorResponse]:
    """
    Validate request data against a schema.
    Returns validated model or error response.
    """
    try:
        return schema_class(**data)
    except ValidationError as e:
        # Convert Pydantic v2 errors to our format
        details = []
        for error in e.errors():
            details.append({
                "field": ".".join(str(loc) for loc in error["loc"]),
                "message": error["msg"],
                "type": error["type"]
            })

        return ValidationErrorResponse(
            error="Request validation failed",
            details=details
        )


def create_validation_middleware(schema_map: Dict[str, Dict[str, type]]):
    """
    Factory function to create validation middleware for specific routes.

    schema_map format:
    {
        "POST /api/auth/login": {"body": LoginRequest},
        "PUT /api/notes/{note_id}": {"body": UpdateNoteRequest, "path": SomePathSchema}
    }
    """
    # This will be used by the validation middleware
    return schema_map
