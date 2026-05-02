from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict, field_serializer
from models.schemas import PyObjectId

class NoteInDB(BaseModel):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    title: str
    content: str
    patient_name: Optional[str] = None
    user_id: str  # MongoDB user._id
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = ConfigDict(populate_by_name=True)

class NoteCreateRequest(BaseModel):
    title: str
    content: str
    patient_name: Optional[str] = None

class NoteResponse(BaseModel):
    id: str
    title: str
    content: str
    patient_name: Optional[str] = None
    user_id: str
    created_by: str
    status: Optional[str] = None
    entities: list[dict] = Field(default_factory=list)
    confidence: Optional[float] = None
    model_version: Optional[str] = None
    processed_at: Optional[datetime] = None
    latency_ms: Optional[float] = None
    created_at: datetime
    updated_at: datetime
    
    @field_serializer('created_at', 'updated_at', 'processed_at')
    def serialize_datetime(self, dt: datetime) -> str:
        """Ensure datetime is serialized as ISO string for frontend compatibility."""
        return dt.isoformat()
