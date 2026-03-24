"""
Rate limiting service for API endpoints
Implements per-user rate limiting using Redis
"""
import redis.asyncio as redis
from datetime import datetime, timedelta
import structlog
from core.config import settings

logger = structlog.get_logger()

redis_client = None


async def init_redis():
    """Initialize Redis connection"""
    global redis_client
    try:
        redis_client = redis.from_url(settings.REDIS_URI, decode_responses=True)
        logger.info("Rate limiter Redis connection initialized")
    except Exception as e:
        logger.error("Failed to initialize rate limiter Redis", error=str(e))


async def get_redis_client():
    """Get Redis client instance"""
    global redis_client
    if redis_client is None:
        await init_redis()
    return redis_client


async def check_rate_limit(
    user_email: str,
    endpoint: str,
    max_requests: int = 10,
    time_window_seconds: int = 60
) -> tuple:
    """
    Check if user has exceeded rate limit
    
    Args:
        user_email: User identifier
        endpoint: API endpoint being called
        max_requests: Max requests allowed in time window
        time_window_seconds: Time window in seconds
    
    Returns:
        (is_allowed: bool, current_count: int, reset_timestamp: int)
    """
    try:
        redis = await get_redis_client()
        key = f"rate_limit:{endpoint}:{user_email}"
        
        current_count = await redis.incr(key)
        
        if current_count == 1:
            # First request in window, set expiration
            await redis.expire(key, time_window_seconds)
            ttl = time_window_seconds
        else:
            # Get remaining TTL
            ttl = await redis.ttl(key)
            if ttl == -1:
                ttl = time_window_seconds
        
        reset_timestamp = int((datetime.now() + timedelta(seconds=ttl)).timestamp())
        is_allowed = current_count <= max_requests
        
        logger.info(
            "Rate limit check",
            user=user_email,
            endpoint=endpoint,
            current=current_count,
            limit=max_requests,
            allowed=is_allowed
        )
        
        return is_allowed, current_count, reset_timestamp
        
    except Exception as e:
        logger.error("Rate limit check failed", error=str(e))
        # Fail closed - DO NOT allow request if Redis is down
        from fastapi import HTTPException
        raise HTTPException(status_code=503, detail="Service Unavailable (Rate Limiter Offline)")


async def reset_rate_limit(user_email: str, endpoint: str) -> bool:
    """Reset rate limit for a user on an endpoint"""
    try:
        redis = await get_redis_client()
        key = f"rate_limit:{endpoint}:{user_email}"
        await redis.delete(key)
        logger.info("Rate limit reset", user=user_email, endpoint=endpoint)
        return True
    except Exception as e:
        logger.error("Failed to reset rate limit", error=str(e))
        return False


async def get_rate_limit_status(user_email: str, endpoint: str) -> dict:
    """Get current rate limit status for a user"""
    try:
        redis = await get_redis_client()
        key = f"rate_limit:{endpoint}:{user_email}"
        current_count = await redis.get(key)
        ttl = await redis.ttl(key)
        
        return {
            "current_requests": int(current_count) if current_count else 0,
            "reset_in_seconds": ttl if ttl > 0 else 0
        }
    except Exception as e:
        logger.error("Failed to get rate limit status", error=str(e))
        return {"current_requests": 0, "reset_in_seconds": 0}
