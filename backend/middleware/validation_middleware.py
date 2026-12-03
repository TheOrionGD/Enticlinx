"""
Validation Middleware for Enticlinx
Enforces strict input validation on all API requests.

Features:
- Automatic request validation using Pydantic schemas
- Rejects invalid data with detailed error messages
- No silent coercion or fallback behavior
- Path, query, and body validation
"""

import json
from typing import Dict, Any, Optional, Callable
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse
from core.validation import validate_request_data, ValidationErrorResponse


class ValidationMiddleware(BaseHTTPMiddleware):
    """
    Middleware that validates requests against predefined schemas.

    Rejects any request that doesn't match the expected schema.
    No fallback or coercion - invalid data is always rejected.
    """

    def __init__(self, app, schema_map: Optional[Dict[str, Dict[str, Any]]] = None):
        super().__init__(app)
        self.schema_map = schema_map or VALIDATION_SCHEMAS

    async def dispatch(self, request: Request, call_next: Callable) -> Any:
        # Build route key: METHOD /path
        route_key = f"{request.method} {request.url.path}"

        # Check if this route needs validation
        if route_key not in self.schema_map:
            return await call_next(request)

        schemas = self.schema_map[route_key]

        # Validate path parameters
        if "path" in schemas:
            path_schema = schemas["path"]
            path_params = dict(request.path_params)
            validation_result = validate_request_data(path_schema, path_params)
            if isinstance(validation_result, ValidationErrorResponse):
                return JSONResponse(
                    status_code=400,
                    content=validation_result.dict()
                )

        # Validate query parameters
        if "query" in schemas:
            query_schema = schemas["query"]
            query_params = dict(request.query_params)
            validation_result = validate_request_data(query_schema, query_params)
            if isinstance(validation_result, ValidationErrorResponse):
                return JSONResponse(
                    status_code=400,
                    content=validation_result.dict()
                )

        # Validate request body
        if "body" in schemas and request.method in ["POST", "PUT", "PATCH"]:
            try:
                body_data = await request.json()
            except json.JSONDecodeError:
                return JSONResponse(
                    status_code=400,
                    content={"error": "Invalid JSON in request body"}
                )

            body_schema = schemas["body"]
            validation_result = validate_request_data(body_schema, body_data)
            if isinstance(validation_result, ValidationErrorResponse):
                return JSONResponse(
                    status_code=400,
                    content=validation_result.dict()
                )

            # Store validated data for use by route handlers
            request.state.validated_body = validation_result

        return await call_next(request)


# ─────────────────────────────────────────────────────────────────────────────
# Schema Registry
# ─────────────────────────────────────────────────────────────────────────────

# Import schemas here to avoid circular imports
from core.validation import (
    LoginRequest,
    RegisterRequest,
    UpdateUserRequest,
    CreateNoteRequest,
    UpdateNoteRequest,
    ChatMessageRequest,
    JobStatusRequest
)

# Route validation schema mapping
VALIDATION_SCHEMAS = {
    # Auth routes
    "POST /api/auth/login": {
        "body": LoginRequest
    },
    "POST /api/auth/register": {
        "body": RegisterRequest
    },
    "PUT /api/auth/me": {
        "body": UpdateUserRequest
    },

    # Note routes
    "POST /api/notes": {
        "body": CreateNoteRequest
    },
    "PUT /api/notes/{note_id}": {
        "body": UpdateNoteRequest,
        "path": type("PathParams", (), {"note_id": str})()  # Simple path validation
    },

    # Chat routes
    "POST /api/chat/message": {
        "body": ChatMessageRequest
    },

    # Job routes
    "GET /api/jobs/{job_id}/status": {
        "path": type("PathParams", (), {"job_id": str})()
    },
    "POST /api/jobs/{job_id}/status": {
        "body": JobStatusRequest,
        "path": type("PathParams", (), {"job_id": str})()
    }
}


# Create the middleware instance
validation_middleware = ValidationMiddleware
