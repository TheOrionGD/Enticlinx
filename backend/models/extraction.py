from datetime import datetime, timezone
from typing import List, Literal, Optional, Dict, Any
from pydantic import BaseModel, Field, ConfigDict, field_validator
from models.schemas import PyObjectId

from models.workflow import WorkflowStatus

class EntityItem(BaseModel):
    text: str = Field(..., min_length=1)
    type: str = Field(..., min_length=1)
    confidence: float = Field(..., ge=0.0, le=1.0)
    icd11_code: str = Field(..., min_length=1)
    icd_code: str = Field(..., min_length=1)
    icd_confidence: float = Field(..., ge=0.0, le=1.0)


# ─────────────────────────────────────────────────────────────────────────────
# Clinical Intelligence Schema (Advanced Prompt Output)
# ─────────────────────────────────────────────────────────────────────────────

class ClinicalEntities(BaseModel):
    symptoms: List[str] = Field(default_factory=list)
    conditions: List[str] = Field(default_factory=list)
    medications: List[str] = Field(default_factory=list)
    procedures: List[str] = Field(default_factory=list)
    vitals: Dict[str, Any] = Field(default_factory=dict)
    lab_results: Dict[str, Any] = Field(default_factory=dict)

    @field_validator("symptoms", "conditions", "medications", "procedures", mode="before")
    @classmethod
    def normalize_list_items(cls, v: Any) -> List[str]:
        if not isinstance(v, list):
            return []
        normalized = []
        for item in v:
            if isinstance(item, dict):
                # If LLM returned {"name": "...", ...}
                normalized.append(item.get("name") or item.get("text") or str(item))
            elif isinstance(item, str):
                normalized.append(item)
            else:
                normalized.append(str(item))
        return normalized

class ICDMapping(BaseModel):
    term: str = Field(default="")
    icd_code: str = Field(default="")
    description: str = Field(default="")
    confidence: float = Field(default=0.0)

class RiskAssessment(BaseModel):
    level: Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"] = Field(default="MEDIUM")
    reasoning: str = Field(default="")

class ClinicalIntelligenceOutput(BaseModel):
    summary: str = Field(default="")
    entities: ClinicalEntities = Field(default_factory=ClinicalEntities)
    icd_mapping: List[ICDMapping] = Field(default_factory=list)
    risk_assessment: RiskAssessment = Field(default_factory=RiskAssessment)
    clinical_flags: List[str] = Field(default_factory=list)
    recommended_actions: List[str] = Field(default_factory=list)
    confidence_score: float = Field(default=0.0)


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
    audit_status: str = Field(default=WorkflowStatus.AI_PROCESSED)  # AI_PROCESSED, DOCTOR_REVIEW, AUDIT, FINALIZED
    audit_history: List[Dict] = Field(default_factory=list)
    entity_reviews: List[Dict] = Field(default_factory=list)  # [{"index": int, "action": str, "timestamp": datetime}]
    ai_analysis: Optional[str] = None
    # Rich clinical intelligence output (set when advanced prompt is used)
    clinical_intelligence: Optional[Dict[str, Any]] = None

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
    clinical_intelligence: Optional[Dict[str, Any]] = None
    created_at: datetime
    
    # Dataset collection fields
    note_text: Optional[str] = None
    icd_codes: List[str] = Field(default_factory=list)
    confidence_scores: List[float] = Field(default_factory=list)
    user_corrections: Optional[Dict[str, str]] = None

class ExtractionRequest(BaseModel):
    note_id: str | None = None
    note_text: str | None = None  # Optional: if omitted, note content is fetched from DB by note_id
