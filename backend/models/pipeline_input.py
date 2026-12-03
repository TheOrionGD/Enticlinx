from pydantic import BaseModel, Field
from typing import Optional

class PipelineInput(BaseModel):
    note_id: Optional[str] = None
    note_text: str = Field(..., min_length=0, max_length=10000)
    job_id: Optional[str] = None
    model_version: str = "spacy-han-icd-v1.0"
    user_id: str = "system"
