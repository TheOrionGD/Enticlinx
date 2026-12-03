import asyncio
import sys
import os
from datetime import datetime, timezone

# Add parent directory to path to import app modules
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from motor.motor_asyncio import AsyncIOMotorClient
from core.config import settings
from utils.password import hash_password
from core.roles import Role

async def seed_users():
    print(f"Connecting to MongoDB at {settings.MONGODB_URI}...")
    client = AsyncIOMotorClient(settings.MONGODB_URI)
    db = client[settings.DATABASE_NAME]
    
    users = [
        ("admin@example.com", "admin123", "admin_user", Role.ADMIN),
        ("nurse@example.com", "nurse123", "nurse_user", Role.NURSE),
        ("auditor@example.com", "auditor123", "auditor_user", Role.AUDITOR),
        ("doctor@example.com", "doctor123", "doctor_user", Role.DOCTOR),
        ("coder@example.com", "coder123", "coder_user", Role.CODER),
    ]
    
    for email, password, username, role in users:
        existing_user = await db.users.find_one({"email": email})
        password_hash = hash_password(password)
        now = datetime.now(timezone.utc)
        
        if existing_user:
            print(f"Updating existing user: {email} ({role.value})")
            await db.users.update_one(
                {"_id": existing_user["_id"]},
                {
                    "$set": {
                        "password_hash": password_hash,
                        "updated_at": now,
                        "status": "active",
                        "role": role.value
                    }
                }
            )
        else:
            print(f"Creating new user: {email} ({role.value})")
            user_data = {
                "username": username,
                "email": email,
                "password_hash": password_hash,
                "role": role.value,
                "created_by": "system_init",
                "status": "active",
                "created_at": now,
                "updated_at": now
            }
            await db.users.insert_one(user_data)
    
    print("SUCCESS: Workflow users seeded successfully.")
    client.close()

if __name__ == "__main__":
    asyncio.run(seed_users())
