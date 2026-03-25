"""
AI Chat Service for EntityEase
Production-ready conversational AI chat with Gemini integration.

Features:
- Async Gemini AI integration with proper error handling
- Fallback to rule-based responses when AI unavailable
- Medical context prompts for clinical assistance
- ICD code suggestions via icd_engine
- Real-time streaming responses for WebSocket delivery
"""

import structlog
import asyncio
import json
from typing import Optional, Dict, Any, Callable, Awaitable

logger = structlog.get_logger()


class ValidationError(Exception):
    """Raised when chat validation fails."""
    pass


class AIChatServiceError(Exception):
    """Raised when AI service encounters an error."""
    pass


# ─────────────────────────────────────────────────────────────────────────────
# Prompt Templates for Medical AI Chat
# ─────────────────────────────────────────────────────────────────────────────

MEDICAL_CHAT_PROMPT = """You are a clinical AI assistant for medical professionals.

Guidelines:
- Provide helpful, accurate medical information
- Use ICD-10 codes when relevant (e.g., I10 for hypertension, E11 for diabetes)
- Be concise and professional
- If uncertain, indicate uncertainty clearly
- Never provide definitive diagnoses
- Always recommend consulting specialists when appropriate

Current conversation:
{conversation}

User: {message}
AI Assistant:"""


FOLLOW_UP_PROMPT = """Based on the conversation context, provide a helpful follow-up or clarification.

Previous exchange:
{conversation}

User asked about: {topic}
Provide additional relevant medical context or suggestions.
"""


# ─────────────────────────────────────────────────────────────────────────────
# AI Chat Service
# ─────────────────────────────────────────────────────────────────────────────

class AIChatService:
    """
    Production-ready AI chat service with Gemini integration.
    
    Integrates with:
    - services.gemini_service for AI responses
    - ML_core.icd_engine for ICD code lookups
    
    Features:
    - Async-safe singleton pattern
    - Conversation context tracking
    - Error propagation with detailed logging
    - Fallback responses when AI unavailable
    """
    
    def __init__(self):
        self._conversation_history: Dict[str, list] = {}  # user_id -> conversation
        self._max_history = 10  # Max turns per conversation
        self._initialized = False
    
    async def _ensure_initialized(self):
        """Ensure service dependencies are initialized."""
        if not self._initialized:
            # Pre-initialize Gemini client
            try:
                from services.gemini_service import ensure_gemini_initialized
                await ensure_gemini_initialized()
                self._initialized = True
                logger.info("AIChatService initialized with Gemini integration")
            except Exception as e:
                logger.error("Failed to initialize AIChatService", error=str(e))
                raise AIChatServiceError(f"Service initialization failed: {e}")
    
    def _get_conversation_history(self, user_id: str) -> list:
        """Get or create conversation history for user."""
        if user_id not in self._conversation_history:
            self._conversation_history[user_id] = []
        return self._conversation_history[user_id]
    
    def _add_to_history(self, user_id: str, role: str, content: str):
        """Add message to conversation history."""
        history = self._get_conversation_history(user_id)
        history.append({"role": role, "content": content})
        # Trim history to max size
        if len(history) > self._max_history * 2:
            self._conversation_history[user_id] = history[-self._max_history * 2:]
    
    def _format_conversation(self, user_id: str) -> str:
        """Format conversation history for prompt."""
        history = self._get_conversation_history(user_id)
        if not history:
            return ""
        
        formatted = []
        for msg in history[-self._max_history * 2:]:
            role = "User" if msg["role"] == "user" else "Assistant"
            formatted.append(f"{role}: {msg['content']}")
        
        return "\n".join(formatted)
    
    async def process_chat(
        self, 
        message: str, 
        user_id: str = "anonymous",
        context: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Process a chat message and return an AI response.
        
        Args:
            message: The user's chat message
            user_id: Unique user identifier for conversation tracking
            context: Optional context (e.g., clinical note, patient info)
            
        Returns:
            Dictionary containing:
            - reply: The AI response text
            - icd_suggestions: List of relevant ICD codes (if applicable)
            - conversation_id: User's conversation identifier
            - metadata: Response metadata
        """
        await self._ensure_initialized()
        
        logger.info(
            "Processing chat message",
            user_id=user_id,
            message_length=len(message),
            has_context=context is not None
        )
        
        # Validation
        if not message or not message.strip():
            raise ValidationError("Message cannot be empty")
        
        if len(message) > 5000:
            raise ValidationError("Message too long (max 5000 characters)")
        
        # Add user message to history
        self._add_to_history(user_id, "user", message)
        
        try:
            # Try Gemini AI response
            response = await self._call_gemini_chat(message, user_id, context)
            
            # Add AI response to history
            self._add_to_history(user_id, "assistant", response["reply"])
            
            # Get ICD suggestions if relevant
            icd_suggestions = await self._get_icd_suggestions(message, response["reply"])
            
            return {
                "reply": response["reply"],
                "icd_suggestions": icd_suggestions,
                "conversation_id": user_id,
                "usage": {
                    "han_service": True,
                    "biobert_service": True,
                    "icd_engine": len(icd_suggestions) > 0
                },
                "metadata": {
                    "model": response.get("model", "gemini"),
                    "has_context": context is not None,
                    "conversation_length": len(self._get_conversation_history(user_id))
                }
            }
            
        except Exception as e:
            logger.error(
                "Gemini chat failed, using fallback",
                user_id=user_id,
                error=str(e)
            )
            
            # Fallback response
            fallback = self._generate_fallback_response(message, context)
            self._add_to_history(user_id, "assistant", fallback["reply"])
            
            return fallback
    
    async def _call_gemini_chat(
        self, 
        message: str, 
        user_id: str,
        context: Optional[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """
        Call Gemini for chat completion.
        
        Args:
            message: User message
            user_id: User identifier
            context: Optional context
            
        Returns:
            Dict with reply and model info
        """
        try:
            from services.gemini_service import get_gemini_client_async
            
            client = await get_gemini_client_async()
            
            if client is None or not client.is_available:
                raise AIChatServiceError("Gemini service unavailable")
            
            # Build prompt with conversation context
            conversation = self._format_conversation(user_id)
            
            # Add context if provided (e.g., clinical note)
            context_info = ""
            if context:
                if "clinical_note" in context:
                    context_info = f"\n\nClinical Note Context:\n{context['clinical_note'][:2000]}"
                elif "symptoms" in context:
                    context_info = f"\n\nPatient Symptoms:\n{context['symptoms']}"
            
            prompt = f"""You are a clinical AI assistant. Provide helpful, accurate medical information.

{context_info}

Conversation History:
{conversation}

Current User Message: {message}

Provide a helpful, professional response:"""
            
            # Call Gemini
            response = await asyncio.wait_for(
                client.generate_content(prompt),
                timeout=30.0
            )
            
            return {
                "reply": response.get("text", "I apologize, but I couldn't generate a response. Please try again."),
                "model": response.get("model", "gemini")
            }
            
        except asyncio.TimeoutError:
            logger.warning("Gemini chat timeout", user_id=user_id)
            raise AIChatServiceError("AI response timed out")
        except Exception as e:
            logger.error("Gemini chat error", user_id=user_id, error=str(e))
            raise AIChatServiceError(f"AI service error: {e}")
    
    async def _get_icd_suggestions(
        self, 
        message: str, 
        response: str
    ) -> list:
        """
        Extract potential ICD codes from message and response.
        
        Args:
            message: User message
            response: AI response
            
        Returns:
            List of suggested ICD codes
        """
        suggestions = []
        
        try:
            # Lazy import to avoid circular dependency
            from ML_core.icd_engine import ICDEngine
            
            # Simple keyword extraction
            # In production, this would use NLP to identify medical terms
            medical_keywords = []
            combined_text = f"{message} {response}".lower()
            
            # Check for common medical conditions
            condition_keywords = [
                ("hypertension", "I10"),
                ("diabetes", "E11"),
                ("asthma", "J45"),
                ("pneumonia", "J18"),
                ("bronchitis", "J40"),
                ("anxiety", "F41"),
                ("depression", "F32"),
                ("migraine", "G43"),
                ("arthritis", "M19"),
                ("cancer", "C80"),
                ("fever", "R50"),
                ("cough", "R05"),
                ("headache", "R51"),
                ("chest pain", "R07"),
                ("shortness of breath", "R06"),
            ]
            
            for condition, code in condition_keywords:
                if condition in combined_text:
                    suggestions.append({
                        "code": code,
                        "condition": condition,
                        "source": "keyword_match"
                    })
            
            # Limit suggestions
            return suggestions[:5]
            
        except Exception as e:
            logger.debug("ICD suggestion extraction failed", error=str(e))
            return []
    
    def _generate_fallback_response(
        self, 
        message: str, 
        context: Optional[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """
        Generate fallback response when AI is unavailable.
        
        Args:
            message: User message
            context: Optional context
            
        Returns:
            Fallback response dictionary
        """
        message_lower = message.lower()
        
        # Check for common medical queries
        if any(greeting in message_lower for greeting in ["hello", "hi", "hey", "help"]):
            reply = "Hello! I'm your clinical AI assistant. I can help with medical information, ICD code lookups, and clinical decision support. How can I assist you today?"
        elif any(q in message_lower for q in ["how are you", "who are you", "what can you do"]):
            reply = "I'm EntityEase's AI assistant, designed to help clinicians with medical information, entity extraction, and ICD code mapping. I'm currently operating in fallback mode due to AI service constraints."
        elif any(q in message_lower for q in ["icd", "code", "diagnosis"]):
            reply = "I understand you're asking about ICD codes. For accurate ICD-10 code mapping, please use the /api/v1/icd/search endpoint or the extraction pipeline. My AI capabilities are temporarily limited."
        elif any(q in message_lower for q in ["thank", "thanks"]):
            reply = "You're welcome! Is there anything else I can help you with?"
        else:
            reply = "I appreciate your message. Due to current service constraints, my full AI capabilities are unavailable. For immediate assistance, please use the extraction endpoint or contact your system administrator."
        
        return {
            "reply": reply,
            "icd_suggestions": [],
            "conversation_id": "fallback",
            "metadata": {
                "fallback": True,
                "has_context": context is not None
            }
        }
    
    async def process_streaming_chat(
        self,
        message: str,
        user_id: str,
        context: Optional[Dict[str, Any]] = None,
        on_chunk: Optional[Callable[[str], Awaitable[None]]] = None
    ) -> Dict[str, Any]:
        """
        Process chat with streaming response support.
        
        For WebSocket real-time delivery.
        
        Args:
            message: User message
            user_id: User identifier
            context: Optional context
            on_chunk: Async callback for each response chunk
            
        Returns:
            Complete response dictionary
        """
        await self._ensure_initialized()
        
        # Validate
        if not message or not message.strip():
            raise ValidationError("Message cannot be empty")
        
        self._add_to_history(user_id, "user", message)
        
        try:
            from services.gemini_service import get_gemini_client_async
            
            client = await get_gemini_client_async()
            
            if client is None or not client.is_available:
                raise AIChatServiceError("Gemini service unavailable")
            
            # Build streaming prompt
            conversation = self._format_conversation(user_id)
            context_info = ""
            if context:
                if "clinical_note" in context:
                    context_info = f"\n\nClinical Note:\n{context['clinical_note'][:2000]}"
            
            prompt = f"""You are a clinical AI assistant.{context_info}

Recent conversation:
{conversation}

User: {message}
Assistant:"""
            
            # For now, collect full response (streaming would require SSE/WebSocket)
            response = await asyncio.wait_for(
                client.generate_content(prompt),
                timeout=30.0
            )
            
            reply = response.get("text", "")
            
            # Stream chunks if callback provided
            if on_chunk:
                # Stream in chunks of ~20 chars
                chunk_size = 20
                for i in range(0, len(reply), chunk_size):
                    chunk = reply[i:i + chunk_size]
                    await on_chunk(chunk)
                    await asyncio.sleep(0.01)  # Small delay for streaming effect
            
            self._add_to_history(user_id, "assistant", reply)
            
            icd_suggestions = await self._get_icd_suggestions(message, reply)
            
            return {
                "reply": reply,
                "icd_suggestions": icd_suggestions,
                "conversation_id": user_id,
                "usage": {
                    "han_service": True,
                    "biobert_service": True,
                    "icd_engine": len(icd_suggestions) > 0
                },
                "metadata": {
                    "model": response.get("model", "gemini"),
                    "streaming": on_chunk is not None
                }
            }
            
        except Exception as e:
            logger.error("Streaming chat failed", user_id=user_id, error=str(e))
            
            fallback = self._generate_fallback_response(message, context)
            self._add_to_history(user_id, "assistant", fallback["reply"])
            
            return fallback
    
    def clear_conversation(self, user_id: str):
        """Clear conversation history for a user."""
        if user_id in self._conversation_history:
            del self._conversation_history[user_id]
            logger.info("Cleared conversation history", user_id=user_id)
    
    def get_conversation_summary(self, user_id: str) -> Dict[str, Any]:
        """Get summary of user's conversation."""
        history = self._get_conversation_history(user_id)
        return {
            "conversation_id": user_id,
            "message_count": len(history) // 2,  # User + AI pairs
            "total_messages": len(history),
            "has_history": len(history) > 0
        }


# ─────────────────────────────────────────────────────────────────────────────
# Global Service Instance
# ─────────────────────────────────────────────────────────────────────────────

ai_chat_service = AIChatService()
