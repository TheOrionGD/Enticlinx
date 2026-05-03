from datetime import datetime, timezone
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict, field_serializer
from models.schemas import PyObjectId

class NoteInDB(BaseModel):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    title: str = "Untitled Note"
    content: str
    patient_name: Optional[str] = None
    patient_metadata: Optional[dict] = Field(None, description="Age, symptoms, vitals, etc.")
    user_id: str  # MongoDB user._id
    status: str = "DRAFT"  # WorkflowStatus: DRAFT, SUBMITTED, REVIEWED, AUDITED, APPROVED
    locked_by: Optional[str] = None  # user_id of the person holding the lock
    locked_at: Optional[datetime] = None
    review_priority: str = "NORMAL"  # LOW_PRIORITY_REVIEW, HIGH_PRIORITY_REVIEW
    compliance_flags: List[dict] = Field(default_factory=list) # [{"user": str, "issue": str, "timestamp": datetime}]
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = ConfigDict(populate_by_name=True)

class NoteCreateRequest(BaseModel):
    title: str
    content: str
    patient_name: Optional[str] = None
    patient_metadata: Optional[dict] = None

class NoteResponse(BaseModel):
    id: str
    title: str = "Untitled Note"
    content: str
    patient_name: Optional[str] = None
    patient_metadata: Optional[dict] = None
    user_id: str
    created_by: str
    status: Optional[str] = None
    locked_by: Optional[str] = None
    locked_at: Optional[datetime] = None
    review_priority: str = "NORMAL"
    entities: list[dict] = Field(default_factory=list)
    confidence: Optional[float] = None
    model_version: Optional[str] = None
    processed_at: Optional[datetime] = None
    latency_ms: Optional[float] = None
    ai_analysis: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    
    @field_serializer('created_at', 'updated_at', 'processed_at', 'locked_at')
    def serialize_datetime(self, dt: datetime | None) -> str | None:
        """Ensure datetime is serialized as ISO string for frontend compatibility."""
        return dt.isoformat() if dt else None


