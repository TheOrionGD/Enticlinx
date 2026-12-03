#!/usr/bin/env python3

import asyncio
from database.mongodb import get_async_db
from core.roles import is_valid_role
from utils.logger import logger
from utils.seeder import ADMIN_EMAILS  # reuse if available

async def main():
    db = await get_async_db()
    if db is None:
        print("❌ No DB connection")
        return
    
    print("🔍 Scanning users for invalid roles...")
    
    invalid_count = 0
    total_users = 0
    
    async for user in db.users.find():
        total_users += 1
        role = user.get("role")
        if role and not is_valid_role(role):
            invalid_count += 1
            print(f"⚠️  Invalid role '{role}' for {user.get('email', 'no-email')}")
    
    print(f"📊 Scan complete: {total_users} total users, {invalid_count} invalid roles")
    
    if invalid_count > 0:
        response = input("\n🛠️  Fix? (set invalid to 'pending', y/N): ")
        if response.lower() == 'y':
            await db.users.update_many(
                {"role": {"$nin": [r.value for r in Role]}},
                {"$set": {"role": "pending"}}
            )
            print("✅ Invalid roles set to 'pending'")
        else:
            print("👋 Skipped")
    else:
        print("✅ No invalid roles found")

if __name__ == "__main__":
    asyncio.run(main())
