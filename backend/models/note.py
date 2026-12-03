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
    status: str = "CREATED"  # WorkflowStatus: CREATED, AI_PROCESSED, DOCTOR_REVIEW, AUDIT, FINALIZED
    locked_by: Optional[str] = None
    locked_at: Optional[datetime] = None
    review_priority: str = "NORMAL"
    compliance_flags: List[dict] = Field(default_factory=list)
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
    title: Optional[str] = "Untitled Note"
    content: Optional[str] = None
    patient_name: Optional[str] = None
    patient_metadata: Optional[dict] = None
    user_id: Optional[str] = None
    created_by: Optional[str] = None
    status: Optional[str] = None
    locked_by: Optional[str] = None
    locked_at: Optional[datetime] = None
    review_priority: Optional[str] = "NORMAL"
    entities: list[dict] = Field(default_factory=list)
    clinical_intelligence: Optional[dict] = None
    confidence: Optional[float] = None
    model_version: Optional[str] = None
    processed_at: Optional[datetime] = None
    latency_ms: Optional[float] = None
    ai_analysis: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    
    @field_serializer('created_at', 'updated_at', 'processed_at', 'locked_at')
    def serialize_datetime(self, dt: datetime | None) -> str | None:
        """Ensure datetime is serialized as ISO string for frontend compatibility."""
        return dt.isoformat() if dt else None


