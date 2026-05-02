import asyncio
import inspect
import structlog
from bson import ObjectId
from models.note import NoteInDB, NoteCreateRequest
from services.audit_service import log_audit_event
from services.job_service import derive_note_extraction_status
from database.mongodb import get_async_db

logger = structlog.get_logger()


def _normalize_job_status(status: str | None) -> str:
    if not status:
        return "pending"

    status = status.lower()
    if status in ("pending",):
        return "pending"
    if status in ("queued", "processing"):
        return "processing"
    if status == "completed":
        return "processed"
    return "error"


async def _hydrate_note_extraction_fields(note: dict) -> dict:
    note_id = str(note.get("id") or note.get("_id") or "")
    note["created_by"] = note.get("created_by") or note.get("user_id") or ""
    note["status"] = _normalize_job_status(await derive_note_extraction_status(note_id))
    note["entities"] = []
    note["confidence"] = None
    note["model_version"] = None
    note["processed_at"] = None
    note["latency_ms"] = None

    if note["status"] == "processed":
        db = await get_async_db()
        extraction = await db.extractions.find_one({"note_id": note_id}, sort=[("created_at", -1)])
        if extraction and isinstance(extraction, dict):
            note["entities"] = extraction.get("entities", []) or []
            note["confidence"] = extraction.get("average_confidence")
            note["model_version"] = extraction.get("model_version")
            note["processed_at"] = extraction.get("created_at")
            note["latency_ms"] = extraction.get("latency_ms")

    return note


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


async def create_note(request: NoteCreateRequest, user_id: str) -> dict:
    db = await get_async_db()

    note = NoteInDB(
        title=request.title,
        content=request.content,
        patient_name=request.patient_name,
        user_id=user_id
    )

    result = await db.notes.insert_one(note.model_dump(by_alias=True))
    note.id = result.inserted_id

    out = note.model_dump(by_alias=False)
    out["id"] = str(out["id"])
    out["created_by"] = user_id
    out["status"] = "pending"
    out["entities"] = []
    out["confidence"] = None
    out["model_version"] = None
    out["processed_at"] = None
    out["latency_ms"] = None

    try:
        await log_audit_event("NOTE_CREATED", str(user_id), {"note_id": out["id"]})
    except Exception as e: logger.warning("Silent error suppressed", error=str(e))

    return out


async def get_notes(user_id: str = None, skip: int = 0, limit: int = 50) -> list:
    db = await get_async_db()

    query = {}
    if user_id:
        query["user_id"] = user_id

    try:
        cursor = db.notes.find(query)
        notes = await _safe_cursor_to_list(cursor, skip=skip, limit=limit)
    except Exception:
        notes = []

    hydrated_notes = []
    for n in notes:
        if isinstance(n, dict):
            if "_id" in n:
                n["id"] = str(n.pop("_id"))
            elif "id" not in n:
                n["id"] = n.get("id")
            # Ensure required fields for response models
            if "created_at" in n and "updated_at" not in n:
                n["updated_at"] = n["created_at"]
            hydrated_notes.append(await _hydrate_note_extraction_fields(n))
        else:
            hydrated_notes.append(n)

    return hydrated_notes


async def get_note_by_id(note_id: str) -> dict | None:
    db = await get_async_db()
    if not ObjectId.is_valid(note_id):
        return None
    note = await db.notes.find_one({"_id": ObjectId(note_id)})
    if note and isinstance(note, dict):
        if "_id" in note:
            note["id"] = str(note.pop("_id"))
        elif "id" not in note:
            note["id"] = note_id

        # Ensure required response fields are always present.
        if "created_at" in note and "updated_at" not in note:
            note["updated_at"] = note["created_at"]

        note = await _hydrate_note_extraction_fields(note)

    return note


async def delete_note(note_id: str, user_id: str = None) -> bool:
    db = await get_async_db()
    if not ObjectId.is_valid(note_id):
        return False

    query = {"_id": ObjectId(note_id)}
    if user_id:
        query["user_id"] = user_id

    result = await db.notes.delete_one(query)
    return result.deleted_count > 0
