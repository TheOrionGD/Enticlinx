"""
Audit Log Model for Enticlinx
Comprehensive audit logging for all system events.
"""

from datetime import datetime, timezone
from typing import Optional, Dict, Any
from pydantic import BaseModel, Field, ConfigDict
from models.schemas import PyObjectId


class AuditEventType:
    """Audit event types."""
    # Authentication events
    LOGIN_SUCCESS = "LOGIN_SUCCESS"
    LOGIN_FAILED = "LOGIN_FAILED"
    LOGOUT = "LOGOUT"
    TOKEN_REJECTED = "TOKEN_REJECTED"
    TOKENS_INVALIDATED = "TOKENS_INVALIDATED"
    PASSWORD_CHANGED = "PASSWORD_CHANGED"

    # User management
    USER_CREATED = "USER_CREATED"
    USER_UPDATED = "USER_UPDATED"
    USER_DELETED = "USER_DELETED"

    # Job events
    EXTRACTION_STARTED = "EXTRACTION_STARTED"
    EXTRACTION_COMPLETED = "EXTRACTION_COMPLETED"
    EXTRACTION_FAILED = "EXTRACTION_FAILED"
    JOB_CANCELLED = "JOB_CANCELLED"

    # API events
    API_ERROR = "API_ERROR"
    RATE_LIMIT_EXCEEDED = "RATE_LIMIT_EXCEEDED"

    # System events
    SYSTEM_STARTUP = "SYSTEM_STARTUP"
    SYSTEM_SHUTDOWN = "SYSTEM_SHUTDOWN"
    CONFIG_CHANGED = "CONFIG_CHANGED"


class AuditLogInDB(BaseModel):
    """
    Audit log entry stored in MongoDB.

    Fields:
    - event_type: Type of event
    - user_id: User associated with event (if applicable)
    - user_email: User email for quick reference
    - details: Event-specific data
    - ip_address: Client IP address
    - user_agent: Client user agent
    - timestamp: Event timestamp
    - severity: Event severity level
    """
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    event_type: str
    user_id: Optional[str] = None
    user_email: str = ""
    details: Dict[str, Any] = Field(default_factory=dict)
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    severity: str = Field(default="INFO")  # INFO, WARNING, ERROR, CRITICAL

    model_config = ConfigDict(populate_by_name=True)

    def to_dict(self) -> dict:
        """Convert to dictionary for MongoDB storage."""
        data = self.model_dump(by_alias=True)
        if "_id" in data and data["_id"]:
            data["_id"] = str(data["_id"])
        return data


class AuditLogResponse(BaseModel):
    """Public audit log response."""
    id: str
    event_type: str
    user_id: Optional[str]
    user_email: str
    details: Dict[str, Any]
    ip_address: Optional[str]
    user_agent: Optional[str]
    timestamp: datetime
    severity: str
