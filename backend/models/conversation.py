"""
Conversation Model for Enticlinx
MongoDB-based conversation storage for AI chat.
"""

from datetime import datetime, timezone
from typing import Optional, List
from pydantic import BaseModel, Field, ConfigDict
from models.schemas import PyObjectId


class Message(BaseModel):
    """Individual message in a conversation."""
    role: str  # "user" or "assistant"
    content: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class ConversationInDB(BaseModel):
    """
    Conversation model stored in MongoDB.

    Fields:
    - user_id: User who owns the conversation
    - messages: List of messages in the conversation
    - created_at: Conversation creation timestamp
    - updated_at: Last message timestamp
    - message_count: Number of messages
    """
    id: Optional[PyObjectId] = Field(default_factory=PyObjectId, alias="_id")
    user_id: str
    messages: List[Message] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    message_count: int = Field(default=0)

    model_config = ConfigDict(populate_by_name=True)

    def add_message(self, role: str, content: str):
        """Add a message to the conversation."""
        message = Message(role=role, content=content)
        self.messages.append(message)
        self.message_count += 1
        self.updated_at = datetime.now(timezone.utc)

    def to_dict(self) -> dict:
        """Convert to dictionary for MongoDB storage."""
        data = self.model_dump(by_alias=True)
        if "_id" in data and data["_id"]:
            data["_id"] = str(data["_id"])
        return data


class ConversationResponse(BaseModel):
    """Public conversation response."""
    id: str
    user_id: str
    messages: List[Message]
    created_at: datetime
    updated_at: datetime
    message_count: int
