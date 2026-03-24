# \EntityEase\Backend\middleware\error_handler.py

from fastapi import Request, status, HTTPException
from fastapi.responses import JSONResponse
import structlog
import traceback
import os

from core.exceptions import EntityEaseException

logger = structlog.get_logger()
ENV = os.getenv("ENVIRONMENT", "development")  # production or development

async def global_exception_handler(request: Request, exc: Exception):
    # === Known custom exceptions ===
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

    # === HTTP exceptions ===
    if isinstance(exc, HTTPException):
        return JSONResponse(
            status_code=exc.status_code,
            content={"success": False, "error": exc.detail}
        )

    # === Validation / Value errors ===
    if isinstance(exc, ValueError):
        tb = traceback.format_exc()
        logger.warning(
            "Validation error handled",
            error=str(exc),
            path=request.url.path,
            traceback=tb
        )
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={"success": False, "error": str(exc)}
        )

    # === Unhandled exceptions ===
    tb = traceback.format_exc()
    logger.exception(
        "Unhandled exception",
        path=request.url.path,
        error=str(exc),
        traceback=tb
    )

    # Return detailed error in development, generic in production
    error_message = str(exc) if ENV != "production" else "Internal server error"
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"success": False, "error": error_message}
    )