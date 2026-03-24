# Firebase Authentication Testing Guide

## Overview

This guide provides comprehensive instructions for testing Firebase authentication in the EntityEase backend, including REST and WebSocket endpoints.

## Prerequisites

1. **Firebase Project Setup**:
   - A Firebase project with Authentication enabled
   - Service account credentials (`serviceAccountKey.json`)
   - API key configured for your project

2. **Backend Setup**:
   ```bash
   cd Backend
   pip install -r requirements.txt
   ```

3. **Environment Configuration**:
   ```bash
   # Create .env file with Firebase settings
   VITE_FIREBASE_PROJECT_ID=your-project-id
   VITE_FIREBASE_API_KEY=your-api-key
   VITE_GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json
   ```

---

## Quick Start: Generate Test Token

### Option 1: Using the CLI Tool (Recommended)

```bash
cd Backend

# Generate a test token for a clinician
python -m utils.test_token_generator --role clinician

# Generate for admin
python -m utils.test_token_generator --role admin

# Custom UID and email
python -m utils.test_token_generator --role clinician --uid my_user_001 --email clinician@example.com

# JSON output for programmatic use
python -m utils.test_token_generator --role clinician --json
```

### Option 2: Programmatic Generation

```python
import asyncio
from utils.test_token_generator import generate_test_token

async def main():
    result = await generate_test_token(role="clinician")
    print(f"Token: {result['firebase_token']}")
    print(f"UID: {result['uid']}")
    
asyncio.run(main())
```

---

## Testing REST Endpoints

### 1. Test Chat Endpoint (`/api/v1/chat`)

#### Using curl (PowerShell)

```powershell
# Store the token in a variable (generated from test_token_generator.py)
$TOKEN = "your-firebase-token-here"

# Test the chat endpoint
curl -X POST "http://localhost:8000/api/v1/chat" `
     -H "Authorization: Bearer $TOKEN" `
     -H "Content-Type: application/json" `
     -d '{"message": "What are the symptoms of pneumonia?", "context": {"patient_age": 65}}'
```

#### Using PowerShell (Native)

```powershell
# Generate token first
$tokenResult = python -m utils.test_token_generator --role clinician --json | ConvertFrom-Json

# Test chat endpoint
$headers = @{
    "Authorization" = "Bearer $($tokenResult.firebase_token)"
    "Content-Type" = "application/json"
}

$body = @{
    message = "What are the symptoms of pneumonia?"
    context = @{ patient_age = 65 }
} | ConvertTo-Json

$response = Invoke-RestMethod -Uri "http://localhost:8000/api/v1/chat" `
                              -Method Post `
                              -Headers $headers `
                              -Body $body

$response | ConvertTo-Json -Depth 10
```

#### Using curl (Bash/Linux/macOS)

```bash
# Get token from generator
TOKEN=$(python -m utils.test_token_generator --role clinician --json | jq -r '.firebase_token')

# Test chat endpoint
curl -X POST "http://localhost:8000/api/v1/chat" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "message": "What are the symptoms of pneumonia?",
    "context": {"patient_age": 65}
  }'
```

### 2. Test Other REST Endpoints

```powershell
# Health check (no auth required)
curl http://localhost:8000/api/v1/health

# Get conversation summary (requires auth)
curl -X GET "http://localhost:8000/api/v1/chat/{user_id}/summary" `
     -H "Authorization: Bearer $TOKEN"
```

---

## Testing WebSocket Endpoints

### 1. Using Python with websockets

```python
import asyncio
import json
import websockets

async def test_websocket():
    # Get token
    from utils.test_token_generator import generate_test_token
    result = await generate_test_token(role="clinician")
    token = result['firebase_token']
    
    # Connect to WebSocket
    uri = f"ws://localhost:8000/api/v1/ws/clinician?token={token}"
    
    async with websockets.connect(uri) as ws:
        print(f"Connected to {uri}")
        
        # Receive welcome message
        welcome = await ws.recv()
        print(f"Welcome: {welcome}")
        
        # Send AI chat message
        await ws.send(json.dumps({
            "type": "ai_chat",
            "content": "What are the symptoms of pneumonia?"
        }))
        
        # Receive response
        while True:
            msg = await ws.recv()
            data = json.loads(msg)
            print(f"Received: {json.dumps(data, indent=2)}")
            
            if data.get("type") == "ai_response":
                break

asyncio.run(test_websocket())
```

### 2. Using PowerShell (WebSocket)

```powershell
# Install WebSocket client for PowerShell
Install-Module -Name PSEventStore -Force

# Note: PowerShell 7+ has built-in WebSocket support
$uri = "ws://localhost:8000/api/v1/ws/clinician?token=$TOKEN"

$ws = New-Object System.Net.WebSockets.ClientWebSocket
$ct = [Threading.CancellationToken]::None

await $ws.ConnectAsync($uri, $ct)

# Send message
$message = '{"type": "ai_chat", "content": "Hello!"}'
$bytes = [Text.Encoding]::UTF8.GetBytes($message)
$ws.SendAsync($bytes, 'Text', $true, $ct)

# Receive response
$buffer = New-Object byte[] 4096
$result = await $ws.ReceiveAsync($buffer, $ct)
$response = [Text.Encoding]::UTF8.GetString($buffer, 0, $result.Count)
```

### 3. Browser Console (JavaScript)

```javascript
// Get token from your auth system or generate via test_token_generator.py
const token = "your-firebase-token";

const ws = new WebSocket(`ws://localhost:8000/api/v1/ws/clinician?token=${token}`);

ws.onopen = () => {
    console.log("Connected!");
    
    // Send AI chat message
    ws.send(JSON.stringify({
        type: "ai_chat",
        content: "What are the symptoms of pneumonia?"
    }));
};

ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    console.log("Received:", data);
    
    if (data.type === "ai_response") {
        console.log("AI Response:", data.reply);
        ws.close();
    }
};

ws.onerror = (error) => {
    console.error("WebSocket error:", error);
};
```

---

## Troubleshooting

### Error: "Invalid or expired Firebase token"

**Causes and Solutions:**

1. **Firebase SDK not initialized**:
   ```
   Check logs for: "Firebase Admin SDK not initialized"
   
   Solution: Ensure serviceAccountKey.json exists and is valid
   ```

2. **Token expired**:
   ```
   Solution: Generate a new token using test_token_generator.py
   Tokens expire after the specified time (default 24 hours)
   ```

3. **Token not in correct format**:
   ```
   Solution: Ensure token is passed as "Bearer <token>" in Authorization header
   For WebSocket: Pass as query parameter "token=<token>"
   ```

4. **User not found in database**:
   ```
   Solution: Create user in MongoDB or use --json flag to get DB user details
   ```

### Error: "Authentication service unavailable"

**Causes and Solutions:**

1. **Firebase credentials not set**:
   ```bash
   # Set environment variable
   export GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json
   
   # Or in PowerShell
   $env:GOOGLE_APPLICATION_CREDENTIALS = ".\serviceAccountKey.json"
   ```

2. **Invalid service account key**:
   ```bash
   # Validate JSON format
   python -c "import json; json.load(open('serviceAccountKey.json'))"
   ```

### WebSocket Error Codes

| Code | Meaning | Solution |
|------|---------|----------|
| 4001 | Missing token | Pass token via query param or header |
| 4002 | Invalid token | Check token validity, regenerate if needed |
| 4003 | Insufficient permissions | User role doesn't match channel |
| 4004 | Token expired | Re-authenticate and get new token |
| 4408 | Role mismatch | Channel requires different role |

---

## Debugging Authentication

### Enable Verbose Logging

```python
# In your environment
export LOG_LEVEL=DEBUG

# Or in Python
import logging
logging.getLogger('utils.firebase_auth').setLevel(logging.DEBUG)
```

### Test Token Verification Directly

```python
import asyncio
from core.security import verify_token_detailed

async def test_verify():
    token = "your-token-here"
    result, error = await verify_token_detailed(token)
    
    if error:
        print(f"Verification failed: {error}")
    else:
        print(f"Verified! UID: {result.get('uid')}")

asyncio.run(test_verify())
```

### Test Firebase SDK Connection

```python
import firebase_admin
from firebase_admin import credentials

# Initialize Firebase
cred = credentials.Certificate('./serviceAccountKey.json')
firebase_admin.initialize_app(cred)

# List users (requires appropriate permissions)
from firebase_admin import auth
users = auth.list_users()
for user in users.iterate():
    print(f"User: {user.uid}, Email: {user.email}")
```

---

## Role-Based Access Control

### Role Hierarchy

| Role | REST Access | WebSocket Channels | Notes |
|------|-------------|-------------------|-------|
| `admin` | Full access | All channels | Universal access |
| `clinician` | Clinical endpoints | `/ws/clinician` | Main user role |
| `auditor` | Read-only endpoints | `/ws/auditor` | Audit access |

### Testing Role Restrictions

```powershell
# Generate token for each role
$clinician = python -m utils.test_token_generator --role clinician --json | ConvertFrom-Json
$auditor = python -m utils.test_token_generator --role auditor --json | ConvertFrom-Json

# Clinician can access chat
curl -X POST "http://localhost:8000/api/v1/chat" `
     -H "Authorization: Bearer $($clinician.firebase_token)" `
     -H "Content-Type: application/json" `
     -d '{"message": "test"}'

# Auditor cannot access chat (403 Forbidden)
curl -X POST "http://localhost:8000/api/v1/chat" `
     -H "Authorization: Bearer $($auditor.firebase_token)" `
     -H "Content-Type: application/json" `
     -d '{"message": "test"}'
```

---

## Production Checklist

Before deploying to production:

- [ ] Remove all test tokens and credentials
- [ ] Enable Firebase token revocation checking (`check_revoked=True`)
- [ ] Set up proper CORS origins
- [ ] Enable rate limiting
- [ ] Configure proper logging levels (INFO, not DEBUG)
- [ ] Set up token refresh mechanism for long-lived sessions
- [ ] Validate all custom claims in production

---

## Additional Resources

- [Firebase Admin SDK Documentation](https://firebase.google.com/docs/admin)
- [FastAPI WebSocket Documentation](https://fastapi.tiangolo.com/advanced/websockets/)
- [EntityEase Architecture](https://github.com/your-repo/entityease)
