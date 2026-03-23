from datetime import datetime, timezone
from pydantic import BaseModel, Field, ConfigDict
from models.schemas import PyObjectId


class JobStatus:
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class JobInDB(BaseModel):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    job_id: str
    note_id: str
    user_id: str
    status: str = JobStatus.PENDING
    error_message: str | None = None
    result: dict | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = ConfigDict(populate_by_name=True)
