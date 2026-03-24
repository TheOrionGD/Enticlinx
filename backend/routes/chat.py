from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from core.response import SuccessResponse
from middleware.auth_middleware import get_current_user
import structlog
import asyncio
from services.ai_chat_service import ai_chat_service, ValidationError

logger = structlog.get_logger()
router = APIRouter(tags=["Chat"])

class ChatRequest(BaseModel):
    message: str

@router.post("", response_model=SuccessResponse[dict])
async def chat(request: ChatRequest, user: dict = Depends(get_current_user)):
    try:
        logger.info("Routing conversational AI request to ML_core.")
        
        # Call the new AI chat service instead of Gemini
        response_data = await ai_chat_service.process_chat(request.message)
        
        return SuccessResponse(data=response_data, message="Chat response generated")
    except ValidationError as e:
        logger.warning("Chat validation error", error=str(e))
        raise HTTPException(status_code=400, detail=f"Invalid request: {str(e)}")
    except Exception as e:
        logger.error("Chat failure", error=str(e))
        raise HTTPException(status_code=500, detail=f"Chat failed: {str(e)}")

