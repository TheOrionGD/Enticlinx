import asyncio
import sys
import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from motor.motor_asyncio import AsyncIOMotorClient
from core.config import settings

async def check_users():
    print(f"Connecting to: {settings.DATABASE_NAME}")
    client = AsyncIOMotorClient(settings.MONGODB_URI)
    db = client[settings.DATABASE_NAME]
    
    users = await db.users.find({}).to_list(length=50)
    print(f"Total users: {len(users)}")
    for u in users:
        print(f"  email={u.get('email')} | username={u.get('username')} | role={u.get('role')} | status={u.get('status')} | pwd_hash={repr(u.get('password_hash', ''))[:40]}")
    
    client.close()

asyncio.run(check_users())
