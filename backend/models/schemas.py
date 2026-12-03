"""
Pydantic Schemas for Enticlinx
Central type definitions using unified role system.

IMPORTANT: Role types are imported from core.roles to ensure consistency.
DO NOT define RoleEnum here - use Role from core.roles instead.
"""

from typing import Any, List, Optional, Dict
from pydantic import GetCoreSchemaHandler, GetJsonSchemaHandler, BaseModel, Field, ConfigDict
from pydantic.json_schema import JsonSchemaValue
from pydantic_core import core_schema
from bson import ObjectId
from datetime import datetime, timezone
from enum import Enum

# ─────────────────────────────────────────────────────────────────────────────
# Re-export Role from core.roles for consistency
# ─────────────────────────────────────────────────────────────────────────────
from core.roles import Role

# ─────────────────────────────────────────────────────────────────────────────
# Custom ObjectId for Pydantic
# ─────────────────────────────────────────────────────────────────────────────

class PyObjectId(ObjectId):
    """MongoDB ObjectId with Pydantic v2 support."""
    
    @classmethod
    def __get_pydantic_core_schema__(
        cls, _source_type: Any, _handler: GetCoreSchemaHandler
    ) -> core_schema.CoreSchema:
        return core_schema.no_info_after_validator_function(
            cls.validate,
            core_schema.union_schema([
                core_schema.is_instance_schema(ObjectId),
                core_schema.str_schema(),
            ]),
            serialization=core_schema.to_string_ser_schema(),
        )

    @classmethod
    def validate(cls, value):
        if isinstance(value, ObjectId):
            return value
        if not ObjectId.is_valid(value):
            raise ValueError("Invalid ObjectId")
        return ObjectId(value)

    @classmethod
    def __get_pydantic_json_schema__(
        cls, schema: core_schema.CoreSchema, handler: GetJsonSchemaHandler
    ) -> JsonSchemaValue:
        json_schema = handler(schema)
        json_schema.update(type="string")
        return json_schema


# ─────────────────────────────────────────────────────────────────────────────
# Base model with automatic _id
# ─────────────────────────────────────────────────────────────────────────────

class MongoBaseModel(BaseModel):
    """Base model for MongoDB documents."""
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


# ─────────────────────────────────────────────────────────────────────────────
# Entity Types (unified)
# ─────────────────────────────────────────────────────────────────────────────

class EntityType(str, Enum):
    """Medical entity types for NER extraction."""
    PROBLEM = "PROBLEM"
    SYMPTOM = "SYMPTOM"
    MEDICATION = "MEDICATION"
    PROCEDURE = "PROCEDURE"
    ANATOMY = "ANATOMY"


# ─────────────────────────────────────────────────────────────────────────────
# Models
# ─────────────────────────────────────────────────────────────────────────────

class Constant(MongoBaseModel):
    """System constants (roles, entity colors, etc.)"""
    key: str = Field(..., description="Unique constant key e.g. 'entity_colors'")
    name: str = Field(..., description="Display name")
    type: str = Field(..., description="'enum' | 'config' | 'lookup'")
    data: dict = Field(..., description="JSON data structure")


class Department(MongoBaseModel):
    """Medical departments for analytics/dashboards"""
    name: str = Field(..., description="Department name e.g. 'Cardiology'")
    code: str = Field(..., description="Short code e.g. 'CARD'")
    color: str = Field(..., description="Hex color for charts")
    is_active: bool = Field(default=True)


class ICDCode(MongoBaseModel):
    """ICD-11 Codes migrated from CSV"""
    code: str = Field(..., description="ICD-11 code e.g. '1A00'")
    title: str = Field(..., description="Full title")
    parent_code: Optional[str] = Field(None, description="Parent ICD code")
    level: int = Field(..., ge=0, description="Hierarchy level")
    description: Optional[str] = Field(None, description="Code description")


# ─────────────────────────────────────────────────────────────────────────────
# Job Models
# ─────────────────────────────────────────────────────────────────────────────

class JobStatus(str, Enum):
    """Job processing status."""
    PENDING = "PENDING"
    PROCESSING = "PROCESSING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class ExtractionRequest(BaseModel):
    """Request model for triggering extraction."""
    note_id: str = Field(..., description="Note ID to extract entities from")
    note_text: Optional[str] = Field(None, description="Note content (if not using note_id)")


class ExtractionResult(BaseModel):
    """Result model for entity extraction."""
    note_id: str
    entities: List[Dict[str, Any]] = Field(default_factory=list)
    icd_codes: List[str] = Field(default_factory=list)
    confidence_scores: List[float] = Field(default_factory=list)
    average_confidence: float = 0.0
    latency_ms: float = 0.0
    model_version: str = "unknown"
    requires_review: bool = False


# ─────────────────────────────────────────────────────────────────────────────
# Analytics Models
# ─────────────────────────────────────────────────────────────────────────────

class TimeSeriesPoint(BaseModel):
    """Single data point for time series."""
    date: str
    count: int


class DepartmentStats(BaseModel):
    """Statistics for a department."""
    name: str
    code: str
    color: str
    note_count: int = 0
    avg_confidence: float = 0.0


class SystemStats(BaseModel):
    """Overall system statistics."""
    total_users: int = 0
    total_notes: int = 0
    total_extractions: int = 0
    avg_extraction_latency_ms: float = 0.0
    pending_jobs: int = 0
    failed_jobs_24h: int = 0
