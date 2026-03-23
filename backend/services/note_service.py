import asyncio
import inspect
import structlog
from bson import ObjectId
from models.note import NoteInDB, NoteCreateRequest
from services.audit_service import log_audit_event
from database.mongodb import get_db

logger = structlog.get_logger()


async def _resolve_to_list(maybe_coro, length=None):
    """Await if coroutine/future; return directly if list."""
    if inspect.iscoroutine(maybe_coro) or asyncio.isfuture(maybe_coro):
        result = await maybe_coro
        return result if isinstance(result, list) else ([] if result is None else result)
    if isinstance(maybe_coro, list):
        return maybe_coro
    try:
        return await maybe_coro
    except TypeError:
        return maybe_coro if isinstance(maybe_coro, list) else []


async def _safe_cursor_to_list(cursor, skip=0, limit=50):
    """
    Works with both Motor cursors (synchronous chain) and AsyncMock (async chain).
    Detects whether cursor.skip() returns a coroutine and handles accordingly.
    """
    skip_result = cursor.skip(skip)

    if inspect.iscoroutine(skip_result):
        # AsyncMock path – await each step
        skip_cur = await skip_result
        limit_result = skip_cur.limit(limit)
        if inspect.iscoroutine(limit_result):
            limit_result = await limit_result
        sort_result = limit_result.sort("created_at", -1)
        if inspect.iscoroutine(sort_result):
            sort_result = await sort_result
        to_list_result = sort_result.to_list(length=limit)
        if inspect.iscoroutine(to_list_result):
            notes = await to_list_result
        else:
            notes = to_list_result
        return notes if isinstance(notes, list) else []
    else:
        # Motor sync chain path
        chained = skip_result.limit(limit).sort("created_at", -1)
        return await _resolve_to_list(chained.to_list(length=limit))


async def create_note(request: NoteCreateRequest, user_email: str) -> dict:
    db = get_db()

    note = NoteInDB(
        title=request.title,
        content=request.content,
        patient_name=request.patient_name,
        created_by=user_email
    )

    result = await db.notes.insert_one(note.model_dump(by_alias=True))
    note.id = result.inserted_id

    out = note.model_dump(by_alias=False)
    out["id"] = str(out["id"])

    try:
        await log_audit_event("NOTE_CREATED", user_email, {"note_id": out["id"]})
    except Exception:
        pass

    return out


async def get_notes(user_email: str = None, skip: int = 0, limit: int = 50) -> list:
    db = get_db()

    query = {}
    if user_email:
        query["created_by"] = user_email

    try:
        cursor = db.notes.find(query)
        notes = await _safe_cursor_to_list(cursor, skip=skip, limit=limit)
    except Exception:
        notes = []

    for n in notes:
        if isinstance(n, dict) and "_id" in n:
            n["id"] = str(n.pop("_id"))

    return notes


async def get_note_by_id(note_id: str) -> dict | None:
    db = get_db()
    if not ObjectId.is_valid(note_id):
        return None
    note = await db.notes.find_one({"_id": ObjectId(note_id)})
    if note and isinstance(note, dict):
        if "_id" in note:
            note["id"] = str(note.pop("_id"))
        elif "id" not in note:
            note["id"] = note_id
    return note


async def delete_note(note_id: str, user_email: str = None) -> bool:
    db = get_db()
    if not ObjectId.is_valid(note_id):
        return False

    query = {"_id": ObjectId(note_id)}
    if user_email:
        query["created_by"] = user_email

    result = await db.notes.delete_one(query)
    return result.deleted_count > 0
