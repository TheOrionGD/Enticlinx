"""
Chat Routes for Enticlinx
REST endpoint for conversational AI chat.
"""

from fastapi import APIRouter, Depends, HTTPException  # type: ignore
from pydantic import BaseModel, Field  # type: ignore
from typing import Optional, Dict, Any
from core.response import SuccessResponse  # type: ignore
from core.roles import Role
from middleware.auth_middleware import get_current_user, require_permission  # type: ignore
import structlog  # type: ignore
from services.ai_chat_service import ai_chat_service, ValidationError, AIChatServiceError  # type: ignore

logger = structlog.get_logger()
router = APIRouter(tags=["Chat"])


class ChatRequest(BaseModel):
    """Request model for chat endpoint."""
    message: str = Field(..., min_length=1, max_length=5000, description="Chat message")
    context: Optional[Dict[str, Any]] = Field(
        default=None, 
        description="Optional context (clinical note, symptoms, etc.)"
    )


class ChatResponse(BaseModel):
    """Response model for chat endpoint."""
    reply: str
    icd_suggestions: list
    conversation_id: str
    usage: Dict[str, Any] = Field(default_factory=dict)
    metadata: Dict[str, Any]

    model_config = {
        "extra": "ignore"
    }


@router.post("", response_model=SuccessResponse[ChatResponse])
async def chat(request: ChatRequest, user: dict = Depends(require_permission("chat.use"))):
    """
    Process a conversational AI chat message.
    
    This endpoint provides conversational AI assistance for clinicians,
    integrating with Gemini for intelligent responses.
    
    Features:
    - Medical context-aware responses
    - ICD code suggestions
    - Conversation history tracking
    - Graceful fallback when AI unavailable
    
    Args:
        request: Chat request with message and optional context
        user: Authenticated user from JWT token
        
    Returns:
        AI response with suggestions and metadata
    """
    # Use MongoDB _id for consistent conversation history across REST and WS
    user_id = str(user.get("_id", "anonymous"))
    
    try:
        logger.info(
            "Routing request to Clinical Assistant",
            user_id=user_id,
            user_role=user.get("role"),
            message_length=len(request.message)
        )
        
        # Call the Clinical Assistant Service
        from services.clinical_assistant_service import clinical_assistant
        response_data = await clinical_assistant.process_query(
            message=request.message,
            user=user,
            context=request.context
        )
        
        # Format for ChatResponse
        formatted_response = {
            "reply": response_data["reply"],
            "icd_suggestions": response_data["icd_suggestions"],
            "conversation_id": user_id,
            "metadata": response_data["metadata"]
        }
        
        logger.info(
            "Assistant response generated successfully",
            user_id=user_id,
            provider=response_data.get("provider")
        )
        
        return SuccessResponse(
            data=ChatResponse(**formatted_response),
            message="Assistant response generated"
        )
        
    except ValidationError as e:
        logger.warning(
            "Chat validation error",
            user_id=user_id,
            error=str(e)
        )
        raise HTTPException(status_code=400, detail=f"Invalid request: {str(e)}")
        
    except AIChatServiceError as e:
        logger.error(
            "AI chat service error",
            user_id=user_id,
            error=str(e)
        )
        raise HTTPException(
            status_code=503, 
            detail=f"AI service temporarily unavailable: {str(e)}"
        )
        
    except Exception as e:
        logger.exception(
            "Chat failure - unexpected error",
            user_id=user_id,
            error=str(e),
            error_type=type(e).__name__
        )
        raise HTTPException(
            status_code=500, 
            detail=f"Chat failed: {str(e)}"
        )


@router.delete("/{user_id}")
async def clear_conversation(
    user_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Clear conversation history for a specific user.
    
    Args:
        user_id: User ID to clear conversation for
        current_user: Authenticated user
        
    Returns:
        Success response
    """
    # Users can only clear their own conversation (unless admin)
    current_uid = str(current_user.get("_id"))
    is_admin = current_user.get("role") == Role.ADMIN.value
    
    if current_uid != user_id and not is_admin:
        raise HTTPException(
            status_code=403,
            detail="Cannot clear another user's conversation"
        )
    
    ai_chat_service.clear_conversation(user_id)
    
    return SuccessResponse(
        data={"conversation_id": user_id, "cleared": True},
        message="Conversation cleared"
    )


@router.get("/{user_id}/summary")
async def get_conversation_summary(
    user_id: str,
    current_user: dict = Depends(get_current_user)
):
    """
    Get summary of user's conversation history.
    
    Args:
        user_id: User ID to get summary for
        current_user: Authenticated user
        
    Returns:
        Conversation summary
    """
    # Users can only view their own summary (unless admin)
    current_uid = str(current_user.get("_id"))
    is_admin = current_user.get("role") == Role.ADMIN.value
    
    if current_uid != user_id and not is_admin:
        raise HTTPException(
            status_code=403,
            detail="Cannot view another user's conversation"
        )
    
    summary = ai_chat_service.get_conversation_summary(user_id)
    
    return SuccessResponse(
        data=summary,
        message="Conversation summary retrieved"
    )
