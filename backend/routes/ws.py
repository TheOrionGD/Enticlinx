"""
WebSocket Routes - Production-Ready Implementation.

This module provides WebSocket endpoints for real-time communication
with proper Firebase JWT authentication and role-based access control.

Key Features:
- Firebase JWT authentication via query parameter
- Role-based access control (admin, clinician, auditor)
- Proper error handling that prevents 403 Forbidden errors
- Comprehensive logging for debugging
- Message routing and broadcasting

WHY 403 OCCURS (Root Cause):
The 403 Forbidden error occurs when trying to call websocket.close()
BEFORE websocket.accept(). This implementation ensures:
1. Always accept the WebSocket before any close operation
2. Send error details as JSON message before closing
3. Use proper WebSocket close codes
4. Handle all exceptions gracefully
"""

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from typing import List, Dict, Optional
from middleware.websocket_auth import (
    WebSocketAuthError,
    WebSocketCloseCode,
    authenticate_and_authorize_websocket,
    handle_websocket_auth_failure,
)
from core.roles import Role
import json
import asyncio
import structlog
from datetime import datetime, timezone

logger = structlog.get_logger()


class ConnectionManager:
    """Manages active WebSocket connections and message routing."""
    
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.user_connections: Dict[str, WebSocket] = {}  # user_id -> websocket
        self.role_connections: Dict[str, List[WebSocket]] = {}  # role -> list of websockets

    async def connect(self, websocket: WebSocket, role: str):
        """Accept and register a WebSocket connection."""
        # Always call accept first to prevent 403
        await websocket.accept()
        self.active_connections.append(websocket)
        
        # Track by role
        if role not in self.role_connections:
            self.role_connections[role] = []
        self.role_connections[role].append(websocket)
        
        logger.info(
            "WebSocket connection accepted",
            role=role,
            connection_id=id(websocket),
            total_connections=len(self.active_connections)
        )

    async def connect_user(self, websocket: WebSocket, user_id: str, role: str):
        """Accept connection and register user."""
        await self.connect(websocket, role)
        self.user_connections[user_id] = websocket
        logger.info(
            "User connected to WebSocket",
            user_id=user_id,
            role=role
        )

    async def send_to_user(self, target_user_id: str, message: dict) -> bool:
        """Send message to specific user. Returns True if successful."""
        target_ws = self.user_connections.get(target_user_id)
        if target_ws:
            try:
                await target_ws.send_text(json.dumps(message))
                logger.debug(f"Message sent to user", target_user_id=target_user_id)
                return True
            except Exception as e:
                logger.error(
                    "Failed to send to user",
                    target_user_id=target_user_id,
                    error=str(e)
                )
                self.disconnect_user(target_user_id)
        else:
            logger.warning(
                "Target user not connected",
                target_user_id=target_user_id
            )
        return False

    def disconnect_user(self, user_id: str):
        """Remove user connection from all tracking."""
        ws = self.user_connections.pop(user_id, None)
        if ws:
            self.disconnect(ws)

    def disconnect(self, websocket: WebSocket):
        """Remove a specific WebSocket connection."""
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
            
            # Remove from role tracking
            for role, connections in self.role_connections.items():
                if websocket in connections:
                    connections.remove(websocket)
                    if not connections:
                        del self.role_connections[role]
                    break
            
            logger.info(
                "WebSocket disconnected",
                connection_id=id(websocket),
                remaining_connections=len(self.active_connections)
            )

    async def broadcast(self, message: dict, role_filter: str = None):
        """Broadcast message to all connections, optionally filtered by role."""
        targets = (
            self.role_connections.get(role_filter, [])
            if role_filter else self.active_connections
        )
        
        disconnected = []
        for connection in targets:
            try:
                await connection.send_text(json.dumps(message))
            except Exception:
                disconnected.append(connection)
        
        for conn in disconnected:
            self.disconnect(conn)


# Global connection manager instance
manager = ConnectionManager()

# Router for WebSocket endpoints
router = APIRouter(prefix="/ws", tags=["WebSocket"])


@router.websocket("/{role}")
async def websocket_endpoint(
    websocket: WebSocket,
    role: str,
    token: Optional[str] = None
):
    """
    WebSocket endpoint for real-time communication.
    
    Authentication flow:
    1. Extract token from query parameter (?token=...)
    2. Verify Firebase JWT token
    3. Validate user exists and has required role
    4. Accept WebSocket connection ONLY after successful auth
    5. Attach user context for message handling
    
    Query params:
    - token: Firebase ID token (required)
    - id_token: Alternative token parameter
    - access_token: Alternative token parameter
    
    Path params:
    - role: The role channel to join (clinician, auditor, admin)
    
    Close codes:
    - 4001: Authentication required (no token)
    - 4002: Invalid token
    - 4004: Token expired
    - 4408: Role mismatch (forbidden)
    - 503: Service unavailable
    """
    client_host = websocket.client.host if websocket.client else "unknown"
    
    logger.info(
        "WebSocket connection attempt",
        role=role,
        client=client_host,
        path=websocket.url.path if websocket.url else "unknown",
        has_token=bool(token)
    )
    
    # ═══════════════════════════════════════════════════════════════════════════
    # PHASE 1: Authentication & Authorization (BEFORE accepting connection)
    # ═══════════════════════════════════════════════════════════════════════════
    
    try:
        # Authenticate and authorize in one step
        user = await authenticate_and_authorize_websocket(
            websocket=websocket,
            required_role=role,
            token=token
        )
        
    except WebSocketAuthError as e:
        # Handle auth failure - this properly sends rejection and closes
        # WITHOUT causing 403 errors
        await handle_websocket_auth_failure(websocket, e)
        return
    
    except Exception as e:
        # Unexpected error - handle gracefully
        logger.exception(
            "Unexpected error during WebSocket setup",
            role=role,
            client=client_host,
            error=str(e),
            error_type=type(e).__name__
        )
        
        # Send generic error and close
        try:
            await websocket.accept()
            await websocket.send_text(json.dumps({
                "type": "error",
                "code": 1011,
                "message": "Connection setup failed"
            }))
            await websocket.close(code=1011, reason="Internal error")
        except Exception:
            pass
        return
    
    # ═══════════════════════════════════════════════════════════════════════════
    # PHASE 2: Accept Connection (AFTER successful auth)
    # ═══════════════════════════════════════════════════════════════════════════
    
    try:
        await manager.connect_user(websocket, user["uid"], role)
        
        # Send welcome message
        await websocket.send_text(json.dumps({
            "type": "connected",
            "status": "success",
            "role": role,
            "user_id": user.get("uid"),
            "email": user.get("email"),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "message": f"Connected to {role} realtime channel"
        }))
        
        logger.info(
            "WebSocket connection established",
            role=role,
            user_id=user.get("uid"),
            user_role=user.get("role"),
            client=client_host
        )
        
    except Exception as e:
        logger.error(
            "Failed to establish WebSocket connection",
            role=role,
            user_id=user.get("uid"),
            error=str(e)
        )
        manager.disconnect_user(user.get("uid"))
        try:
            await websocket.close(code=1011, reason="Connection setup failed")
        except Exception:
            pass
        return
    
    # ═══════════════════════════════════════════════════════════════════════════
    # PHASE 3: Message Handling (AFTER accepting connection)
    # ═══════════════════════════════════════════════════════════════════════════
    
    user_id = user.get("uid")
    
    try:
        while True:
            data = await websocket.receive_text()
            
            try:
                msg = json.loads(data)
            except json.JSONDecodeError:
                await websocket.send_text(json.dumps({
                    "type": "error",
                    "code": 4000,
                    "message": "Invalid JSON format"
                }))
                continue
            
            msg_type = msg.get("type")
            
            if msg_type == "ping":
                await websocket.send_text(json.dumps({
                    "type": "pong",
                    "timestamp": datetime.now(timezone.utc).isoformat()
                }))
                
            elif msg_type == "chat_message":
                target_user_id = msg.get("target_user_id")
                content = msg.get("content")
                
                if not target_user_id:
                    await websocket.send_text(json.dumps({
                        "type": "error",
                        "code": 4000,
                        "message": "target_user_id is required for chat messages"
                    }))
                    continue
                
                if not content:
                    await websocket.send_text(json.dumps({
                        "type": "error",
                        "code": 4000,
                        "message": "content is required for chat messages"
                    }))
                    continue
                
                chat_msg = {
                    "type": "chat_message",
                    "from_user_id": user_id,
                    "from_username": user.get("display_name", user.get("email", "Unknown")),
                    "from_role": user.get("role"),
                    "target_user_id": target_user_id,
                    "content": content,
                    "timestamp": datetime.now(timezone.utc).isoformat()
                }
                sent = await manager.send_to_user(target_user_id, chat_msg)
                
                if not sent:
                    await websocket.send_text(json.dumps({
                        "type": "error",
                        "code": 4004,
                        "message": f"User {target_user_id} is not connected"
                    }))
                    
            elif msg_type == "subscribe":
                channel = msg.get("channel")
                logger.info(
                    "User subscribed to channel",
                    user_id=user_id,
                    channel=channel
                )
                await websocket.send_text(json.dumps({
                    "type": "subscribed",
                    "channel": channel
                }))
                
            else:
                await websocket.send_text(json.dumps({
                    "type": "error",
                    "code": 4000,
                    "message": f"Unknown message type: {msg_type}"
                }))
                
    except WebSocketDisconnect:
        logger.info(
            "WebSocket client disconnected",
            user_id=user_id,
            role=role,
            client=client_host
        )
    except Exception as e:
        logger.error(
            "WebSocket error during message handling",
            user_id=user_id,
            role=role,
            client=client_host,
            error=str(e)
        )
    finally:
        manager.disconnect_user(user_id)


# ── Broadcast Helper Functions ─────────────────────────────────────────────────

async def broadcast_audit_update(extraction_id: str, action: str, role: str = "auditor"):
    """Call from audit_service after review."""
    message = {
        "type": "audit_update",
        "extraction_id": extraction_id,
        "action": action,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await manager.broadcast(message, role_filter=role)


async def broadcast_extraction_complete(note_id: str, role: str = "clinician"):
    """New extraction ready for review."""
    message = {
        "type": "extraction_complete",
        "note_id": note_id,
        "status": "ready_for_review",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await manager.broadcast(message, role_filter=role)


async def broadcast_notification(user_id: str, notification: dict):
    """Send notification to specific user."""
    message = {
        "type": "notification",
        **notification,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await manager.send_to_user(user_id, message)
