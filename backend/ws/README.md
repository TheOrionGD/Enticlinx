# EntityEase WebSocket Endpoints

MongoDB ID-based WebSocket authentication for role-specific real-time communication.

## Overview

This package provides three WebSocket endpoints, each restricted to a specific user based on their MongoDB `_id`. No JWT verification is required—authentication is performed by matching the `user_id` query parameter against hardcoded MongoDB IDs.

## Fixed Users

| Role | MongoDB _id | Name | Endpoint |
|------|-------------|------|----------|
| Clinician | `69bfae6ed6628ab854c1d752` | Dr. Gangash | `/ws/clinician` |
| Admin | `69bfae6ed6628ab854c1d753` | System Admin | `/ws/admin` |
| Auditor | `69bfae6fd6628ab854c1d754` | Audit Officer | `/ws/auditor` |

## Features

- ✅ **MongoDB ID Authentication**: Simple query parameter-based authentication
- ✅ **Role-Specific Endpoints**: Each role has a dedicated WebSocket endpoint
- ✅ **Structured Logging**: Uses `structlog` for comprehensive logging
- ✅ **RFC 6455 Compliance**: Accepts connection before validation
- ✅ **Proper Error Handling**: WebSocket close code 1008 for unauthorized access
- ✅ **Exception Safety**: Catches disconnects and unexpected errors

## Installation

Ensure `structlog` is installed:

```bash
pip install structlog
```

## Usage

### Basic Integration

```python
from fastapi import FastAPI
from ws.clinician import websocket_endpoint as clinician_ws
from ws.auditor import websocket_endpoint as auditor_ws
from ws.admin import websocket_endpoint as admin_ws

app = FastAPI()

# Register WebSocket routes
app.websocket_route("/ws/clinician")(clinician_ws)
app.websocket_route("/ws/auditor")(auditor_ws)
app.websocket_route("/ws/admin")(admin_ws)
```

### Alternative Import

```python
from ws import clinician_ws, auditor_ws, admin_ws

app.websocket_route("/ws/clinician")(clinician_ws)
app.websocket_route("/ws/auditor")(auditor_ws)
app.websocket_route("/ws/admin")(admin_ws)
```

## Connection Examples

### Valid Connections

```bash
# Clinician
wscat -c "ws://localhost:8000/ws/clinician?user_id=69bfae6ed6628ab854c1d752"

# Auditor
wscat -c "ws://localhost:8000/ws/auditor?user_id=69bfae6fd6628ab854c1d754"

# Admin
wscat -c "ws://localhost:8000/ws/admin?user_id=69bfae6ed6628ab854c1d753"
```

### JavaScript Client

```javascript
// Clinician connection
const clinicianWs = new WebSocket(
  'ws://localhost:8000/ws/clinician?user_id=69bfae6ed6628ab854c1d752'
);

clinicianWs.onopen = () => {
  console.log('Connected as clinician');
  clinicianWs.send('Hello from clinician');
};

clinicianWs.onmessage = (event) => {
  console.log('Received:', event.data);
};

clinicianWs.onclose = (event) => {
  console.log('Disconnected:', event.code, event.reason);
};
```

### Python Client

```python
import asyncio
import websockets

async def connect_clinician():
    uri = "ws://localhost:8000/ws/clinician?user_id=69bfae6ed6628ab854c1d752"
    async with websockets.connect(uri) as websocket:
        await websocket.send("Hello from clinician")
        response = await websocket.recv()
        print(f"Received: {response}")

asyncio.run(connect_clinician())
```

## Authentication Flow

1. **Connection Accepted**: WebSocket connection is accepted first (RFC 6455)
2. **Parameter Extraction**: `user_id` is extracted from query parameters
3. **Validation**: `user_id` is validated against the allowed ID for that endpoint
4. **Authorization Decision**:
   - ✅ **Valid**: Connection stays open, logs success
   - ❌ **Invalid**: Connection closed with code 1008, logs rejection

## Rejection Scenarios

Connections are rejected with **WebSocket close code 1008** in these cases:

### Missing user_id

```bash
# Missing user_id parameter
wscat -c "ws://localhost:8000/ws/clinician"
# Result: Connection closed (1008) - "Unauthorized user or role mismatch"
```

### Wrong user_id

```bash
# Wrong user_id for clinician endpoint
wscat -c "ws://localhost:8000/ws/clinician?user_id=69bfae6ed6628ab854c1d753"
# Result: Connection closed (1008) - "Unauthorized user or role mismatch"
```

### Role Mismatch

```bash
# Auditor ID on clinician endpoint
wscat -c "ws://localhost:8000/ws/clinician?user_id=69bfae6fd6628ab854c1d754"
# Result: Connection closed (1008) - "Unauthorized user or role mismatch"
```

## Logging

All endpoints use `structlog` for structured logging:

### Accepted Connection

```json
{
  "event": "connection_accepted",
  "user_id": "69bfae6ed6628ab854c1d752",
  "role": "clinician",
  "name": "Dr. Gangash",
  "client_host": "127.0.0.1",
  "endpoint": "/ws/clinician",
  "timestamp": "2026-03-24T19:57:00.000Z",
  "level": "info"
}
```

### Rejected Connection

```json
{
  "event": "connection_rejected",
  "reason": "User ID does not match allowed clinician ID",
  "provided_user_id": "invalid_id",
  "expected_user_id": "69bfae6ed6628ab854c1d752",
  "client_host": "127.0.0.1",
  "endpoint": "/ws/clinician",
  "timestamp": "2026-03-24T19:57:00.000Z",
  "level": "warning"
}
```

### Client Disconnection

```json
{
  "event": "client_disconnected",
  "user_id": "69bfae6ed6628ab854c1d752",
  "role": "clinician",
  "client_host": "127.0.0.1",
  "timestamp": "2026-03-24T19:58:00.000Z",
  "level": "info"
}
```

### Unexpected Error

```json
{
  "event": "websocket_error",
  "error_type": "ValueError",
  "error_message": "Invalid message format",
  "user_id": "69bfae6ed6628ab854c1d752",
  "role": "clinician",
  "client_host": "127.0.0.1",
  "timestamp": "2026-03-24T19:58:00.000Z",
  "level": "error"
}
```

## Testing

### Run Example Server

```bash
cd Backend
python -m ws.example_integration
```

Then open http://localhost:8000 in your browser for an interactive test interface.

### Manual Testing with wscat

```bash
# Install wscat
npm install -g wscat

# Test valid connection
wscat -c "ws://localhost:8000/ws/clinician?user_id=69bfae6ed6628ab854c1d752"

# Test invalid connection
wscat -c "ws://localhost:8000/ws/clinician?user_id=wrong_id"
```

### Automated Testing

```python
import pytest
from fastapi.testclient import TestClient
from ws.example_integration import app

def test_clinician_valid_connection():
    client = TestClient(app)
    with client.websocket_connect(
        "/ws/clinician?user_id=69bfae6ed6628ab854c1d752"
    ) as websocket:
        websocket.send_text("Hello")
        data = websocket.receive_text()
        assert "Clinician echo" in data

def test_clinician_invalid_user_id():
    client = TestClient(app)
    with pytest.raises(Exception):  # Connection should be rejected
        with client.websocket_connect(
            "/ws/clinician?user_id=invalid_id"
        ) as websocket:
            pass

def test_clinician_missing_user_id():
    client = TestClient(app)
    with pytest.raises(Exception):  # Connection should be rejected
        with client.websocket_connect("/ws/clinician") as websocket:
            pass
```

## File Structure

```
Backend/ws/
├── __init__.py              # Package exports
├── clinician.py             # Clinician WebSocket endpoint
├── auditor.py               # Auditor WebSocket endpoint
├── admin.py                 # Admin WebSocket endpoint
├── example_integration.py   # Example FastAPI integration
└── README.md                # This file
```

## Customization

### Modify Message Handling

Each endpoint has a message loop that echoes messages back. Customize this behavior:

```python
# In clinician.py, auditor.py, or admin.py
while True:
    try:
        data = await websocket.receive_text()
        
        # Custom message processing
        if data.startswith("command:"):
            result = process_command(data)
            await websocket.send_json(result)
        else:
            await websocket.send_text(f"Echo: {data}")
            
    except WebSocketDisconnect:
        logger.info("client_disconnected", user_id=user_id)
        raise
```

### Add Broadcast Functionality

```python
# Store active connections
active_connections: dict[str, list[WebSocket]] = {
    "clinician": [],
    "auditor": [],
    "admin": []
}

# In websocket_endpoint, after successful auth:
active_connections[CLINICIAN_ROLE].append(websocket)

# Broadcast to all clinicians
async def broadcast_to_clinicians(message: str):
    for connection in active_connections["clinician"]:
        await connection.send_text(message)
```

## Security Considerations

1. **No JWT Required**: This implementation uses simple MongoDB ID matching
2. **Fixed Users**: Only three hardcoded users can connect
3. **Query Parameter Auth**: User ID is passed in URL (visible in logs)
4. **No Token Expiry**: Connections remain valid until closed
5. **Production Use**: Consider adding:
   - Rate limiting per user
   - Connection timeout
   - Message size limits
   - TLS/WSS encryption

## Troubleshooting

### Connection Immediately Closes

**Symptom**: Connection closes right after opening

**Causes**:
- Missing `user_id` parameter
- Wrong `user_id` for the endpoint
- Network/firewall issues

**Solution**: Check the `user_id` matches the allowed ID for that endpoint

### No Logs Appearing

**Symptom**: No structured logs in console

**Cause**: `structlog` not configured

**Solution**: Configure structlog in your main application:

```python
import structlog

structlog.configure(
    processors=[
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.add_log_level,
        structlog.processors.JSONRenderer(),
    ],
    logger_factory=structlog.PrintLoggerFactory(),
)
```

### Connection Hangs

**Symptom**: Connection opens but no messages received

**Cause**: Message loop waiting for input

**Solution**: Send a message from the client to trigger echo response

## License

Part of the EntityEase project.
