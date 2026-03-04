import structlog
from database.mongodb import get_db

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
    return user_data
