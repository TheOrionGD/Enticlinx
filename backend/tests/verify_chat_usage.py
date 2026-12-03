import asyncio
import httpx

async def test_chat():
    print("Testing AI Chat Endpoint...")
    
    # We will simulate a local request using the test client or actual httpx if server is running
    # To run this independently of a running server, it's easier to mock or use FastAPI TestClient
    from fastapi.testclient import TestClient
    import sys
    import os
    
    # Add parent dir to path to import main
    sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    from main import app
    
    client = TestClient(app)
    
    # Needs authentication... wait, the chat endpoint requires Role.CLINICIAN.
    # Let me use the fake auth if possible, or bypass it.
    # In earlier conversations, user might be mocked. Let's just test ai_chat_service directly first.
    
    from services.ai_chat_service import ai_chat_service
    
    response = await ai_chat_service.process_chat("Patient has a severe headache")
    print(response)

if __name__ == "__main__":
    asyncio.run(test_chat())
