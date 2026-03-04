from fastapi import Request, status
from fastapi.responses import JSONResponse
import structlog

from core.exceptions import EntityEaseException

logger = structlog.get_logger()

async def global_exception_handler(request: Request, exc: Exception):
    if isinstance(exc, EntityEaseException):
        logger.warning(
            "Known exception handled",
            status_code=exc.status_code,
            detail=exc.detail,
            path=request.url.path
        )
        return JSONResponse(
            status_code=exc.status_code,
            content={"success": False, "error": exc.detail}
        )
        
    logger.exception("Unhandled exception", path=request.url.path, error=str(exc))
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"success": False, "error": "Internal server error"}
    )
