from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, HTTPException
from typing import List
from core.response import SuccessResponse
from middleware.auth_middleware import get_current_user
from core.roles import Role
import json
import structlog
from database.mongodb import get_db

logger = structlog.get_logger()

class ConnectionManager:
    def __init__(self):
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket, role: str):
        await websocket.accept()
        self.active_connections.append(websocket)
        logger.info(f"WebSocket connected: {role}", connection_id=id(websocket))

    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)
        logger.info("WebSocket disconnected")

    async def broadcast(self, message: dict, role_filter: str = None):
        disconnected = []
        for connection in self.active_connections:
            try:
                # Simple role filter - in prod use rooms/channels
                await connection.send_text(json.dumps(message))
            except Exception:
                disconnected.append(connection)
        for conn in disconnected:
            self.disconnect(conn)

manager = ConnectionManager()

router = APIRouter(prefix="/ws", tags=["WebSocket"])

@router.websocket("/{role}")
async def websocket_endpoint(websocket: WebSocket, role: str, user: dict = Depends(get_current_user)):
    if user["role"] != role and user["role"] != Role.ADMIN:
        await websocket.close(code=1008)  # Policy violation
        return
    
    try:
        await manager.connect(websocket, role)
        
        # Send initial data
        await websocket.send_text(json.dumps({
            "type": "connected",
            "role": role,
            "message": f"Connected to {role} realtime channel"
        }))
        
        # Listen for pings/subscriptions
        while True:
            data = await websocket.receive_text()
            msg = json.loads(data)
            if msg.get("type") == "subscribe":
                logger.info(f"User {user['id']} subscribed to {msg.get('channel')}")
                # Handle channel-specific logic
            
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        logger.error("WS error", error=str(e))
        try:
            await websocket.close(code=1011)
        except:
            pass

# Broadcast helpers - call from services on events
async def broadcast_audit_update(extraction_id: str, action: str, role: str = "auditor"):
    """Call from audit_service after review"""
    message = {
        "type": "audit_update",
        "extraction_id": extraction_id,
        "action": action,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await manager.broadcast(message, role_filter=role)

async def broadcast_extraction_complete(note_id: str, role: str = "clinician"):
    """New extraction ready for review"""
    message = {
        "type": "extraction_complete",
        "note_id": note_id,
        "status": "ready_for_review",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await manager.broadcast(message, role_filter=role)

