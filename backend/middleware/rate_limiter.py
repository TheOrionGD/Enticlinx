"""
Rate Limiter Middleware for EntityEase
Production-ready rate limiting with Redis fallback.

Features:
- Redis-based rate limiting
- In-memory fallback when Redis unavailable
- Graceful degradation (doesn't block system)
- Async-safe singleton with double-checked locking

SINGLETON PATTERN:
- Uses asyncio.Lock with double-checked locking for thread safety
- Ensures single initialization under concurrent load
"""

import time
import asyncio
from typing import Dict, Tuple, Optional
from collections import defaultdict
from starlette.middleware.base import BaseHTTPMiddleware
from fastapi import Request, Response
import structlog

logger = structlog.get_logger()

# ─────────────────────────────────────────────────────────────────────────────
# In-Memory Rate Limiter (Fallback)
# ─────────────────────────────────────────────────────────────────────────────

class InMemoryRateLimiter:
    """
    In-memory rate limiter for fallback when Redis is unavailable.
    
    WARNING: This is per-process and resets on restart.
    NOT suitable for multi-instance deployments without Redis.
    """
    
    def __init__(self):
        self._requests: Dict[str, list] = defaultdict(list)
        self._enabled = True
    
    def check(self, key: str, limit: int, window: int) -> Tuple[bool, int, int]:
        """
        Check if request should be allowed.
        
        Returns:
            (allowed, current_count, reset_timestamp)
        """
        if not self._enabled:
            return True, 0, 0
        
        now = time.time()
        window_start = now - window
        
        # Clean old entries
        self._requests[key] = [t for t in self._requests[key] if t > window_start]
        
        current_count = len(self._requests[key])
        
        if current_count >= limit:
            # Calculate reset time
            oldest_in_window = min(self._requests[key]) if self._requests[key] else now
            reset_timestamp = int(oldest_in_window + window)
            return False, current_count, reset_timestamp
        
        # Add this request
        self._requests[key].append(now)
        
        reset_timestamp = int(now + window)
        return True, current_count + 1, reset_timestamp
    
    def disable(self):
        """Disable rate limiting (for testing/maintenance)."""
        self._enabled = False
        logger.warning("In-memory rate limiter DISABLED")
    
    def reset(self, key: str):
        """Reset rate limit for a specific key."""
        if key in self._requests:
            del self._requests[key]


# ─────────────────────────────────────────────────────────────────────────────
# Redis Rate Limiter
# ─────────────────────────────────────────────────────────────────────────────

class RedisRateLimiter:
    """
    Redis-based rate limiter with timeout and retry safety.
    
    Features:
    - Configurable timeout for Redis operations
    - Graceful degradation on timeout
    - Connection health checking
    """
    
    # Timeout constants (in seconds)
    REDIS_TIMEOUT = 5.0  # Max time to wait for Redis operations
    CONNECTION_TIMEOUT = 10.0  # Max time to establish connection
    
    def __init__(self, redis_uri: str):
        self._redis_uri = redis_uri
        self._client = None
        self._connected = False
        self._connect()
    
    def _connect(self):
        """Establish Redis connection with timeout."""
        try:
            import redis.asyncio as redis
            # Create client with connection timeout
            self._client = redis.from_url(
                self._redis_uri,
                socket_connect_timeout=self.CONNECTION_TIMEOUT,
                socket_timeout=self.REDIS_TIMEOUT
            )
            self._connected = True
            logger.info("Redis rate limiter connected", uri_prefix=self._redis_uri.split("@")[0] + "@...")
        except Exception as e:
            logger.warning(f"Failed to connect to Redis: {e}")
            self._client = None
            self._connected = False
    
    async def check(self, key: str, limit: int, window: int) -> Tuple[bool, int, int]:
        """
        Check rate limit using Redis with timeout safety.
        
        If Redis operation times out, signals fallback is needed.
        Never blocks indefinitely.
        """
        if not self._connected or self._client is None:
            return None  # Signal fallback needed
        
        try:
            pipe = self._client.pipeline()
            now = time.time()
            
            # Add request
            pipe.incr(key)
            pipe.expire(key, window)
            
            # Execute with timeout
            results = await asyncio.wait_for(
                pipe.execute(),
                timeout=self.REDIS_TIMEOUT
            )
            current = results[0]
            
            if current > limit:
                ttl = await asyncio.wait_for(
                    self._client.ttl(key),
                    timeout=self.REDIS_TIMEOUT
                )
                reset_timestamp = int(now + ttl) if ttl > 0 else int(now + window)
                return False, current, reset_timestamp
            
            return True, current, int(now + window)
            
        except asyncio.TimeoutError:
            logger.warning(
                "Redis rate limit check timed out - falling back to in-memory",
                timeout_seconds=self.REDIS_TIMEOUT,
                key=key
            )
            return None  # Signal fallback needed
        except Exception as e:
            logger.warning(
                "Redis rate limit check failed - falling back to in-memory",
                error=str(e)[:100]
            )
            return None  # Signal fallback needed
    
    async def close(self):
        """Close Redis connection."""
        if self._client:
            try:
                await asyncio.wait_for(
                    self._client.close(),
                    timeout=2.0
                )
            except asyncio.TimeoutError:
                logger.warning("Redis close timed out")
            except Exception as e:
                logger.warning(f"Redis close error: {e}")


# ─────────────────────────────────────────────────────────────────────────────
# Composite Rate Limiter
# ─────────────────────────────────────────────────────────────────────────────

class CompositeRateLimiter:
    """
    Production rate limiter with automatic failover.
    
    Strategy:
    1. Try Redis first (distributed rate limiting)
    2. Fall back to in-memory (single-instance)
    3. If in-memory also fails, allow request with warning
    """
    
    def __init__(self, redis_uri: str):
        self._redis_limiter = RedisRateLimiter(redis_uri)
        self._memory_limiter = InMemoryRateLimiter()
        self._redis_available = True
        self._failure_count = 0
        self._max_failures_before_disable = 5
    
    async def check(self, key: str, limit: int, window: int) -> Tuple[bool, int, int]:
        """
        Check rate limit with automatic fallback.
        
        Returns:
            (allowed, current_count, reset_timestamp)
        """
        # Try Redis first
        if self._redis_available:
            result = await self._redis_limiter.check(key, limit, window)
            if result is not None:
                allowed, count, reset = result
                if allowed:
                    self._failure_count = 0  # Reset failure count on success
                return allowed, count, reset
            
            # Redis check failed, increment failure count
            self._failure_count += 1
            if self._failure_count >= self._max_failures_before_disable:
                # FIX: Non-blocking logging using asyncio.to_thread
                await asyncio.to_thread(
                    logger.warning,
                    f"Redis rate limiter disabled after {self._failure_count} failures"
                )
                self._redis_available = False
        
        # Fall back to in-memory
        # FIX: Non-blocking logging using asyncio.to_thread
        await asyncio.to_thread(logger.info, f"Using in-memory rate limiter fallback for key: {key}")
        return self._memory_limiter.check(key, limit, window)
    
    async def close(self):
        """Cleanup resources."""
        await self._redis_limiter.close()


# ─────────────────────────────────────────────────────────────────────────────
# Middleware (async-safe singleton with double-checked locking)
# ─────────────────────────────────────────────────────────────────────────────

# Global limiter instance
_limiter: Optional[CompositeRateLimiter] = None
_limiter_lock: asyncio.Lock = asyncio.Lock()


async def get_rate_limiter_async(redis_uri: str = None) -> CompositeRateLimiter:
    """
    Get or create the global rate limiter with async-safe double-checked locking.
    
    Pattern:
    1. Fast path: return existing instance without lock
    2. Slow path: acquire lock and double-check before creating
    """
    global _limiter
    
    # Fast path: return existing instance without lock
    if _limiter is not None:
        return _limiter
    
    # Slow path: acquire lock and double-check
    async with _limiter_lock:
        # Double-check after acquiring lock
        if _limiter is None:
            if redis_uri is None:
                from core.config import settings
                redis_uri = settings.REDIS_URI
            _limiter = CompositeRateLimiter(redis_uri)
            # FIX: Non-blocking logging using asyncio.to_thread
            await asyncio.to_thread(
                logger.info,
                "Rate limiter singleton created",
                instance_id=id(_limiter),
                redis_uri_prefix=redis_uri.split("@")[0] + "@..." if "@" in redis_uri else "local"
            )
    
    return _limiter


def get_rate_limiter(redis_uri: str = None) -> CompositeRateLimiter:
    """
    Synchronous wrapper for backward compatibility.
    Returns the singleton instance (should be initialized via get_rate_limiter_async).
    """
    global _limiter
    if _limiter is None:
        logger.warning(
            "Synchronous get_rate_limiter() called before async initialization. "
            "Rate limiter may not be available. Use get_rate_limiter_async() for proper initialization."
        )
    return _limiter


async def ensure_rate_limiter_initialized(redis_uri: str = None):
    """Ensure rate limiter is initialized. Call at app startup."""
    global _limiter
    if _limiter is None:
        await get_rate_limiter_async(redis_uri)


class RateLimiterMiddleware(BaseHTTPMiddleware):
    """
    FastAPI middleware for rate limiting.
    
    Uses Redis with in-memory fallback.
    Never blocks the entire system.
    Uses async-safe singleton.
    """
    
    def __init__(
        self,
        app,
        rate_limit: int = 100,
        time_window: int = 60,
        enabled: bool = True
    ):
        super().__init__(app)
        self.rate_limit = rate_limit
        self.time_window = time_window
        self.enabled = enabled
        self._limiter = None
    
    async def _get_limiter(self) -> CompositeRateLimiter:
        """Lazy initialization of rate limiter with async-safe singleton."""
        if self._limiter is None:
            self._limiter = await get_rate_limiter_async()
        return self._limiter
    
    async def dispatch(self, request: Request, call_next):
        """Process request with rate limiting."""
        # Skip rate limiting for health checks
        if request.url.path in ["/health", "/api/v1/health", "/api/health"]:
            return await call_next(request)
        
        if not self.enabled:
            return await call_next(request)
        
        client_ip = request.client.host if request.client else "unknown"
        key = f"rate_limit:{client_ip}"
        
        try:
            limiter = await self._get_limiter()
            allowed, current, reset = await limiter.check(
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
                        "Retry-After": str(reset - int(time.time())),
                        "X-RateLimit-Limit": str(self.rate_limit),
                        "X-RateLimit-Remaining": "0",
                        "X-RateLimit-Reset": str(reset)
                    },
                    media_type="application/json"
                )
            
        except Exception as e:
            # NEVER block the system due to rate limiter failure
            logger.error(
                "Rate limiter error (allowing request)",
                error=str(e),
                client_ip=client_ip
            )
        
        response = await call_next(request)
        return response


# ─────────────────────────────────────────────────────────────────────────────
# Service-level rate limiting (for specific endpoints)
# ─────────────────────────────────────────────────────────────────────────────

async def check_rate_limit(
    user_id: str,
    action: str,
    max_requests: int = 10,
    time_window_seconds: int = 60
) -> Tuple[bool, int, int]:
    """
    Check rate limit for a specific user action using async-safe singleton.
    
    Args:
        user_id: User identifier
        action: Action being rate limited (e.g., "extraction", "chat")
        max_requests: Maximum requests allowed
        time_window_seconds: Time window in seconds
        
    Returns:
        (allowed, current_count, reset_timestamp)
    """
    limiter = await get_rate_limiter_async()
    key = f"rate_limit:{action}:{user_id}"
    
    return await limiter.check(key, max_requests, time_window_seconds)


async def close_rate_limiter():
    """Cleanup rate limiter resources."""
    global _limiter
    if _limiter:
        await _limiter.close()
        _limiter = None
        logger.info("Rate limiter closed")
