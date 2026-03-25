from datetime import datetime, timezone
from typing import List, Optional, Dict
from pydantic import BaseModel, Field, ConfigDict
from models.schemas import PyObjectId

class EntityItem(BaseModel):
    text: str
    type: str
    confidence: float
    icd11_code: Optional[str] = None
    # Additional fields for compatibility with caching
    icd_code: Optional[str] = None
    icd_confidence: Optional[float] = None

class ExtractionInDB(BaseModel):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    note_id: str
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
    audit_status: str = Field(default="pending")  # pending, approved, rejected, edited
    audit_history: List[Dict] = Field(default_factory=list)
    entity_reviews: List[Dict] = Field(default_factory=list)  # [{"index": int, "action": str, "timestamp": datetime}]

    model_config = ConfigDict(populate_by_name=True)

class ExtractionResponse(BaseModel):
    id: str
    note_id: str
    entities: List[EntityItem]
    model_version: str
    average_confidence: float
    latency_ms: float
    requires_review: bool
    audit_status: str
    audit_history: List[Dict]
    entity_reviews: List[Dict] = Field(default_factory=list)
    created_at: datetime
    
    # Dataset collection fields
    note_text: Optional[str] = None
    icd_codes: List[str] = Field(default_factory=list)
    confidence_scores: List[float] = Field(default_factory=list)
    user_corrections: Optional[Dict[str, str]] = None

class ExtractionRequest(BaseModel):
    note_id: str
    note_text: str | None = None  # Optional: if omitted, note content is fetched from DB by note_id
