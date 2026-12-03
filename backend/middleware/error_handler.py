# \Enticlinx\Backend\middleware\error_handler.py

from fastapi import Request, status, HTTPException
from fastapi.responses import JSONResponse
from fastapi.encoders import jsonable_encoder
import structlog
import traceback
import uuid

from core.exceptions import EnticlinxException
from core.response import ErrorResponse

logger = structlog.get_logger()


async def global_exception_handler(request: Request, exc: Exception):
    # === Known custom exceptions ===
    if isinstance(exc, EnticlinxException):
        logger.warning(
            "Known exception handled",
            status_code=exc.status_code,
            detail=exc.detail,
            path=request.url.path
        )
        error_response = ErrorResponse(
            error_code=exc.error_code or "CUSTOM_EXCEPTION",
            message=str(exc.detail) if isinstance(exc.detail, dict) else exc.detail
        )
        return JSONResponse(
            status_code=exc.status_code,
            content=jsonable_encoder(error_response.model_dump())
        )

    # === HTTP exceptions ===
    if isinstance(exc, HTTPException):
        error_response = ErrorResponse(
            error_code="HTTP_EXCEPTION",
            message=str(exc.detail) if isinstance(exc.detail, dict) else exc.detail
        )
        return JSONResponse(
            status_code=exc.status_code,
            content=jsonable_encoder(error_response.model_dump())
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
        error_response = ErrorResponse(
            error_code="VALIDATION_ERROR",
            message=str(exc)
        )
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content=jsonable_encoder(error_response.model_dump())
        )

    # === Unhandled exceptions (Critical Truth Breach) ===
    error_id = str(uuid.uuid4())[:8]
    tb = traceback.format_exc()
    logger.critical(
        "UNHANDLED_SYSTEM_EXCEPTION",
        error_id=error_id,
        path=request.url.path,
        error=str(exc),
        traceback=tb
    )

    error_response = ErrorResponse(
        error_code="INTERNAL_SYSTEM_ERROR",
        message="A critical system error occurred. Truth integrity maintained.",
        data={"reference_id": f"EE-{error_id.upper()}"}
    )
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=jsonable_encoder(error_response.model_dump())
    )
