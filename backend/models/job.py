from datetime import datetime, timezone
from pydantic import BaseModel, Field, ConfigDict  # type: ignore
from models.schemas import PyObjectId


class JobStatusValue(str):
    _ORDER = {
        "pending": 0,
        "queued": 1,
        "processing": 2,
        "completed": 3,
        "failed": 4,
        "cancelled": 5,
    }

    def __new__(cls, value: str):
        return str.__new__(cls, value)

    @classmethod
    def _get_order(cls, value: object) -> int:
        if isinstance(value, str):
            return cls._ORDER.get(value.lower(), 100)
        return cls._ORDER.get(str(value).lower(), 100)

    def __lt__(self, other: object) -> bool:
        return self._get_order(self) < self._get_order(other)

    def __le__(self, other: object) -> bool:
        return self._get_order(self) <= self._get_order(other)

    def __gt__(self, other: object) -> bool:
        return self._get_order(self) > self._get_order(other)

    def __ge__(self, other: object) -> bool:
        return self._get_order(self) >= self._get_order(other)


class JobStatus:
    PENDING = JobStatusValue("pending")       # Created in DB
    QUEUED = JobStatusValue("queued")         # Scheduled for processing
    PROCESSING = JobStatusValue("processing") # Currently being processed
    COMPLETED = JobStatusValue("completed")   # Finished successfully
    FAILED = JobStatusValue("failed")         # Finished with error
    CANCELLED = JobStatusValue("cancelled")   # Stopped by user/system

    _TRANSITIONS: dict[str, list[str]] = {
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
