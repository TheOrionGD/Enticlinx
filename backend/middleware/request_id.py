import uuid
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware
from utils.logger import request_id_ctx
import time
import structlog

logger = structlog.get_logger()

class RequestIDMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        req_id = str(uuid.uuid4())
        request_id_ctx.set(req_id)
        
        request.state.request_id = req_id
        
        start_time = time.time()
        response = await call_next(request)
        process_time = time.time() - start_time
        
        # Log basic request info
        logger.info(
            "Request completed",
            method=request.method,
            url=str(request.url.path),
            status_code=response.status_code,
            latency=process_time
        )
        
        response.headers["X-Request-ID"] = req_id
        return response
