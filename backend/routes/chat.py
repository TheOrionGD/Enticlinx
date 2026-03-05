from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from core.response import SuccessResponse
from middleware.auth_middleware import require_role
from core.roles import Role
from services.gemini_service import model
import structlog

logger = structlog.get_logger()
router = APIRouter(prefix="/api/chat", tags=["Chat"])

class ChatRequest(BaseModel):
    message: str

@router.post("", response_model=SuccessResponse[dict])
async def chat(request: ChatRequest, user: dict = Depends(require_role(Role.DOCTOR))):
    try:
        logger.info("Routing conversational AI request to Gemini.")
        response = await model.generate_content_async(request.message)
        return SuccessResponse(data={"reply": response.text}, message="Chat response generated")
    except Exception as e:
        logger.error("Chat failure", error=str(e))
        raise HTTPException(status_code=500, detail=f"Chat failed: {str(e)}")
