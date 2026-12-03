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

async def seed_admin():
    print(f"Connecting to MongoDB at {settings.MONGODB_URI}...")
    client = AsyncIOMotorClient(settings.MONGODB_URI)
    db = client[settings.DATABASE_NAME]
    
    admin_email = "admin@enticlinx.ai"
    admin_password = "admin@enticlinx"
    admin_username = "admin"
    
    # Check if user exists
    existing_user = await db.users.find_one({"email": admin_email})
    
    password_hash = hash_password(admin_password)
    
    if existing_user:
        print(f"Updating existing admin user: {admin_email}")
        await db.users.update_one(
            {"_id": existing_user["_id"]},
            {
                "$set": {
                    "password_hash": password_hash,
                    "updated_at": datetime.now(timezone.utc),
                    "is_active": True,
                    "role": Role.ADMIN.value
                }
            }
        )
    else:
        print(f"Creating new admin user: {admin_email}")
        now = datetime.now(timezone.utc)
        user_data = {
            "username": admin_username,
            "email": admin_email,
            "password_hash": password_hash,
            "role": Role.ADMIN.value,
            "created_by": "system_init",
            "is_active": True,
            "created_at": now,
            "updated_at": now
        }
        await db.users.insert_one(user_data)
    
    print("SUCCESS: Admin user seeded successfully.")
    client.close()

if __name__ == "__main__":
    asyncio.run(seed_admin())
