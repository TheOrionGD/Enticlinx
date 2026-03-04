from typing import Any, Generic, TypeVar, Optional
from pydantic import BaseModel

DataT = TypeVar('DataT')

class SuccessResponse(BaseModel, Generic[DataT]):
    success: bool = True
    data: DataT
    message: str = ""

class ErrorResponse(BaseModel):
    success: bool = False
    error: str
