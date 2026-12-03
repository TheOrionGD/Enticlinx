"""
User Model for Enticlinx
MongoDB-based user management with bcrypt password hashing.
"""

from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict, field_validator
from core.roles import Role, validate_role
from models.schemas import PyObjectId


class UserInDB(BaseModel):
    """
    User model stored in MongoDB.

    Fields:
    - username: Unique username
    - email: User email (unique, indexed)
    - password_hash: Bcrypt hash of password
    - role: User role (ADMIN, DOCTOR, NURSE, PATIENT, STAFF, AUDITOR)
    - created_by: Parent creator user ID
    - created_at: Account creation timestamp
    - status: Account state
    - last_login: Last login timestamp
    """
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    username: str = Field(..., description="Unique username")
    email: str = Field(..., description="User email address (unique)")
    password_hash: str = Field(..., description="Bcrypt password hash")
    role: Role = Role.STAFF
    created_by: Optional[str] = Field(None, description="Parent creator user ID")
    status: str = Field(default="active", description="Account state (active | inactive)")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    last_login: Optional[datetime] = Field(None, description="Last login timestamp")
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = ConfigDict(populate_by_name=True)

    def to_dict(self) -> dict:
        """Convert to dictionary for MongoDB storage."""
        data = self.model_dump(by_alias=True)
        if "_id" in data and data["_id"]:
            data["_id"] = str(data["_id"])
        return data


class UserResponse(BaseModel):
    """Public user response (safe for API responses)."""
    id: str
    username: str
    email: str
    role: Role
    created_at: datetime
    status: str
    created_by: Optional[str] = None


class UserCreateRequest(BaseModel):
    """Request model for creating a new user."""
    username: str = Field(..., description="Unique username")
    email: str = Field(..., description="User email address")
    password: str = Field(..., description="User password (min 8 chars)")
    role: Role = Field(default=Role.DOCTOR, description="User role")

    @field_validator("role", mode="before")
    @classmethod
    def normalize_role(cls, role_value):
        if isinstance(role_value, str):
            return validate_role(role_value)
        return role_value


class LoginRequest(BaseModel):
    """Request model for user login."""
    username_or_email: str = Field(..., description="Username or email address")
    password: str = Field(..., description="User password")


class UserUpdateRequest(BaseModel):
    """Request model for updating user profile."""
    role: Optional[Role] = Field(None, description="User role")
    status: Optional[str] = Field(None, description="Account state")
    password: Optional[str] = Field(None, description="New password")

    @field_validator("role", mode="before")
    @classmethod
    def normalize_role(cls, role_value):
        if isinstance(role_value, str):
            return validate_role(role_value)
        return role_value
