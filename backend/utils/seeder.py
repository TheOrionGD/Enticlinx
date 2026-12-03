import structlog
import os
import sys
from datetime import datetime, timezone

# Add the project root to sys.path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database.mongodb import get_async_db
from utils.password import hash_password
from core.roles import Role

logger = structlog.get_logger()

DEMO_USERS = [
    {
        "email": "gangash@enticlinx.org",
        "username": "dr_gangash",
        "password": "password123",
        "role": Role.DOCTOR.value,
        "name": "Dr. Gangash"
    },
    {
        "email": "godfrey@enticlinx.org",
        "username": "admin",
        "password": "password123",
        "role": Role.ADMIN.value,
        "name": "System Admin"
    },
    {
        "email": "devicharan@enticlinx.org",
        "username": "auditor_dev",
        "password": "password123",
        "role": Role.STAFF.value,
        "name": "Audit Officer"
    },
    {
        "email": "cser@enticlinx.org",
        "username": "cser_user",
        "password": "password123",
        "role": Role.STAFF.value,
        "name": "Clinical Reviewer"
    }
]

async def seed_demo_users():
    """
    Idempotent function to seed predefined demo users into MongoDB.
    """
    logger.info("Starting demo users seeding process (PURE DB).")
    
    db = await get_async_db()
    if db is None:
        logger.error("Database connection failed during seeding")
        return
    
    results = {
        "mongodb_upserted": 0,
        "errors": []
    }
    
    for user_data in DEMO_USERS:
        email = user_data["email"]
        username = user_data["username"]
        password = user_data["password"]
        role = user_data["role"]
        
        try:
            # Check if user exists by username or email
            existing_user = await db.users.find_one({
                "$or": [{"email": email}, {"username": username}]
            })
            
            now = datetime.now(timezone.utc)
            
            user_doc = {
                "email": email,
                "username": username,
                "role": role,
                "password_hash": hash_password(password),
                "updated_at": now,
                "is_active": True
            }
            
            if existing_user:
                await db.users.update_one(
                    {"_id": existing_user["_id"]},
                    {"$set": user_doc}
                )
                logger.info(f"MongoDB user updated: {username}")
            else:
                user_doc["created_at"] = now
                user_doc["created_by"] = None # System created
                await db.users.insert_one(user_doc)
                logger.info(f"MongoDB user inserted: {username}")
                
            results["mongodb_upserted"] += 1
        except Exception as e:
            err_msg = f"MongoDB upsert failed for {username}: {str(e)}"
            logger.error(err_msg)
            results["errors"].append(err_msg)
                
    logger.info("Demo users seeding process completed.", results=results)
    return results

if __name__ == "__main__":
    import asyncio
    from database.mongodb import connect_to_mongo, close_mongo_connection
    
    async def run_seeding():
        await connect_to_mongo()
        await seed_demo_users()
        await close_mongo_connection()
        
    asyncio.run(run_seeding())
