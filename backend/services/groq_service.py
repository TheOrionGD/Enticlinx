"""
Groq Service for EntityEase
Fast LLM integration for conversational chat.
"""

import asyncio
import random
from typing import List, Dict, Any, Optional
import structlog
from groq import AsyncGroq
from core.config import settings

logger = structlog.get_logger()

class GroqClient:
    """
    Production-ready Groq client for fast chat completions.
    """
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.client = AsyncGroq(api_key=api_key)
        self.model = settings.GROQ_MODEL or "llama3-70b-8192"
        
    @property
    def is_available(self) -> bool:
        return bool(self.api_key)

    async def generate_chat_response(
        self, 
        message: str, 
        history: str = "",
        system_prompt: str = "",
        max_retries: int = 3
    ) -> str:
        """
        Generate chat response using Groq with exponential backoff.
        """
        if not self.is_available:
            raise Exception("Groq API key not configured")

        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        
        # Format conversation history if provided
        if history:
            # Note: This expects a pre-formatted history string. 
            # In clinical_assistant_service, we'll format it properly.
            full_user_content = f"History:\n{history}\n\nUser: {message}"
        else:
            full_user_content = message
            
        messages.append({"role": "user", "content": full_user_content})

        base_delay = 1.0
        for attempt in range(max_retries):
            try:
                logger.info("Calling Groq API", model=self.model, attempt=attempt + 1)
                
                response = await asyncio.wait_for(
                    self.client.chat.completions.create(
                        model=self.model,
                        messages=messages,
                        temperature=0.7,
                        max_tokens=2048
                    ),
                    timeout=30.0
                )
                return response.choices[0].message.content
                
            except asyncio.TimeoutError:
                logger.warning(f"Groq timeout with model {self.model}")
                if attempt == max_retries - 1:
                    raise
                
            except Exception as e:
                error_str = str(e).lower()
                is_retryable = any(x in error_str for x in [
                    "rate_limit", "429", "timeout", "500", "502", "503", "504", 
                    "server error", "internal error", "unavailable", "overloaded"
                ])
                
                if not is_retryable or attempt == max_retries - 1:
                    logger.error("Groq chat generation failed", error=str(e), retryable=is_retryable)
                    raise
                
                delay = base_delay * (2 ** attempt) + random.uniform(0, 1)
                logger.warning(f"Groq retryable error, backing off {delay:.2f}s", error=error_str[:100])
                await asyncio.sleep(delay)

        raise Exception("Groq failed after all retries")

    async def check_health(self) -> str:
        """Check Groq service health."""
        if not self.is_available:
            return "unavailable (not configured)"
        try:
            # Simple minimal call to check health
            await asyncio.wait_for(
                self.client.chat.completions.create(
                    model=self.model,
                    messages=[{"role": "user", "content": "ping"}],
                    max_tokens=5
                ),
                timeout=5.0
            )
            return "healthy"
        except Exception as e:
            return f"unhealthy: {str(e)[:100]}"

# Singleton instance
_groq_client: Optional[GroqClient] = None

def get_groq_client() -> Optional[GroqClient]:
    """Get or create Groq client."""
    global _groq_client
    if _groq_client is None and settings.GROQ_API_KEY:
        _groq_client = GroqClient(settings.GROQ_API_KEY)
    return _groq_client
