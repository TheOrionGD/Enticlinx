from typing import Any, List, Optional
from pydantic import GetCoreSchemaHandler, GetJsonSchemaHandler, BaseModel, Field, ConfigDict
from pydantic.json_schema import JsonSchemaValue
from pydantic_core import core_schema
from bson import ObjectId
from datetime import datetime, timezone
from enum import Enum

# -----------------------------
# Custom ObjectId for Pydantic
# -----------------------------
class PyObjectId(ObjectId):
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

# -----------------------------
# Base model with automatic _id
# -----------------------------
class MongoBaseModel(BaseModel):
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

# -----------------------------
# Enums
# -----------------------------
class RoleEnum(str, Enum):
    ADMIN = "admin"
    CLINICIAN = "clinician"
    USER = "user"

class EntityTypeEnum(str, Enum):
    PROBLEM = "PROBLEM"
    SYMPTOM = "SYMPTOM"
    MEDICATION = "MEDICATION"
    PROCEDURE = "PROCEDURE"
    ANATOMY = "ANATOMY"

# -----------------------------
# Models
# -----------------------------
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
    code: str = Field(..., description="ICD11 code e.g. '1A00'")
    title: str = Field(..., description="Full title")
    parent_code: Optional[str] = Field(None, description="Parent ICD code")
    level: int = Field(..., ge=0, description="Hierarchy level")

