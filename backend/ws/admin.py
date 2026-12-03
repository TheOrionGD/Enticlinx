"""
WebSocket endpoint for Admin role.

This module provides a WebSocket endpoint that accepts connections only from
the admin user with a specific MongoDB _id.

Allowed User:
    - _id: "69bfae6ed6628ab854c1d753"
    - role: "admin"
    - name: "System Admin"

Connection URL Example:
    ws://localhost:8000/ws/admin?user_id=69bfae6ed6628ab854c1d753

Usage:
    from fastapi import FastAPI
    from ws.admin import websocket_endpoint as admin_ws

    app = FastAPI()
    app.websocket_route("/ws/admin")(admin_ws)
"""

import structlog
from fastapi import WebSocket, WebSocketDisconnect

# Configure structured logger
logger = structlog.get_logger(__name__)

# Allowed admin MongoDB _id
ALLOWED_ADMIN_ID = "69bfae6ed6628ab854c1d753"
ADMIN_ROLE = "admin"
ADMIN_NAME = "System Admin"


async def websocket_endpoint(websocket: WebSocket) -> None:
    """
    WebSocket endpoint for admin connections.

    Accepts connections only from the admin user with the allowed MongoDB _id.
    Validates user_id from query parameters and rejects unauthorized connections.

    Args:
        websocket: FastAPI WebSocket connection object

    Connection Flow:
        1. Accept the WebSocket connection (RFC 6455 compliance)
        2. Extract user_id from query parameters
        3. Validate user_id against allowed admin ID
        4. If valid: log connection and keep alive
        5. If invalid: close with code 1008 and log rejection

    Raises:
        WebSocketDisconnect: When client disconnects
        Exception: For any unexpected errors during connection handling
    """
    client_host = websocket.client.host if websocket.client else "unknown"

    # Accept connection first (RFC 6455 compliance)
    await websocket.accept()

    try:
        # Extract user_id from query parameters
        user_id = websocket.query_params.get("user_id")

        # Validate user_id presence
        if not user_id:
            logger.warning(
                "connection_rejected",
                reason="Missing user_id parameter",
                client_host=client_host,
                endpoint="/ws/admin",
            )
            await websocket.close(
                code=1008, reason="Unauthorized user or role mismatch"
            )
            return

        # Validate user_id matches allowed admin ID
        if user_id != ALLOWED_ADMIN_ID:
            logger.warning(
                "connection_rejected",
                reason="User ID does not match allowed admin ID",
                provided_user_id=user_id,
                expected_user_id=ALLOWED_ADMIN_ID,
                client_host=client_host,
                endpoint="/ws/admin",
            )
            await websocket.close(
                code=1008, reason="Unauthorized user or role mismatch"
            )
            return

        # Connection authorized - log success
        logger.info(
            "connection_accepted",
            user_id=user_id,
            role=ADMIN_ROLE,
            name=ADMIN_NAME,
            client_host=client_host,
            endpoint="/ws/admin",
        )

        # Keep connection alive and handle messages
        while True:
            try:
                # Wait for messages from client
                data = await websocket.receive_text()
                logger.debug(
                    "message_received",
                    user_id=user_id,
                    role=ADMIN_ROLE,
                    message_length=len(data),
                )

                # Echo back or process message (customize as needed)
                await websocket.send_text(f"Admin echo: {data}")

            except WebSocketDisconnect:
                # Client disconnected normally
                logger.info(
                    "client_disconnected",
                    user_id=user_id,
                    role=ADMIN_ROLE,
                    client_host=client_host,
                )
                raise

    except WebSocketDisconnect:
        # Log disconnect and exit gracefully
        logger.info(
            "websocket_disconnected",
            user_id=user_id if "user_id" in locals() else "unknown",
            role=ADMIN_ROLE,
            client_host=client_host,
        )

    except Exception as e:
        # Log unexpected errors
        logger.error(
            "websocket_error",
            error_type=type(e).__name__,
            error_message=str(e),
            user_id=user_id if "user_id" in locals() else "unknown",
            role=ADMIN_ROLE,
            client_host=client_host,
        )
        try:
            await websocket.close(code=1011, reason="Internal server error")
        except Exception as e: logger.warning("Silent error suppressed", error=str(e))  # Connection may already be closed
