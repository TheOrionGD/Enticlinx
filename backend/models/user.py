"""
User Model for EntityEase
Pydantic models for user management with Firebase UID support.
"""

from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict
from core.roles import Role
from models.schemas import PyObjectId


class UserInDB(BaseModel):
    """
    User model stored in MongoDB.
    
    Fields:
    - uid: Firebase UID (unique, indexed)
    - email: User email (unique, indexed)
    - role: User role (ADMIN, CLINICIAN, AUDITOR, USER)
    - name: Display name
    - created_at: Account creation timestamp
    - last_login: Last login timestamp
    - is_active: Account status
    """
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    uid: str = Field(..., description="Firebase UID (unique identifier)")
    email: str = Field(..., description="User email address")
    name: Optional[str] = Field(None, description="Display name")
    role: Role = Role.USER
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    last_login: Optional[datetime] = Field(None, description="Last login timestamp")
    is_active: bool = Field(default=True, description="Account active status")

    model_config = ConfigDict(populate_by_name=True)

    def to_dict(self) -> dict:
        """Convert to dictionary for MongoDB storage."""
        data = self.model_dump(by_alias=True)
        # Ensure uid is always present
        if "_id" in data and data["_id"]:
            data["_id"] = str(data["_id"])
        return data


class UserResponse(BaseModel):
    """Public user response (safe for API responses)."""
    id: str
    uid: str
    email: str
    name: Optional[str] = None
    role: Role
    created_at: datetime
    is_active: bool = True


class UserCreateRequest(BaseModel):
    """Request model for creating a new user."""
    email: str = Field(..., description="User email address")
    name: Optional[str] = Field(None, description="Display name")
    role: Role = Field(default=Role.USER, description="User role")


class SyncUserRequest(BaseModel):
    """Request model for syncing Firebase user to local database."""
    email: str = Field(..., description="Firebase user email")
    uid: str = Field(..., description="Firebase UID")
    name: str = Field(default="", description="Display name")
    role: str = Field(default="user", description="User role")


class UserUpdateRequest(BaseModel):
    """Request model for updating user profile."""
    name: Optional[str] = Field(None, description="Display name")
    role: Optional[Role] = Field(None, description="User role")
    is_active: Optional[bool] = Field(None, description="Account status")
