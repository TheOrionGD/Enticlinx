from datetime import datetime, timezone
from pydantic import BaseModel, Field, ConfigDict
from models.schemas import PyObjectId

class NoteInDB(BaseModel):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    title: str
    content: str
    created_by: str  # Firebase user ID or email
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    extraction_status: str | None = None

    model_config = ConfigDict(populate_by_name=True)

class NoteCreateRequest(BaseModel):
    title: str
    content: str

class NoteResponse(BaseModel):
    id: str
    title: str
    content: str
    created_by: str
    created_at: datetime
    extraction_status: str | None = None
