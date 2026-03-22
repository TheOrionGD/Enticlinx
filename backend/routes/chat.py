from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from core.response import SuccessResponse
from middleware.auth_middleware import require_role
from core.roles import Role
from services.gemini_service import client
import structlog
import asyncio
from core.config import settings

logger = structlog.get_logger()
router = APIRouter(tags=["Chat"])

class ChatRequest(BaseModel):
    message: str

@router.post("", response_model=SuccessResponse[dict])
async def chat(request: ChatRequest, user: dict = Depends(require_role(Role.CLINICIAN))):
    try:
        if client is None:
            raise Exception("Gemini service is unavailable")
            
        logger.info("Routing conversational AI request to Gemini.")
        response = await asyncio.wait_for(
            client.aio.models.generate_content(
                model=settings.GEMINI_MODEL,
                contents=request.message
            ),
            timeout=15.0
        )
        return SuccessResponse(data={"reply": response.text}, message="Chat response generated")
    except Exception as e:
        logger.error("Chat failure", error=str(e))
        raise HTTPException(status_code=500, detail=f"Chat failed: {str(e)}")

