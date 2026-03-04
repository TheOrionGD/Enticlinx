from starlette.middleware.base import BaseHTTPMiddleware
from fastapi import Request, Response, HTTPException
import redis.asyncio as redis
from core.config import settings

redis_client = redis.from_url(settings.REDIS_URI)

class RateLimiterMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, rate_limit: int = 100, time_window: int = 60):
        super().__init__(app)
        self.rate_limit = rate_limit
        self.time_window = time_window

    async def dispatch(self, request: Request, call_next):
        client_ip = request.client.host
        key = f"rate_limit:{client_ip}"
        
        try:
            current_requests = await redis_client.incr(key)
            if current_requests == 1:
                await redis_client.expire(key, self.time_window)
                
            if current_requests > self.rate_limit:
                return Response(content="Rate limit exceeded", status_code=429)
        except Exception:
            # If Redis fails, we can either block or allow. We'll allow to prevent complete downtime.
            pass
            
        response = await call_next(request)
        return response
