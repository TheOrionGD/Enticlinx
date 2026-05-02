from datetime import datetime, timezone
from pydantic import BaseModel, Field, ConfigDict  # type: ignore
from models.schemas import PyObjectId


class JobStatus:
    PENDING = "pending"       # Created in DB
    QUEUED = "queued"         # Enqueued in Celery
    PROCESSING = "processing" # Picked up by worker
    COMPLETED = "completed"   # Finished successfully
    FAILED = "failed"         # Finished with error
    CANCELLED = "cancelled"   # Stopped by user/system

    _TRANSITIONS = {
        PENDING: [QUEUED, PROCESSING, FAILED, CANCELLED],
        QUEUED: [PROCESSING, FAILED, CANCELLED],
        PROCESSING: [COMPLETED, FAILED, CANCELLED],
        COMPLETED: [],
        FAILED: [PENDING, QUEUED],  # Allow retry
        CANCELLED: []
    }

    @classmethod
    def can_transition(cls, current: str, next_state: str) -> bool:
        """Check if a state transition is valid."""
        return next_state in cls._TRANSITIONS.get(current, [])

    @classmethod
    def get_valid_transitions(cls, current: str) -> list:
        """Get all valid transitions from current state."""
        return cls._TRANSITIONS.get(current, [])


class JobInDB(BaseModel):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    job_id: str = "" # Will be populated from _id if empty
    note_id: str | None = None
    user_id: str
    status: str = JobStatus.PENDING
    version: int = 1
  # For optimistic concurrency and invalidation
    error_message: str | None = None
    result: dict | None = None
    
    # Timing (Real-world realization)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    queued_at: datetime | None = None
    started_at: datetime | None = None
    completed_at: datetime | None = None
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    # Execution lock for worker safety
    execution_lock: str | None = None  # Worker ID holding the lock
    lock_expires_at: datetime | None = None  # When the lock expires

    model_config = ConfigDict(populate_by_name=True)
