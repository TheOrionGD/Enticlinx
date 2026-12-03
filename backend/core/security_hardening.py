"""
Security Hardening Module for Enticlinx
Provides circuit breaker, retry logic, and security best practices.

Production-Ready Features:
  - Circuit breaker pattern for external services
  - Exponential backoff with jitter
  - Rate limiting integration
  - Comprehensive audit logging
"""

import asyncio
import structlog
import random
from datetime import datetime, timezone
from enum import Enum
from typing import Optional, TypeVar, Callable, Any

logger = structlog.get_logger()

T = TypeVar('T')


class CircuitState(Enum):
    """Circuit breaker states"""
    CLOSED = "closed"  # Normal operation
    OPEN = "open"      # Service failing, reject requests
    HALF_OPEN = "half_open"  # Testing if service recovered


class CircuitBreaker:
    """
    Circuit breaker pattern for external service resilience.
    
    Prevents cascading failures by stopping requests to failing services.
    Automatically recovers after a timeout.
    """
    
    def __init__(
        self,
        service_name: str,
        failure_threshold: int = 5,
        recovery_timeout: int = 60,
        expected_exception: type = Exception
    ):
        self.service_name = service_name
        self.failure_threshold = failure_threshold
        self.recovery_timeout = recovery_timeout
        self.expected_exception = expected_exception
        
        self.state = CircuitState.CLOSED
        self.failure_count = 0
        self.last_failure_time: Optional[datetime] = None
        self.success_count_in_half_open = 0
        self.required_successes = 3
    
    def call(self, func: Callable[..., T], *args, **kwargs) -> T:
        """Synchronous call through circuit breaker"""
        if self.state == CircuitState.OPEN:
            if self._should_attempt_reset():
                self.state = CircuitState.HALF_OPEN
                self.success_count_in_half_open = 0
                logger.info(
                    f"Circuit breaker {self.service_name} entering HALF_OPEN state",
                    service=self.service_name
                )
            else:
                raise Exception(f"Service {self.service_name} is temporarily unavailable (circuit open)")
        
        try:
            result = func(*args, **kwargs)
            self._on_success()
            return result
        except self.expected_exception as e:
            self._on_failure()
            raise
    
    async def call_async(self, func: Callable[..., T], *args, **kwargs) -> T:
        """Asynchronous call through circuit breaker"""
        if self.state == CircuitState.OPEN:
            if self._should_attempt_reset():
                self.state = CircuitState.HALF_OPEN
                self.success_count_in_half_open = 0
                logger.info(
                    f"Circuit breaker {self.service_name} entering HALF_OPEN state",
                    service=self.service_name
                )
            else:
                raise Exception(f"Service {self.service_name} is temporarily unavailable (circuit open)")
        
        try:
            result = await func(*args, **kwargs)
            self._on_success()
            return result
        except self.expected_exception as e:
            self._on_failure()
            raise
    
    def _on_success(self):
        """Handle successful call"""
        if self.state == CircuitState.HALF_OPEN:
            self.success_count_in_half_open += 1
            if self.success_count_in_half_open >= self.required_successes:
                self.state = CircuitState.CLOSED
                self.failure_count = 0
                logger.info(
                    f"Circuit breaker {self.service_name} closed (service recovered)",
                    service=self.service_name
                )
        elif self.state == CircuitState.CLOSED:
            self.failure_count = max(0, self.failure_count - 1)
    
    def _on_failure(self):
        """Handle failed call"""
        self.failure_count += 1
        self.last_failure_time = datetime.now(timezone.utc)
        
        if self.state == CircuitState.HALF_OPEN:
            self.state = CircuitState.OPEN
            logger.warning(
                f"Circuit breaker {self.service_name} reopened (half-open test failed)",
                service=self.service_name
            )
        elif self.failure_count >= self.failure_threshold:
            self.state = CircuitState.OPEN
            logger.warning(
                f"Circuit breaker {self.service_name} opened due to failures",
                service=self.service_name,
                failure_count=self.failure_count
            )
    
    def _should_attempt_reset(self) -> bool:
        """Check if enough time has passed to attempt recovery"""
        if self.last_failure_time is None:
            return True
        
        time_since_failure = (
            datetime.now(timezone.utc) - self.last_failure_time
        ).total_seconds()
        return time_since_failure >= self.recovery_timeout


async def retry_with_exponential_backoff(
    func: Callable[..., T],
    max_retries: int = 3,
    base_delay: float = 0.5,
    max_delay: float = 30.0,
    jitter: bool = True,
    *args,
    **kwargs
) -> T:
    """
    Retry an async function with exponential backoff and jitter.
    
    Args:
        func: Async function to call
        max_retries: Maximum number of retries
        base_delay: Initial delay in seconds
        max_delay: Maximum delay in seconds
        jitter: Add randomization to prevent thundering herd
        *args, **kwargs: Arguments to pass to func
    
    Returns:
        Result from successful call
    
    Raises:
        Exception: Last exception if all retries fail
    """
    last_exception = None
    
    for attempt in range(max_retries + 1):
        try:
            return await func(*args, **kwargs)
        except Exception as e:
            last_exception = e
            if attempt == max_retries:
                break
            
            # Calculate exponential backoff
            delay = min(base_delay * (2 ** attempt), max_delay)
            
            # Add jitter to prevent thundering herd
            if jitter:
                delay = delay * (0.5 + random.random())
            
            logger.warning(
                "Retry scheduled after failure",
                attempt=attempt + 1,
                max_retries=max_retries,
                delay_seconds=delay,
                error=str(e)
            )
            
            await asyncio.sleep(delay)
    
    logger.error(
        "All retries exhausted",
        max_retries=max_retries,
        final_error=str(last_exception)
    )
    raise last_exception




def sanitize_error_message(error: Exception, include_details: bool = False) -> str:
    """
    Create user-safe error messages without exposing internal details.
    
    Args:
        error: Exception to sanitize
        include_details: Include error details for logging (not exposed to client)
    
    Returns:
        User-safe error message
    """
    error_str = str(error)
    
    # Map internal errors to safe messages
    error_map = {
        "database": "Database error occurred",
        "timeout": "Request timed out",
        "connection": "Connection unavailable",
        "authentication": "Authentication failed",
        "authorization": "Not authorized",
    }
    
    error_lower = error_str.lower()
    for key, safe_msg in error_map.items():
        if key in error_lower:
            return safe_msg
    
    # Default safe message
    return "An error occurred. Please try again later."


# Global circuit breakers for external services
gemini_circuit_breaker = CircuitBreaker(
    "gemini_api",
    failure_threshold=3,
    recovery_timeout=60
)

redis_circuit_breaker = CircuitBreaker(
    "redis",
    failure_threshold=5,
    recovery_timeout=30
)

