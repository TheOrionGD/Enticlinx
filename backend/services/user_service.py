import asyncio
import structlog
from database.mongodb import get_async_db
from services.audit_service import log_audit_event

logger = structlog.get_logger()


async def _resolve_to_list(maybe_coro):
    """Await if coroutine/future; return directly if list."""
    if asyncio.iscoroutine(maybe_coro) or asyncio.isfuture(maybe_coro):
        return await maybe_coro
    if isinstance(maybe_coro, list):
        return maybe_coro
    try:
        return await maybe_coro
    except TypeError:
        return []


async def get_all_users() -> list:
    db = await get_async_db()
    cursor = db.users.find().limit(100)
    users = await _resolve_to_list(cursor.to_list(length=100))
    for u in users:
        if "_id" in u:
            u["id"] = str(u.pop("_id"))
    return users


async def create_user(user_data: dict) -> dict:
    db = await get_async_db()
    result = await db.users.insert_one(user_data)
    user_data["id"] = str(result.inserted_id)
    if "_id" in user_data:
        del user_data["_id"]

    try:
        await log_audit_event("USER_CREATED", user_data.get("email", "unknown"), {"role": user_data.get("role")})
    except Exception as e: logger.warning("Silent error suppressed", error=str(e))
    return user_data


async def update_user_role(email: str, new_role: str, updated_by: str) -> bool:
    db = await get_async_db()
    result = await db.users.update_one({"email": email}, {"$set": {"role": new_role}})
    if result.modified_count > 0:
        try:
            await log_audit_event("ROLE_UPDATED", updated_by, {"target_user": email, "new_role": new_role})
        except Exception as e: logger.warning("Silent error suppressed", error=str(e))
        return True
    return False
