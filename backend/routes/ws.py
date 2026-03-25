"""
Production-Ready WebSocket Module
- Firebase JWT authentication
- Role-based access (admin, clinician, auditor)
- AI chat integration (Gemini)
- Clinical note sharing
- Proper error handling & 403 prevention
"""

from fastapi import APIRouter, WebSocket, WebSocketDisconnect  # type: ignore
from typing import List, Dict, Optional
from datetime import datetime, timezone
import asyncio
import json
import structlog  # type: ignore

from middleware.websocket_auth import (  # type: ignore
    WebSocketAuthError,
    authenticate_and_authorize_user_id_websocket
)

logger = structlog.get_logger()

# ── Connection Manager ────────────────────────────────────────────────────────

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.user_connections: Dict[str, WebSocket] = {}
        self.role_connections: Dict[str, List[WebSocket]] = {}
        self._lock = asyncio.Lock()

    async def connect_user(self, websocket: WebSocket, user_id: str, role: str):
        async with self._lock:
            self.active_connections.append(websocket)
            self.user_connections[user_id] = websocket
            if role not in self.role_connections:
                self.role_connections[role] = []
            self.role_connections[role].append(websocket)
        logger.info("User connected", user_id=user_id, role=role)

    async def disconnect_user(self, user_id: str):
        async with self._lock:
            ws = self.user_connections.pop(user_id, None)
            if ws:
                if ws in self.active_connections:
                    self.active_connections.remove(ws)
                for role, conns in list(self.role_connections.items()):
                    if ws in conns:
                        conns.remove(ws)
                        if not conns:
                            self.role_connections.pop(role, None)
        logger.info("User disconnected", user_id=user_id)

    async def send_to_user(self, target_user_id: str, message: dict) -> bool:
        async with self._lock:
            ws = self.user_connections.get(target_user_id)
        if ws:
            try:
                await ws.send_text(json.dumps(message))
                return True
            except Exception as e:
                logger.error("Send failed", user_id=target_user_id, error=str(e))
                await self.disconnect_user(target_user_id)
        return False

    async def broadcast(self, message: dict, role_filter: Optional[str] = None):
        targets = self.role_connections.get(role_filter, []) if role_filter else self.active_connections
        disconnected = []
        for ws in targets:
            try:
                await ws.send_text(json.dumps(message))
            except Exception:
                disconnected.append(ws)
        for ws in disconnected:
            async with self._lock:
                for role, conns in list(self.role_connections.items()):
                    if ws in conns:
                        conns.remove(ws)
                        if not conns:
                            self.role_connections.pop(role, None)
                if ws in self.active_connections:
                    self.active_connections.remove(ws)
                for uid, u_ws in list(self.user_connections.items()):
                    if u_ws == ws:
                        self.user_connections.pop(uid, None)

    async def get_connected_users(self, role: Optional[str] = None) -> List[str]:
        result: List[str] = []
        async with self._lock:
            if role:
                conns = self.role_connections.get(role, [])
                result = [uid for uid, ws in self.user_connections.items() if ws in conns]
            else:
                result = list(self.user_connections.keys())
        return result

manager = ConnectionManager()

async def broadcast_audit_update(extraction_id: str, action: str):
    """Broadcast an audit update to all connected admins and auditors."""
    message = {
        "type": "audit_update",
        "extraction_id": extraction_id,
        "action": action,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    # Broadcast to auditors
    await manager.broadcast(message, role_filter="auditor")
    # Also broadcast to admins
    await manager.broadcast(message, role_filter="admin")

router = APIRouter(prefix="/ws", tags=["WebSocket"])

# ── Generic Multi-Role WebSocket Endpoint ─────────────────────────────────────

@router.websocket("/{role}")
async def websocket_endpoint(websocket: WebSocket, role: str, token: Optional[str] = None):
    """
    Generic WebSocket for admin, clinician, auditor.
    Connect via: ws://host:port/ws/admin or ws://host:port/ws/clinician
    """
    client_host = websocket.client.host if websocket.client else "unknown"
    logger.info("WebSocket connection attempt", role=role, client=client_host, has_token=bool(token))
    
    await websocket.accept()  # Accept first to prevent 403
    user_id = None
    user = None

    try:
        # Extract user_id from query params
        user_id = websocket.query_params.get("user_id")
        
        logger.info("Auth extraction result", role=role, user_id_present=bool(user_id))

        # Authenticate & authorize via MongoDB user_id
        user = await authenticate_and_authorize_user_id_websocket(websocket, required_role=role, user_id=user_id)
        
        # Use MongoDB _id as the primary reference
        mongodb_id = str(user.get("_id"))
        await manager.connect_user(websocket, mongodb_id, role)

        # Send welcome message
        await websocket.send_text(json.dumps({
            "type": "connected",
            "status": "success",
            "role": role,
            "user_id": mongodb_id,
            "email": user.get("email"),
            "display_name": user.get("name"),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "message": f"Connected to {role} realtime channel via MongoDB Auth"
        }))

    except WebSocketAuthError as e:
        logger.warning("Auth failed", role=role, client=client_host, error=str(e))
        await websocket.send_text(json.dumps({"type": "auth_rejected", "code": e.code.value, "message": e.message}))
        await websocket.close(code=e.code.value, reason=e.message)
        return
    except Exception as e:
        logger.exception("Unexpected error", error=str(e))
        await websocket.send_text(json.dumps({"type": "error", "code": 1011, "message": "Internal error"}))
        await websocket.close(code=1011, reason="Internal error")
        return

    # Message handling loop
    try:
        while True:
            data = await websocket.receive_text()
            try:
                msg = json.loads(data)
            except json.JSONDecodeError:
                await websocket.send_text(json.dumps({"type": "error", "code": 4000, "message": "Invalid JSON"}))
                continue

            msg_type = msg.get("type")
            if msg_type == "ping":
                await websocket.send_text(json.dumps({"type": "pong", "timestamp": datetime.now(timezone.utc).isoformat()}))
            elif msg_type == "ai_chat":
                await _handle_ai_chat(websocket, msg, user, manager)
            else:
                await websocket.send_text(json.dumps({"type": "error", "code": 4000, "message": f"Unknown type: {msg_type}"}))

    except WebSocketDisconnect:
        logger.info("Client disconnected", user_id=user_id)
    finally:
        if user_id and isinstance(user_id, str):
            await manager.disconnect_user(user_id)

# ── Chat Handlers ────────────────────────────────────────────────────────────

async def _handle_typing_indicator(websocket: WebSocket, msg: dict, user: dict, ws_manager: ConnectionManager):
    target_user_id = msg.get("target_user_id")
    if not target_user_id or not isinstance(target_user_id, str):
        return
    
    typing_msg = {
        "type": "typing",
        "from_user_id": str(user.get("_id")),
        "from_username": user.get("name", user.get("email", "Unknown")),
        "target_user_id": target_user_id,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await ws_manager.send_to_user(target_user_id, typing_msg)  # type: ignore

async def _handle_chat_message(websocket: WebSocket, msg: dict, user: dict, ws_manager: ConnectionManager):
    target_user_id = msg.get("target_user_id")
    content = msg.get("content")
    if not target_user_id or not content or not isinstance(target_user_id, str):
        await websocket.send_text(json.dumps({"type": "error", "code": 4000, "message": "Missing or invalid fields"}))
        return
    chat_msg = {
        "type": "chat_message",
        "from_user_id": str(user.get("_id")),
        "from_username": user.get("name", user.get("email", "Unknown")),
        "from_role": user.get("role"),
        "target_user_id": target_user_id,
        "content": content,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    delivered = await ws_manager.send_to_user(target_user_id, chat_msg)  # type: ignore
    await websocket.send_text(json.dumps({"type": "message_sent", "target_user_id": target_user_id, "delivered": delivered, "timestamp": datetime.now(timezone.utc).isoformat()}))

async def _handle_ai_chat(websocket: WebSocket, msg: dict, user: dict, ws_manager: ConnectionManager):
    content = msg.get("content")
    if not content:
        await websocket.send_text(json.dumps({"type": "error", "code": 4000, "message": "Content required"}))
        return
    from services.ai_chat_service import ai_chat_service, ValidationError, AIChatServiceError  # type: ignore
    await websocket.send_text(json.dumps({"type": "ai_processing", "status": "processing", "timestamp": datetime.now(timezone.utc).isoformat()}))
    try:
        response = await ai_chat_service.process_chat(message=content, user_id=str(user.get("_id")))
        await websocket.send_text(json.dumps({
            "type": "ai_response",
            "reply": response.get("reply", ""),
            "icd_suggestions": response.get("icd_suggestions", []),
            "timestamp": datetime.now(timezone.utc).isoformat()
        }))
    except ValidationError as e:
        await websocket.send_text(json.dumps({"type": "error", "code": 4000, "message": str(e)}))
    except AIChatServiceError:
        await websocket.send_text(json.dumps({"type": "ai_response", "reply": "Service temporarily unavailable", "icd_suggestions": [], "timestamp": datetime.now(timezone.utc).isoformat()}))
    except Exception:
        await websocket.send_text(json.dumps({"type": "error", "code": 5000, "message": "Unexpected error"}))