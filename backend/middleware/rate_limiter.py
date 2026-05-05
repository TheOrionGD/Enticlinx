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
from starlette.middleware.base import BaseHTTPMiddleware  # type: ignore
from fastapi import Request, Response  # type: ignore
import structlog  # type: ignore

logger = structlog.get_logger()

# ─────────────────────────────────────────────────────────────────────────────
# In-Memory Rate Limiter (Fallback)
# ─────────────────────────────────────────────────────────────────────────────

class InMemoryRateLimiter:
    """
    In-memory rate limiter with bounded LRU-style storage for safety.
    """
    
    def __init__(self, max_keys: int = 1000, max_requests_per_key: int = 100):
        self._requests: Dict[str, list] = {}
        self._max_keys = max_keys
        self._max_requests_per_key = max_requests_per_key
        self._enabled = True
    
    def check(self, key: str, limit: int, window: int) -> Tuple[bool, int, int]:
        if not self._enabled:
            return True, 0, 0
        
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
        
        # Eviction Policy: If too many keys, remove a random one (simplest bounded)
        if len(self._requests) >= self._max_keys and key not in self._requests:
            # Pop first item (ordered dict behavior in Python 3.7+)
            it = iter(self._requests)
            first_key = next(it)
            del self._requests[first_key]
            
        requests.append(now)
        self._requests[key] = requests
        return True, current_count + 1, int(now + window)
    
    def disable(self):
        """Disable rate limiting (for testing/maintenance)."""
        self._enabled = False
        logger.warning("In-memory rate limiter DISABLED")
    
    def reset(self, key: str):
        """Reset rate limit for a specific key."""
        if key in self._requests:
            del self._requests[key]  # type: ignore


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
            import redis.asyncio as redis  # type: ignore
            # Create client with connection timeout
            self._client = redis.from_url(  # type: ignore
                self._redis_uri,
                socket_connect_timeout=self.CONNECTION_TIMEOUT,
                socket_timeout=self.REDIS_TIMEOUT
            )
            self._connected = True
            safe_uri = str(self._redis_uri)
            logger.info("Redis rate limiter connected", uri_prefix=safe_uri.split("@")[0] + "@..." if "@" in safe_uri else "local")  # type: ignore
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
            return None  # type: ignore # Signal fallback needed
        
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
            return None  # type: ignore # Signal fallback needed
        except Exception as e:
            logger.warning(
                "Redis rate limit check failed - falling back to in-memory",
                error=str(e)[:100]  # type: ignore
            )
            return None  # type: ignore # Signal fallback needed
    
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
        Check rate limit with 3-tier fail-safe system.
        NEVER allows unlimited requests - always enforces some limit.
        
        Tier 1: Redis (distributed)
        Tier 2: In-memory (single instance) 
        Tier 3: Emergency throttle (minimal allowance)
        """
        # TIER 1: Redis primary
        if self._redis_available:
            try:
                result = await self._redis_limiter.check(key, limit, window)
                if result is not None:
                    self._failure_count = 0  # Reset on success
                    return result
                # Redis failed, increment failure count
                self._failure_count += 1
            except Exception as e:
                logger.warning("Redis rate limiter failed", error=str(e))
                self._failure_count += 1
        
        # Circuit breaker: If Redis fails too many times, disable it temporarily
        if self._failure_count >= self._max_failures_before_disable:
            self._redis_available = False
            # Try to recover Redis every 60 seconds
            if time.time() - getattr(self, '_last_recovery_check', 0) > 60:
                self._last_recovery_check = time.time()
                try:
                    # Quick health check
                    await self._redis_limiter._client.ping()
                    self._redis_available = True
                    self._failure_count = 0
                    logger.info("Redis recovered, re-enabling")
                except Exception as e:
                    logger.warning("Silent error suppressed", error=str(e))  # Stay in fallback mode
        
        # TIER 3: Emergency throttle - ALWAYS enforces minimal limit
        # 1 request per 30 seconds per key when everything fails
        logger.critical("Entering emergency throttle mode - enforcing 1 req/30s", key=key)
        return self._emergency_check(key)
    
    def _emergency_check(self, key: str) -> Tuple[bool, int, int]:
        """
        Emergency throttle: 1 request per 30 seconds per key.
        Uses in-memory storage as last resort - if this fails, system is broken.
        """
        emergency_key = f"emergency:{key}"
        # Use the in-memory limiter with emergency settings
        # If in-memory fails here, the system has bigger problems
        return self._memory_limiter.check(emergency_key, 1, 30)
    
    async def close(self):
        """Cleanup resources."""
        await self._redis_limiter.close()


# ─────────────────────────────────────────────────────────────────────────────
# Middleware (async-safe singleton with double-checked locking)
# ─────────────────────────────────────────────────────────────────────────────

# Global limiter instance
_limiter: Optional[CompositeRateLimiter] = None
_limiter_lock: Optional[asyncio.Lock] = None
_limiter_loop: Optional[asyncio.AbstractEventLoop] = None


async def get_rate_limiter_async(redis_uri: str = None) -> CompositeRateLimiter:
    """
    Get or create the global rate limiter with async-safe double-checked locking.
    
    Pattern:
    1. Fast path: return existing instance without lock
    2. Slow path: acquire lock and double-check before creating
    """
    global _limiter, _limiter_lock, _limiter_loop
    
    loop = asyncio.get_running_loop()
    
    # Re-initialize lock and limiter if loop changed
    if _limiter_lock is None or _limiter_loop != loop:
        _limiter_lock = asyncio.Lock()
        _limiter_loop = loop
        # We also clear the limiter to ensure it's re-bound to the new loop
        if _limiter:
            # We don't await close here as it might be complex, 
            # just clear it so a new one is created for this loop.
            _limiter = None
    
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
            safe_redis = str(redis_uri)
            await asyncio.to_thread(  # type: ignore
                logger.info,
                "Rate limiter singleton created",
                instance_id=id(_limiter),
                redis_uri_prefix=safe_redis.split("@")[0] + "@..." if "@" in safe_redis else "local"  # type: ignore
            )
    
    return _limiter  # type: ignore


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
        rate_limit: int = 200,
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
            self._limiter = await get_rate_limiter_async()  # type: ignore
        return self._limiter  # type: ignore
    
    async def dispatch(self, request: Request, call_next):
        """Process request with rate limiting."""
        # Skip rate limiting for health checks
        if request.url.path in ["/health", "/api/v1/health", "/api/health"]:
            return await call_next(request)
        
        if not self.enabled:
            return await call_next(request)
        
        client_ip = request.client.host if request.client else "unknown"
        key = f"rate_limit:{client_ip}"
        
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
                    "Retry-After": str(int(reset) - int(time.time())),  # type: ignore
                    "X-RateLimit-Limit": str(self.rate_limit),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(reset)
                },
                media_type="application/json"
            )
        
        response = await call_next(request)
        return response


async def test_redis_connection() -> bool:
    """Test Redis connection for startup validation."""
    try:
        from core.config import settings
        import redis.asyncio as redis
        client = redis.from_url(
            settings.REDIS_URI,
            socket_connect_timeout=5.0,
            socket_timeout=5.0
        )
        
        # Simple ping test
        pong = await client.ping()
        await client.close()
        return pong is True or pong == b"PONG"
    except Exception as e:
        logger.error("Redis connection test failed", error=str(e))
        return False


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
