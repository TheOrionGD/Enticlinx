"""
Rate limiting service for API endpoints
Simplified in-memory rate limiting without Redis.
"""
import asyncio
import time
from datetime import datetime, timedelta
import structlog
from typing import Dict, Tuple, Optional

logger = structlog.get_logger()

# ── In-Memory Store ─────────────────────────────────────────────────────────
# { "rate_limit:endpoint:user_email": [timestamp1, timestamp2, ...] }
_store: Dict[str, list] = {}
_lock = asyncio.Lock()

async def check_rate_limit(
    user_email: str,
    endpoint: str,
    max_requests: int = 10,
    time_window_seconds: int = 60
) -> Tuple[bool, int, int]:
    """
    Check if user has exceeded rate limit using in-memory store.
    
    Args:
        user_email: User identifier
        endpoint: API endpoint being called
        max_requests: Max requests allowed in time window
        time_window_seconds: Time window in seconds
    
    Returns:
        (is_allowed: bool, current_count: int, reset_timestamp: int)
    """
    key = f"rate_limit:{endpoint}:{user_email}"
    now = time.time()
    window_start = now - time_window_seconds
    
    async with _lock:
        # Initialize or clean stale entries
        timestamps = _store.get(key, [])
        timestamps = [t for t in timestamps if t > window_start]
        
        current_count = len(timestamps) + 1
        is_allowed = current_count <= max_requests
        
        if is_allowed:
            timestamps.append(now)
        
        _store[key] = timestamps
        
        # Calculate reset timestamp (time when the oldest request in the window expires)
        if timestamps:
            oldest = min(timestamps)
            reset_in = max(0, int(oldest + time_window_seconds - now))
        else:
            reset_in = time_window_seconds
            
        reset_timestamp = int(now + reset_in)
        
        logger.info(
            "Rate limit check (In-Memory)",
            user=user_email,
            endpoint=endpoint,
            current=len(timestamps),
            limit=max_requests,
            allowed=is_allowed
        )
        
        return is_allowed, len(timestamps), reset_timestamp


async def reset_rate_limit(user_email: str, endpoint: str) -> bool:
    """Reset rate limit for a user on an endpoint"""
    key = f"rate_limit:{endpoint}:{user_email}"
    async with _lock:
        if key in _store:
            del _store[key]
        logger.info("Rate limit reset", user=user_email, endpoint=endpoint)
        return True


async def get_rate_limit_status(user_email: str, endpoint: str) -> dict:
    """Get current rate limit status for a user"""
    key = f"rate_limit:{endpoint}:{user_email}"
    now = time.time()
    
    async with _lock:
        timestamps = _store.get(key, [])
        # We don't clean here to keep it simple, just filter
        valid_timestamps = [t for t in timestamps if t > (now - 60)] # Default window
        
        ttl = 0
        if valid_timestamps:
            oldest = min(valid_timestamps)
            ttl = max(0, int(oldest + 60 - now))
        return {
            "current_requests": len(valid_timestamps),
            "reset_in_seconds": ttl
        }


async def _reset_all_rate_limits() -> bool:
    """Internal use only: Reset all rate limits (for testing)"""
    async with _lock:
        _store.clear()
        logger.info("All rate limits reset (Testing)")
        return True
