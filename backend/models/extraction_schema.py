"""
Strict schema validation for LLM outputs
Ensures all extracted entities and results conform to required structure
"""
from typing import List, Optional
from pydantic import BaseModel, Field, validator
import re


class Entity(BaseModel):
    """Represents a clinical entity extracted from text"""
    text: str = Field(..., min_length=1, max_length=500, description="Entity text")
    category: str = Field(..., pattern=r"^[A-Za-z_]+$" , description="Entity category/type")
    confidence: float = Field(..., ge=0.0, le=1.0, description="Confidence score 0-1")
    icd11_code: Optional[str] = Field(None, pattern=r"^[A-Z][A-Z0-9]*$" , description="ICD-11 code")
    
    @validator('text')
    def validate_text(cls, v):
        # Remove HTML tags
        v = re.sub('<[^<]+?>', '', v)
        # Normalize whitespace
        v = ' '.join(v.split())
        if not v:
            raise ValueError('Text cannot be empty after sanitization')
        return v
    
    @validator('category')
    def validate_category(cls, v):
        valid_categories = {
            'Condition', 'Medication', 'Procedure', 'Finding',
            'BodyStructure', 'Organism', 'Substance', 'Activity'
        }
        if v not in valid_categories:
            raise ValueError(f'Category must be one of {valid_categories}')
        return v


class ExtractionResult(BaseModel):
    """Validated extraction result from LLM"""
    entities: List[Entity] = Field(..., max_items=100, description="List of extracted entities")
    text_hash: Optional[str] = None
    model_version: str = Field(default="1.0.0")
    
    @validator('entities')
    def validate_entities(cls, v):
        if not v:
            raise ValueError('At least one entity required')
        # Remove duplicates by text
        seen = set()
        unique = []
        for entity in v:
            key = (entity.text.lower(), entity.category)
            if key not in seen:
                seen.add(key)
                unique.append(entity)
        return unique


class LLMExtractionRequest(BaseModel):
    """Request to LLM for extraction"""
    note_text: str = Field(..., min_length=1, max_length=10000)
    note_id: str
    model_provider: str = Field(default="gemini")  # gemini, openai, claude
    
    @validator('note_text')
    def sanitize_text(cls, v):
        # Remove HTML tags
        v = re.sub('<[^<]+?>', '', v)
        # Remove control characters
        v = ''.join(char for char in v if ord(char) >= 32 or char in '\n\r\t')
        # Normalize whitespace
        v = ' '.join(v.split())
        if not v:
            raise ValueError('Note text cannot be empty after sanitization')
        return v


class LLMExtractionResponse(BaseModel):
    """Standardized response from any LLM provider"""
    success: bool
    entities: List[Entity]
    raw_confidence: float = Field(ge=0.0, le=1.0)
    provider: str
    latency_ms: float
    error: Optional[str] = None

