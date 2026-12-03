"""
Rate Limiter Middleware for Enticlinx
Simplified in-memory rate limiting without Redis.
"""

import time
import asyncio
from typing import Dict, Tuple, Optional
from starlette.middleware.base import BaseHTTPMiddleware
from fastapi import Request, Response
import structlog

logger = structlog.get_logger()

# ─────────────────────────────────────────────────────────────────────────────
# In-Memory Rate Limiter
# ─────────────────────────────────────────────────────────────────────────────

class InMemoryRateLimiter:
    """
    In-memory rate limiter with bounded storage for safety.
    """
    
    def __init__(self, max_keys: int = 5000, max_requests_per_key: int = 500):
        self._requests: Dict[str, list] = {}
        self._max_keys = max_keys
        self._max_requests_per_key = max_requests_per_key
        self._enabled = True
        self._lock = asyncio.Lock()
    
    async def check(self, key: str, limit: int, window: int) -> Tuple[bool, int, int]:
        if not self._enabled:
            return True, 0, 0
        
        async with self._lock:
            now = time.time()
            window_start = now - window
            
            # Initialize or clean
            requests = self._requests.get(key, [])
            requests = [t for t in requests if t > window_start]
            
            # Bounded History Enforcement
            if len(requests) > self._max_requests_per_key:
                requests = requests[-self._max_requests_per_key:]
                
            current_count = len(requests)
            
            if current_count >= limit:
                oldest = min(requests) if requests else now
                return False, current_count, int(oldest + window)
            
            # Eviction Policy
            if len(self._requests) >= self._max_keys and key not in self._requests:
                it = iter(self._requests)
                first_key = next(it)
                del self._requests[first_key]
                
            requests.append(now)
            self._requests[key] = requests
            return True, current_count + 1, int(now + window)
    
    def disable(self):
        self._enabled = False
        logger.warning("Rate limiter DISABLED")
    
    def reset(self, key: str):
        if key in self._requests:
            del self._requests[key]

# ─────────────────────────────────────────────────────────────────────────────
# Singleton Instance
# ─────────────────────────────────────────────────────────────────────────────

_limiter: Optional[InMemoryRateLimiter] = None

def get_rate_limiter() -> InMemoryRateLimiter:
    global _limiter
    if _limiter is None:
        _limiter = InMemoryRateLimiter()
    return _limiter

async def get_rate_limiter_async() -> InMemoryRateLimiter:
    return get_rate_limiter()

async def ensure_rate_limiter_initialized():
    get_rate_limiter()

# ─────────────────────────────────────────────────────────────────────────────
# Middleware
# ─────────────────────────────────────────────────────────────────────────────

class RateLimiterMiddleware(BaseHTTPMiddleware):
    """
    FastAPI middleware for in-memory rate limiting.
    """
    
    def __init__(
        self,
        app,
        rate_limit: int = 200,
        time_window: int = 60,
        enabled: bool = True
    ):
        super().__init__(app)
        self.rate_limit = rate_limit
        self.time_window = time_window
        self.enabled = enabled
        self._limiter = get_rate_limiter()
    
    async def dispatch(self, request: Request, call_next):
        if request.url.path in ["/health", "/api/v1/health", "/api/health"]:
            return await call_next(request)
        
        if not self.enabled:
            return await call_next(request)
        
        client_ip = request.client.host if request.client else "unknown"
        key = f"rate_limit:{client_ip}"
        
        allowed, current, reset = await self._limiter.check(
            key, self.rate_limit, self.time_window
        )
        
        if not allowed:
            logger.warning(
                "Rate limit exceeded",
                client_ip=client_ip,
                current=current,
                limit=self.rate_limit
            )
            return Response(
                content=f'{{"error": "Rate limit exceeded", "retry_after": {reset}}}',
                status_code=429,
                headers={
                    "Retry-After": str(int(reset) - int(time.time())),
                    "X-RateLimit-Limit": str(self.rate_limit),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(reset)
                },
                media_type="application/json"
            )
        
        return await call_next(request)

# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

async def check_rate_limit(
    user_id: str,
    action: str,
    max_requests: int = 10,
    time_window_seconds: int = 60
) -> Tuple[bool, int, int]:
    limiter = get_rate_limiter()
    key = f"rate_limit:{action}:{user_id}"
    return await limiter.check(key, max_requests, time_window_seconds)

async def test_redis_connection() -> bool:
    # Always return True as Redis is no longer used
    return True

async def close_rate_limiter():
    global _limiter
    _limiter = None
