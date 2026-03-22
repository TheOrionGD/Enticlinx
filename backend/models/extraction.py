from datetime import datetime, timezone
from typing import List, Optional
from pydantic import BaseModel, Field, ConfigDict
from models.schemas import PyObjectId

class EntityItem(BaseModel):
    text: str
    type: str
    confidence: float
    icd11_code: str

class ExtractionInDB(BaseModel):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    note_id: str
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
    user_corrections: Optional[dict] = None

    model_config = ConfigDict(populate_by_name=True)

class ExtractionResponse(BaseModel):
    id: str
    note_id: str
    entities: List[EntityItem]
    model_version: str
    average_confidence: float
    latency_ms: float
    requires_review: bool
    created_at: datetime
    
    # Dataset collection fields
    note_text: Optional[str] = None
    icd_codes: List[str] = Field(default_factory=list)
    confidence_scores: List[float] = Field(default_factory=list)
    user_corrections: Optional[dict] = None

class ExtractionRequest(BaseModel):
    note_id: str
    note_text: str  # Added for convenience if passing directly, or can just fetch by note_id
