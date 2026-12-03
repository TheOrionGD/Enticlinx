"""
WebSocket endpoint for Auditor role.

This module provides a WebSocket endpoint that accepts connections only from
the auditor user with a specific MongoDB _id.

Allowed User:
    - _id: "69bfae6fd6628ab854c1d754"
    - role: "auditor"
    - name: "Audit Officer"

Connection URL Example:
    ws://localhost:8000/ws/auditor?user_id=69bfae6fd6628ab854c1d754

Usage:
    from fastapi import FastAPI
    from ws.auditor import websocket_endpoint as auditor_ws

    app = FastAPI()
    app.websocket_route("/ws/auditor")(auditor_ws)
"""

import structlog
from fastapi import WebSocket, WebSocketDisconnect

# Configure structured logger
logger = structlog.get_logger(__name__)

# Allowed auditor MongoDB _id
ALLOWED_AUDITOR_ID = "69bfae6fd6628ab854c1d754"
AUDITOR_ROLE = "auditor"
AUDITOR_NAME = "Audit Officer"


async def websocket_endpoint(websocket: WebSocket) -> None:
    """
    WebSocket endpoint for auditor connections.

    Accepts connections only from the auditor user with the allowed MongoDB _id.
    Validates user_id from query parameters and rejects unauthorized connections.

    Args:
        websocket: FastAPI WebSocket connection object

    Connection Flow:
        1. Accept the WebSocket connection (RFC 6455 compliance)
        2. Extract user_id from query parameters
        3. Validate user_id against allowed auditor ID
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
                endpoint="/ws/auditor",
            )
            await websocket.close(
                code=1008, reason="Unauthorized user or role mismatch"
            )
            return

        # Validate user_id matches allowed auditor ID
        if user_id != ALLOWED_AUDITOR_ID:
            logger.warning(
                "connection_rejected",
                reason="User ID does not match allowed auditor ID",
                provided_user_id=user_id,
                expected_user_id=ALLOWED_AUDITOR_ID,
                client_host=client_host,
                endpoint="/ws/auditor",
            )
            await websocket.close(
                code=1008, reason="Unauthorized user or role mismatch"
            )
            return

        # Connection authorized - log success
        logger.info(
            "connection_accepted",
            user_id=user_id,
            role=AUDITOR_ROLE,
            name=AUDITOR_NAME,
            client_host=client_host,
            endpoint="/ws/auditor",
        )

        # Keep connection alive and handle messages
        while True:
            try:
                # Wait for messages from client
                data = await websocket.receive_text()
                logger.debug(
                    "message_received",
                    user_id=user_id,
                    role=AUDITOR_ROLE,
                    message_length=len(data),
                )

                # Echo back or process message (customize as needed)
                await websocket.send_text(f"Auditor echo: {data}")

            except WebSocketDisconnect:
                # Client disconnected normally
                logger.info(
                    "client_disconnected",
                    user_id=user_id,
                    role=AUDITOR_ROLE,
                    client_host=client_host,
                )
                raise

    except WebSocketDisconnect:
        # Log disconnect and exit gracefully
        logger.info(
            "websocket_disconnected",
            user_id=user_id if "user_id" in locals() else "unknown",
            role=AUDITOR_ROLE,
            client_host=client_host,
        )

    except Exception as e:
        # Log unexpected errors
        logger.error(
            "websocket_error",
            error_type=type(e).__name__,
            error_message=str(e),
            user_id=user_id if "user_id" in locals() else "unknown",
            role=AUDITOR_ROLE,
            client_host=client_host,
        )
        try:
            await websocket.close(code=1011, reason="Internal server error")
        except Exception as e: logger.warning("Silent error suppressed", error=str(e))  # Connection may already be closed
