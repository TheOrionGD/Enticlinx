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
        
        # Extract client info for security logging
        client_ip = request.client.host if request.client else "unknown"
        user_agent = request.headers.get("user-agent", "unknown")
        auth_header = request.headers.get("authorization", "")
        auth_type = auth_header.split(" ")[0] if auth_header else "none"
        
        start_time = time.time()
        response = await call_next(request)
        process_time = time.time() - start_time
        
        # Security audit logging
        logger.info(
            "Security audit",
            method=request.method,
            url=str(request.url.path),
            query_params=str(request.url.query),
            status_code=response.status_code,
            latency=process_time,
            client_ip=client_ip,
            user_agent=user_agent[:200],  # Truncate long UAs
            auth_type=auth_type,
            request_id=req_id
        )
        
        response.headers["X-Request-ID"] = req_id
        return response
