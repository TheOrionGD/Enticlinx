"""
Verification script for EntityEase Clinical Assistant.
Tests mode detection, Groq integration, and structured response format.
"""

import asyncio
import os
import sys

# Add backend to path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from services.clinical_assistant_service import clinical_assistant
from database.mongodb import connect_to_mongo

async def verify_assistant():
    print("Connecting to MongoDB...")
    await connect_to_mongo()
    
    # Mock user
    mock_user = {
        "_id": "60d5f9b9e5b5f54d88e8e8e8",
        "email": "doctor@example.com",
        "role": "DOCTOR"
    }
    
    print("\n--- TEST 1: General Chat ---")
    query1 = "Hi, how can you help me today?"
    resp1 = await clinical_assistant.process_query(query1, mock_user)
    print(f"Query: {query1}")
    print(f"Mode: {resp1['mode']}")
    print(f"Provider: {resp1['provider']}")
    print(f"Reply: {resp1['reply']}")
    
    print("\n--- TEST 2: Clinical Intelligence Mode ---")
    query2 = "What does chest pain indicate in my notes?"
    resp2 = await clinical_assistant.process_query(query2, mock_user)
    print(f"Query: {query2}")
    print(f"Mode: {resp2['mode']}")
    print(f"Provider: {resp2['provider']}")
    print(f"Reply: {resp2['reply']}")
    
    print("\n--- TEST 3: Synonym Normalization ---")
    query3 = "Patient is experiencing SOB and fever."
    resp3 = await clinical_assistant.process_query(query3, mock_user)
    print(f"Query: {query3}")
    print(f"Mode: {resp3['mode']}")
    print(f"Reply: {resp3['reply']}")

if __name__ == "__main__":
    asyncio.run(verify_assistant())
