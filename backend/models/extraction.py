from datetime import datetime, timezone
from typing import List, Optional, Dict
from pydantic import BaseModel, Field, ConfigDict
from models.schemas import PyObjectId

class WorkflowStatus:
    DRAFT = "DRAFT"
    SUBMITTED = "SUBMITTED"
    PROCESSING = "PROCESSING"
    REVIEWED = "REVIEWED"
    AUDITED = "AUDITED"
    APPROVED = "APPROVED"

    _HIERARCHY = [DRAFT, SUBMITTED, PROCESSING, REVIEWED, AUDITED, APPROVED]

    @classmethod
    def get_next(cls, current: str) -> str | None:
        try:
            idx = cls._HIERARCHY.index(current)
            if idx + 1 < len(cls._HIERARCHY):
                return cls._HIERARCHY[idx + 1]
        except ValueError:
            pass
        return None

class EntityItem(BaseModel):
    text: str = Field(..., min_length=1)
    type: str = Field(..., min_length=1)
    confidence: float = Field(..., ge=0.0, le=1.0)
    icd11_code: str = Field(..., min_length=1)
    icd_code: str = Field(..., min_length=1)
    icd_confidence: float = Field(..., ge=0.0, le=1.0)

class ExtractionInDB(BaseModel):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    note_id: str | None = None
    user_id: str
    entities: List[EntityItem]
    model_version: str
    average_confidence: float
    latency_ms: float
    requires_review: bool = False
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    
    # Dataset collection fields
    note_text: Optional[str] = None
    icd_codes: List[str] = Field(default_factory=list)
    confidence_scores: List[float] = Field(default_factory=list)
    user_corrections: Optional[Dict[str, str]] = None  # code: corrected_code
    audit_status: str = Field(default=WorkflowStatus.SUBMITTED)  # SUBMITTED, IN_REVIEW, AUDITED, APPROVED
    audit_history: List[Dict] = Field(default_factory=list)
    entity_reviews: List[Dict] = Field(default_factory=list)  # [{"index": int, "action": str, "timestamp": datetime}]
    ai_analysis: Optional[str] = None

    model_config = ConfigDict(populate_by_name=True)

class ExtractionResponse(BaseModel):
    id: str
    note_id: str | None = None
    entities: List[EntityItem]
    model_version: str
    average_confidence: float
    latency_ms: float
    requires_review: bool
    audit_status: str
    audit_history: List[Dict]
    entity_reviews: List[Dict] = Field(default_factory=list)
    ai_analysis: Optional[str] = None
    created_at: datetime
    
    # Dataset collection fields
    note_text: Optional[str] = None
    icd_codes: List[str] = Field(default_factory=list)
    confidence_scores: List[float] = Field(default_factory=list)
    user_corrections: Optional[Dict[str, str]] = None

class ExtractionRequest(BaseModel):
    note_id: str | None = None
    note_text: str | None = None  # Optional: if omitted, note content is fetched from DB by note_id
