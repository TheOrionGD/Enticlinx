import structlog
from database.mongodb import get_db
from services.audit_service import log_audit_event

logger = structlog.get_logger()

async def get_all_users() -> list:
    db = get_db()
    cursor = db.users.find().limit(100)
    users = await cursor.to_list(length=100)
    for u in users:
        u["id"] = str(u.pop("_id"))
    return users

async def create_user(user_data: dict) -> dict:
    db = get_db()
    # In a real app we might sync this with Firebase
    result = await db.users.insert_one(user_data)
    user_data["id"] = str(result.inserted_id)
    if "_id" in user_data:
        del user_data["_id"]
        
    await log_audit_event("USER_CREATED", user_data.get("email", "unknown"), {"role": user_data.get("role")})
    return user_data

async def update_user_role(email: str, new_role: str, updated_by: str) -> bool:
    db = get_db()
    result = await db.users.update_one({"email": email}, {"$set": {"role": new_role}})
    if result.modified_count > 0:
        await log_audit_event("ROLE_UPDATED", updated_by, {"target_user": email, "new_role": new_role})
        return True
    return False
