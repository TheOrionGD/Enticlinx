"""
WebSocket endpoints for Enticlinx backend.

This package provides role-specific WebSocket endpoints with MongoDB ID-based authentication.
Each endpoint accepts connections only from users with specific MongoDB _ids.

Available Endpoints:
    - /ws/clinician: For clinician user (Dr. Gangash)
    - /ws/auditor: For auditor user (Audit Officer)
    - /ws/admin: For admin user (System Admin)

Usage Example:
    from fastapi import FastAPI
    from ws.clinician import websocket_endpoint as clinician_ws
    from ws.auditor import websocket_endpoint as auditor_ws
    from ws.admin import websocket_endpoint as admin_ws

    app = FastAPI()
    app.websocket_route("/ws/clinician")(clinician_ws)
    app.websocket_route("/ws/auditor")(auditor_ws)
    app.websocket_route("/ws/admin")(admin_ws)

Connection Examples:
    - Clinician: ws://localhost:8000/ws/clinician?user_id=69bfae6ed6628ab854c1d752
    - Auditor: ws://localhost:8000/ws/auditor?user_id=69bfae6fd6628ab854c1d754
    - Admin: ws://localhost:8000/ws/admin?user_id=69bfae6ed6628ab854c1d753
"""

from ws.clinician import websocket_endpoint as clinician_ws
from ws.auditor import websocket_endpoint as auditor_ws
from ws.admin import websocket_endpoint as admin_ws

__all__ = ["clinician_ws", "auditor_ws", "admin_ws"]
