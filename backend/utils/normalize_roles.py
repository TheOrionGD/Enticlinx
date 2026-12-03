import asyncio
import os
import sys

# Add the project root to sys.path
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database.mongodb import connect_to_mongo, get_database, close_mongo_connection
from core.roles import Role
from utils.logger import logger
from dotenv import load_dotenv

load_dotenv()

async def normalize_roles():
    """
    Normalize all user roles in MongoDB to lowercase values.
    This fixes 500 errors where Pydantic expects 'admin' but gets 'ADMIN'.
    """
    await connect_to_mongo()
    db = await get_async_db()
    
    print("Searching for roles to normalize...")
    
    updated_count = 0
    
    # Define valid lowercase roles
    valid_roles = [r.value for r in Role]
    
    async for user in db.users.find():
        current_role = user.get("role")
        if not current_role:
            continue
            
        normalized_role = current_role.lower()
        
        if normalized_role in valid_roles and current_role != normalized_role:
            await db.users.update_one(
                {"_id": user["_id"]},
                {"$set": {"role": normalized_role}}
            )
            print(f"Normalized '{current_role}' -> '{normalized_role}' for {user.get('email')}")
            updated_count += 1
            
    print(f"Done! {updated_count} users normalized.")
    await close_mongo_connection()

if __name__ == "__main__":
    asyncio.run(normalize_roles())
