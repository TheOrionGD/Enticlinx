from datetime import datetime, timezone
from pydantic import BaseModel, Field, ConfigDict
from core.roles import Role
from models.schemas import PyObjectId

class UserInDB(BaseModel):
    id: PyObjectId = Field(default_factory=PyObjectId, alias="_id")
    email: str
    role: Role = Role.USER
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    model_config = ConfigDict(populate_by_name=True)

class UserResponse(BaseModel):
    id: str
    email: str
    role: Role
    created_at: datetime

class UserCreateRequest(BaseModel):
    email: str
    role: Role

class SyncUserRequest(BaseModel):
    email: str
    uid: str
    role: str
    name: str
