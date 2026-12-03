"""
Production-Ready WebSocket Module
- Session-based authentication
- Role-based access (admin, doctor, nurse, patient, staff)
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
    authenticate_and_authorize_websocket
)
from services.presence_service import get_presence_service  # type: ignore

logger = structlog.get_logger()

# ── Connection Manager ────────────────────────────────────────────────────────

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []
        self.user_connections: Dict[str, WebSocket] = {}
        self.role_connections: Dict[str, List[WebSocket]] = {}
        self._lock: Optional[asyncio.Lock] = None
        self._lock_loop: Optional[asyncio.AbstractEventLoop] = None

    @property
    def lock(self) -> asyncio.Lock:
        loop = asyncio.get_event_loop()
        if self._lock is None or self._lock_loop != loop:
            self._lock = asyncio.Lock()
            self._lock_loop = loop
        return self._lock

    async def connect_user(self, websocket: WebSocket, user_id: str, role: str):
        async with self.lock:
            self.active_connections.append(websocket)
            self.user_connections[user_id] = websocket
            if role not in self.role_connections:
                self.role_connections[role] = []
            self.role_connections[role].append(websocket)
        logger.info("User connected", user_id=user_id, role=role)

    async def disconnect_user(self, user_id: str):
        async with self.lock:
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
        async with self.lock:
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
            async with self.lock:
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
        async with self.lock:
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
    # Broadcast to staff
    await manager.broadcast(message, role_filter="staff")
    # Also broadcast to admins
    await manager.broadcast(message, role_filter="admin")

router = APIRouter(tags=["WebSocket"])

# ── Generic Multi-Role WebSocket Endpoint ─────────────────────────────────────

@router.websocket("/{role}")
async def websocket_endpoint(websocket: WebSocket, role: str):
    """
    Generic WebSocket for admin, doctor, nurse, patient, staff.
    Connect via: ws://host:port/ws/admin or ws://host:port/ws/doctor
    
    Handles:
    - Real-time presence tracking
    - Chat messaging
    - AI chat integration
    - Typing indicators
    """
    client_host = websocket.client.host if websocket.client else "unknown"
    logger.info("WebSocket connection attempt", role=role, client=client_host)
    
    await websocket.accept()  # Accept first to prevent 403
    user_id = None
    user = None
    presence_service = get_presence_service()

    try:
        # Authenticate & authorize via Session (Single Authority)
        user = await authenticate_and_authorize_websocket(websocket, required_role=role)
        
        # Use MongoDB _id as the primary reference for the connection manager
        mongodb_id = str(user.get("_id"))
        user_id = mongodb_id  # For tracking in finally block
        await manager.connect_user(websocket, mongodb_id, role)
        
        # Register user as online in presence service
        email = user.get("email", "unknown")
        display_name = user.get("name") or email.split("@")[0] or "unknown"
        presence_info = presence_service.user_joined(
            user_id=mongodb_id,
            email=email,
            display_name=display_name,
            role=role
        )

        # Send welcome message
        await websocket.send_text(json.dumps({
            "type": "connected",
            "status": "success",
            "role": role,
            "user_id": mongodb_id,
            "email": email,
            "display_name": display_name,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "message": f"Connected to {role} realtime channel"
        }))
        
        # Broadcast presence update to all users in role
        presence_msg = {
            "type": "user_online",
            "user": presence_info.to_dict(),
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
        await manager.broadcast(presence_msg, role_filter=role)
        
        # Send current online users list
        online_users = presence_service.get_role_presence(role)
        await websocket.send_text(json.dumps({
            "type": "online_users",
            "users": [u.to_dict() for u in online_users],
            "count": len(online_users),
            "timestamp": datetime.now(timezone.utc).isoformat()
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
            elif msg_type == "presence_update":
                await _handle_presence_update(websocket, msg, user, manager, presence_service)
            elif msg_type == "typing":
                await _handle_typing_indicator(websocket, msg, user, manager)
            elif msg_type == "ai_chat":
                await _handle_ai_chat(websocket, msg, user, manager, presence_service)
            elif msg_type == "chat_message":
                await _handle_chat_message(websocket, msg, user, manager)
            else:
                await websocket.send_text(json.dumps({"type": "error", "code": 4000, "message": f"Unknown type: {msg_type}"}))

    except WebSocketDisconnect:
        logger.info("Client disconnected", user_id=user_id)
    finally:
        if user_id and isinstance(user_id, str):
            await manager.disconnect_user(user_id)
            
            # Mark user as offline in presence service
            presence_service.user_left(user_id)
            
            # Broadcast presence update to all users in role
            offline_msg = {
                "type": "user_offline",
                "user_id": user_id,
                "email": user.get("email", "unknown") if user else "unknown",
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
            if role:
                await manager.broadcast(offline_msg, role_filter=role)

# ── Presence Handlers ───────────────────────────────────────────────────────

async def _handle_presence_update(
    websocket: WebSocket,
    msg: dict,
    user: dict,
    ws_manager: ConnectionManager,
    presence_service
):
    """Handle presence status updates"""
    user_id = str(user.get("_id"))
    activity = msg.get("activity")  # e.g., "viewing_note", "extracting", "reading_audit"
    
    if activity:
        # Update activity in presence service
        presence_info = presence_service.update_activity(user_id, activity)
        
        # Broadcast activity update to all users in role
        if presence_info:
            activity_msg = {
                "type": "user_activity",
                "user": presence_info.to_dict(),
                "timestamp": datetime.now(timezone.utc).isoformat()
            }
            await ws_manager.broadcast(activity_msg, role_filter=user.get("role"))
            
            logger.debug(
                "Activity updated",
                user_id=user_id,
                activity=activity
            )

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

async def _handle_ai_chat(websocket: WebSocket, msg: dict, user: dict, ws_manager: ConnectionManager, presence_service=None):
    content = msg.get("content")
    if not content:
        await websocket.send_text(json.dumps({"type": "error", "code": 4000, "message": "Content required"}))
        return
    
    # Update presence to show AI interaction
    if presence_service:
        user_id = str(user.get("_id"))
        presence_service.update_activity(user_id, "chatting_with_ai")
    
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
