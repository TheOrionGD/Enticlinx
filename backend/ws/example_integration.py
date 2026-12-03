"""
Example integration of WebSocket endpoints with FastAPI application.

This file demonstrates how to integrate the role-specific WebSocket endpoints
into a FastAPI application with MongoDB ID-based authentication.

Run this example:
    uvicorn ws.example_integration:app --reload --host 0.0.0.0 --port 8000

Test connections:
    # Clinician
    wscat -c "ws://localhost:8000/ws/clinician?user_id=69bfae6ed6628ab854c1d752"

    # Auditor
    wscat -c "ws://localhost:8000/ws/auditor?user_id=69bfae6fd6628ab854c1d754"

    # Admin
    wscat -c "ws://localhost:8000/ws/admin?user_id=69bfae6ed6628ab854c1d753"

    # Unauthorized (should be rejected with code 1008)
    wscat -c "ws://localhost:8000/ws/clinician?user_id=invalid_id"
"""

from fastapi import FastAPI
from fastapi.responses import HTMLResponse
import structlog

# Import WebSocket endpoints
from ws.clinician import websocket_endpoint as clinician_ws
from ws.auditor import websocket_endpoint as auditor_ws
from ws.admin import websocket_endpoint as admin_ws

# Configure structured logging
structlog.configure(
    processors=[
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.processors.add_log_level,
        structlog.processors.JSONRenderer(),
    ],
    wrapper_class=structlog.make_filtering_bound_logger(logging.INFO),
    context_class=dict,
    logger_factory=structlog.PrintLoggerFactory(),
    cache_logger_on_first_use=True,
)

# Create FastAPI application
app = FastAPI(
    title="Enticlinx WebSocket API",
    description="Role-specific WebSocket endpoints with MongoDB ID authentication",
    version="1.0.0",
)

# Register WebSocket routes
app.websocket_route("/ws/clinician")(clinician_ws)
app.websocket_route("/ws/auditor")(auditor_ws)
app.websocket_route("/ws/admin")(admin_ws)


@app.get("/", response_class=HTMLResponse)
async def root():
    """Root endpoint with WebSocket testing interface."""
    return """
    <!DOCTYPE html>
    <html>
        <head>
            <title>Enticlinx WebSocket Test</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    max-width: 1200px;
                    margin: 50px auto;
                    padding: 20px;
                    background-color: #f5f5f5;
                }
                .container {
                    background: white;
                    padding: 30px;
                    border-radius: 8px;
                    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
                }
                h1 {
                    color: #333;
                    border-bottom: 3px solid #4CAF50;
                    padding-bottom: 10px;
                }
                .endpoint {
                    margin: 20px 0;
                    padding: 15px;
                    background: #f9f9f9;
                    border-left: 4px solid #4CAF50;
                }
                .endpoint h3 {
                    margin-top: 0;
                    color: #4CAF50;
                }
                button {
                    background: #4CAF50;
                    color: white;
                    border: none;
                    padding: 10px 20px;
                    border-radius: 4px;
                    cursor: pointer;
                    margin: 5px;
                }
                button:hover {
                    background: #45a049;
                }
                button.disconnect {
                    background: #f44336;
                }
                button.disconnect:hover {
                    background: #da190b;
                }
                .status {
                    padding: 10px;
                    margin: 10px 0;
                    border-radius: 4px;
                }
                .status.connected {
                    background: #d4edda;
                    color: #155724;
                }
                .status.disconnected {
                    background: #f8d7da;
                    color: #721c24;
                }
                .messages {
                    max-height: 200px;
                    overflow-y: auto;
                    background: #f5f5f5;
                    padding: 10px;
                    border-radius: 4px;
                    margin: 10px 0;
                }
                input[type="text"] {
                    width: 70%;
                    padding: 8px;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                }
                code {
                    background: #f4f4f4;
                    padding: 2px 6px;
                    border-radius: 3px;
                    font-family: monospace;
                }
            </style>
        </head>
        <body>
            <div class="container">
                <h1>Enticlinx WebSocket Test Interface</h1>
                <p>Test the role-specific WebSocket endpoints with MongoDB ID authentication.</p>

                <div class="endpoint">
                    <h3>Clinician Endpoint</h3>
                    <p><strong>User ID:</strong> <code>69bfae6ed6628ab854c1d752</code></p>
                    <p><strong>Role:</strong> clinician | <strong>Name:</strong> Dr. Gangash</p>
                    <div id="clinician-status" class="status disconnected">Disconnected</div>
                    <button onclick="connectClinician()">Connect</button>
                    <button onclick="disconnectClinician()" class="disconnect">Disconnect</button>
                    <br><br>
                    <input type="text" id="clinician-input" placeholder="Type message...">
                    <button onclick="sendClinician()">Send</button>
                    <div id="clinician-messages" class="messages"></div>
                </div>

                <div class="endpoint">
                    <h3>Auditor Endpoint</h3>
                    <p><strong>User ID:</strong> <code>69bfae6fd6628ab854c1d754</code></p>
                    <p><strong>Role:</strong> auditor | <strong>Name:</strong> Audit Officer</p>
                    <div id="auditor-status" class="status disconnected">Disconnected</div>
                    <button onclick="connectAuditor()">Connect</button>
                    <button onclick="disconnectAuditor()" class="disconnect">Disconnect</button>
                    <br><br>
                    <input type="text" id="auditor-input" placeholder="Type message...">
                    <button onclick="sendAuditor()">Send</button>
                    <div id="auditor-messages" class="messages"></div>
                </div>

                <div class="endpoint">
                    <h3>Admin Endpoint</h3>
                    <p><strong>User ID:</strong> <code>69bfae6ed6628ab854c1d753</code></p>
                    <p><strong>Role:</strong> admin | <strong>Name:</strong> System Admin</p>
                    <div id="admin-status" class="status disconnected">Disconnected</div>
                    <button onclick="connectAdmin()">Connect</button>
                    <button onclick="disconnectAdmin()" class="disconnect">Disconnect</button>
                    <br><br>
                    <input type="text" id="admin-input" placeholder="Type message...">
                    <button onclick="sendAdmin()">Send</button>
                    <div id="admin-messages" class="messages"></div>
                </div>
            </div>

            <script>
                let clinicianWs = null;
                let auditorWs = null;
                let adminWs = null;

                function connectClinician() {
                    const url = `ws://${window.location.host}/ws/clinician?user_id=69bfae6ed6628ab854c1d752`;
                    clinicianWs = new WebSocket(url);
                    
                    clinicianWs.onopen = () => {
                        document.getElementById('clinician-status').className = 'status connected';
                        document.getElementById('clinician-status').textContent = 'Connected';
                        addMessage('clinician', 'Connected to clinician endpoint');
                    };
                    
                    clinicianWs.onmessage = (event) => {
                        addMessage('clinician', `Received: ${event.data}`);
                    };
                    
                    clinicianWs.onclose = () => {
                        document.getElementById('clinician-status').className = 'status disconnected';
                        document.getElementById('clinician-status').textContent = 'Disconnected';
                        addMessage('clinician', 'Disconnected from clinician endpoint');
                    };
                }

                function disconnectClinician() {
                    if (clinicianWs) clinicianWs.close();
                }

                function sendClinician() {
                    const input = document.getElementById('clinician-input');
                    if (clinicianWs && input.value) {
                        clinicianWs.send(input.value);
                        addMessage('clinician', `Sent: ${input.value}`);
                        input.value = '';
                    }
                }

                function connectAuditor() {
                    const url = `ws://${window.location.host}/ws/auditor?user_id=69bfae6fd6628ab854c1d754`;
                    auditorWs = new WebSocket(url);
                    
                    auditorWs.onopen = () => {
                        document.getElementById('auditor-status').className = 'status connected';
                        document.getElementById('auditor-status').textContent = 'Connected';
                        addMessage('auditor', 'Connected to auditor endpoint');
                    };
                    
                    auditorWs.onmessage = (event) => {
                        addMessage('auditor', `Received: ${event.data}`);
                    };
                    
                    auditorWs.onclose = () => {
                        document.getElementById('auditor-status').className = 'status disconnected';
                        document.getElementById('auditor-status').textContent = 'Disconnected';
                        addMessage('auditor', 'Disconnected from auditor endpoint');
                    };
                }

                function disconnectAuditor() {
                    if (auditorWs) auditorWs.close();
                }

                function sendAuditor() {
                    const input = document.getElementById('auditor-input');
                    if (auditorWs && input.value) {
                        auditorWs.send(input.value);
                        addMessage('auditor', `Sent: ${input.value}`);
                        input.value = '';
                    }
                }

                function connectAdmin() {
                    const url = `ws://${window.location.host}/ws/admin?user_id=69bfae6ed6628ab854c1d753`;
                    adminWs = new WebSocket(url);
                    
                    adminWs.onopen = () => {
                        document.getElementById('admin-status').className = 'status connected';
                        document.getElementById('admin-status').textContent = 'Connected';
                        addMessage('admin', 'Connected to admin endpoint');
                    };
                    
                    adminWs.onmessage = (event) => {
                        addMessage('admin', `Received: ${event.data}`);
                    };
                    
                    adminWs.onclose = () => {
                        document.getElementById('admin-status').className = 'status disconnected';
                        document.getElementById('admin-status').textContent = 'Disconnected';
                        addMessage('admin', 'Disconnected from admin endpoint');
                    };
                }

                function disconnectAdmin() {
                    if (adminWs) adminWs.close();
                }

                function sendAdmin() {
                    const input = document.getElementById('admin-input');
                    if (adminWs && input.value) {
                        adminWs.send(input.value);
                        addMessage('admin', `Sent: ${input.value}`);
                        input.value = '';
                    }
                }

                function addMessage(role, message) {
                    const messagesDiv = document.getElementById(`${role}-messages`);
                    const timestamp = new Date().toLocaleTimeString();
                    messagesDiv.innerHTML += `<div>[${timestamp}] ${message}</div>`;
                    messagesDiv.scrollTop = messagesDiv.scrollHeight;
                }
            </script>
        </body>
    </html>
    """


@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "endpoints": {
            "clinician": "/ws/clinician?user_id=69bfae6ed6628ab854c1d752",
            "auditor": "/ws/auditor?user_id=69bfae6fd6628ab854c1d754",
            "admin": "/ws/admin?user_id=69bfae6ed6628ab854c1d753",
        },
    }


if __name__ == "__main__":
    import uvicorn
    import logging

    uvicorn.run(
        "ws.example_integration:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info",
    )
