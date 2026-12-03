"""
Session Model for Enticlinx
"""

from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict
from models.schemas import PyObjectId


class Session(BaseModel):
    """
    Session model stored in MongoDB.
    """
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    session_id: str = Field(..., description="Unique session ID (UUID or similar)")
    user_id: str = Field(..., description="User ID associated with this session")
    role: str = Field(..., description="User role at the time of session creation")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    expires_at: datetime = Field(..., description="Session expiration timestamp")

    model_config = ConfigDict(populate_by_name=True)

    def to_dict(self) -> dict:
        """Convert to dictionary for MongoDB storage."""
        data = self.model_dump(by_alias=True)
        if "_id" in data and data["_id"]:
            data["_id"] = str(data["_id"])
        return data
