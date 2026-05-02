import os
import asyncio
import datetime
from core.config import settings
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId

async def main():
    client = AsyncIOMotorClient(settings.MONGODB_URI)
    db = client[settings.DATABASE_NAME]
    cols = await db.list_collection_names()
    print('cols before', cols)
    for col in cols:
        if not col.startswith('system.'):
            await db[col].drop()
    print('cols after drop', await db.list_collection_names())
    await db.users.insert_one({
        '_id': ObjectId('507f1f77bcf86cd799439012'),
        'username': 'admin',
        'email': 'admin@entityease.com',
        'password_hash': 'x',
        'role': 'admin',
        'status': 'active',
        'created_at': datetime.datetime.now(datetime.timezone.utc)
    })
    print('insert1 ok')
    await db.users.insert_one({
        '_id': ObjectId('507f1f77bcf86cd799439011'),
        'username': 'doctor',
        'email': 'doctor@example.com',
        'password_hash': 'x',
        'role': 'doctor',
        'status': 'active',
        'created_at': datetime.datetime.now(datetime.timezone.utc)
    })
    print('insert2 ok')
    client.close()

asyncio.run(main())
