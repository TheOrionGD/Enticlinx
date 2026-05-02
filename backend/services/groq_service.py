"""
Groq Service for EntityEase
Fast LLM integration for conversational chat.
"""

import asyncio
from typing import List, Dict, Any, Optional
import structlog
from groq import Groq, AsyncGroq
from core.config import settings

logger = structlog.get_logger()

class GroqClient:
    """
    Production-ready Groq client for fast chat completions.
    """
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.client = AsyncGroq(api_key=api_key)
        self.model = settings.GROQ_MODEL
        
    @property
    def is_available(self) -> bool:
        return bool(self.api_key)

    async def generate_chat_response(
        self, 
        message: str, 
        history: str = "",
        system_prompt: str = ""
    ) -> str:
        """
        Generate chat response using Groq.
        """
        if not self.is_available:
            raise Exception("Groq API key not configured")

        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        
        # In a real app, we'd parse the history string into message objects
        # For simplicity, we'll append the history to the user message if it exists
        full_user_content = f"History:\n{history}\n\nUser: {message}" if history else message
        messages.append({"role": "user", "content": full_user_content})

        try:
            response = await self.client.chat.completions.create(
                model=self.model,
                messages=messages,
                temperature=0.7,
                max_tokens=1024
            )
            return response.choices[0].message.content
        except Exception as e:
            logger.error("Groq chat generation failed", error=str(e))
            raise

# Singleton instance
_groq_client = None

def get_groq_client() -> Optional[GroqClient]:
    """Get or create Groq client."""
    global _groq_client
    if _groq_client is None and settings.GROQ_API_KEY:
        _groq_client = GroqClient(settings.GROQ_API_KEY)
    return _groq_client
