import asyncio
from typing import Any
from datetime import datetime, timezone, timedelta

import inspect
import structlog
from bson import ObjectId
from models.note import NoteInDB, NoteCreateRequest
from core.roles import Role, has_permission
from services.audit_service import log_audit_event
from services.job_service import derive_note_extraction_status
from database.mongodb import get_async_db
from models.workflow import WorkflowStatus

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
    # 1. ID handling (Mandatory for NoteResponse)
    if "_id" in note:
        note["id"] = str(note.pop("_id"))
    elif "id" in note:
        note["id"] = str(note["id"])
    
    note_id = note.get("id", "")
    note["created_by"] = note.get("created_by") or note.get("user_id") or ""
    
    # 2. Status hydration
    note["extraction_status"] = _normalize_job_status(await derive_note_extraction_status(note_id))

    # 3. Timestamp sanity check
    if "created_at" in note and "updated_at" not in note:
        note["updated_at"] = note["created_at"]

    note["entities"] = []
    note["confidence"] = None
    note["model_version"] = None
    note["processed_at"] = None
    note["latency_ms"] = None
    note["ai_analysis"] = None
    note["clinical_intelligence"] = None

    if note["extraction_status"] == "processed":
        db = await get_async_db()
        extraction = await db.extractions.find_one({"note_id": note_id}, sort=[("created_at", -1)])
        if extraction and isinstance(extraction, dict):
            note["entities"] = extraction.get("entities", []) or []
            note["confidence"] = extraction.get("average_confidence")
            note["model_version"] = extraction.get("model_version")
            note["processed_at"] = extraction.get("created_at")
            note["latency_ms"] = extraction.get("latency_ms")
            note["ai_analysis"] = extraction.get("ai_analysis")
            
            # Ensure clinical_intelligence has mandatory keys for frontend
            intel = extraction.get("clinical_intelligence") or {}
            if not intel.get("clinical_summary") and not intel.get("summary"):
                intel["clinical_summary"] = "Processing intelligence..."
            if not intel.get("icd11_codes") and not intel.get("icd_mapping"):
                intel["icd11_codes"] = []
            
            note["clinical_intelligence"] = intel
            # Routing optimization: if confidence is very high, we could potentially 
            # flag it here, but actual status transition happens in trigger_extraction_async

    # Final safety check for UI stability
    if note.get("clinical_intelligence") is None:
        note["clinical_intelligence"] = {
            "clinical_summary": "No intelligence data available.",
            "icd11_codes": [],
            "risk_level": "LOW",
            "entities": {"diagnoses": [], "symptoms": [], "medications": [], "procedures": []}
        }

    # Ensure patient_metadata is present
    if "patient_metadata" not in note:
        note["patient_metadata"] = None
        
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
        patient_metadata=request.patient_metadata,
        user_id=user_id,
        status=WorkflowStatus.CREATED
    )


    result = await db.notes.insert_one(note.model_dump(by_alias=True))
    note.id = result.inserted_id

    out = note.model_dump(by_alias=False)
    out["id"] = str(out["id"])
    out["created_by"] = user_id
    out["status"] = WorkflowStatus.CREATED
    out["entities"] = []
    out["confidence"] = None
    out["model_version"] = None
    out["processed_at"] = None
    out["latency_ms"] = None

    try:
        await log_audit_event("NOTE_CREATED", user_id, {"note_id": out["id"]})
    except Exception as e: logger.warning("Silent error suppressed", error=str(e))

    return out


async def get_notes(user_id: str | None = None, user_role: str | None = None, skip: int = 0, limit: int = 50, status: str | None = None) -> list:
    db = await get_async_db()

    query = {}
    
    # 1. Status Filter (Explicit or Role-Based Default Queue)
    if status:
        query["status"] = status.upper()
    
    # 2. Role-Based Visibility and Handoff Logic
    if user_role:
        role_enum = Role(user_role.lower())
        
        if role_enum == Role.PATIENT:
            # Patients ONLY see notes when status == APPROVED and matches their ID
            query["status"] = "APPROVED"
            if user_id:
                query["user_id"] = user_id
        elif role_enum in [Role.DOCTOR, Role.NURSE]:
            # Clinicians collaborate - they see all clinical notes
            # But they might want to focus on DRAFT or ERROR by default if no status provided
            pass 
        elif role_enum == Role.AUDITOR:
            # Auditors focus on REVIEWED queue by default
            if not status:
                # By default show what's ready for them
                pass # Or query["status"] = "REVIEWED"
        elif role_enum == Role.ADMIN:
            # Admins focus on AUDITED queue by default
            if not status:
                pass # Or query["status"] = "AUDITED"
    elif user_id:
        query["user_id"] = user_id

    try:
        cursor = db.notes.find(query)
        notes = await _safe_cursor_to_list(cursor, skip=skip, limit=limit)
    except Exception:
        notes = []

    hydrated_notes = []
    for n in notes:
        if isinstance(n, dict):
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
        note = await _hydrate_note_extraction_fields(note)

    return note


async def delete_note(note_id: str, user_id: str | None = None) -> bool:
    db = await get_async_db()
    if not ObjectId.is_valid(note_id):
        return False

    query: dict[str, Any] = {"_id": ObjectId(note_id)}
    if user_id:
        query["user_id"] = user_id

    result = await db.notes.delete_one(query)
    return result.deleted_count > 0


# ── CONCURRENCY & WORKFLOW SERVICE METHODS ────────────────────────────────────

async def lock_note(note_id: str, user_id: str) -> dict | None:
    """Acquire a lock on a note with idempotency and timeout handling."""
    db = await get_async_db()
    if not ObjectId.is_valid(note_id): return None
    
    # 1. Idempotency Check: Get current state
    note = await db.notes.find_one({"_id": ObjectId(note_id)})
    if not note: return None

    # 2. Check if user already holds a valid lock
    if note.get("locked_by") == user_id:
        locked_at = note.get("locked_at")
        if locked_at:
            if locked_at.tzinfo is None:
                locked_at = locked_at.replace(tzinfo=timezone.utc)
            # If lock is still fresh (e.g., less than 14 minutes old), just return the note
            if (datetime.now(timezone.utc) - locked_at).total_seconds() < 840: # 14 mins
                return await _hydrate_note_extraction_fields(note)

    # 3. Auto-release locks older than 15 minutes
    lock_timeout = datetime.now(timezone.utc) - timedelta(minutes=15)
    
    # 4. Attempt to acquire/refresh lock
    result = await db.notes.find_one_and_update(
        {
            "_id": ObjectId(note_id),
            "$or": [
                {"locked_by": None},
                {"locked_by": user_id},
                {"locked_at": {"$lt": lock_timeout}}
            ]
        },
        {
            "$set": {
                "locked_by": user_id,
                "locked_at": datetime.now(timezone.utc)
            }
        },
        return_document=True
    )
    
    if result:
        # Only log audit if it was a "new" lock acquisition or a significant refresh
        await log_audit_event("NOTE_LOCKED", user_id, {"note_id": note_id})
        return await _hydrate_note_extraction_fields(result)
    
    return None

async def unlock_note(note_id: str, user_id: str, force: bool = False) -> bool:
    """Release a lock on a note."""
    db = await get_async_db()
    if not ObjectId.is_valid(note_id): return False
    
    # 1. Check current state
    note = await db.notes.find_one({"_id": ObjectId(note_id)})
    if not note: return False
    
    # 2. If already unlocked, we are done
    if note.get("locked_by") is None:
        return True
        
    # 3. If locked by someone else, we need force=True to unlock
    if not force and note.get("locked_by") != user_id:
        # Check if lock expired (15 mins)
        locked_at = note.get("locked_at")
        if locked_at:
            if locked_at.tzinfo is None:
                locked_at = locked_at.replace(tzinfo=timezone.utc)
            if (datetime.now(timezone.utc) - locked_at).total_seconds() > 900:
                pass # Allow release of expired lock
            else:
                return False # Still locked by someone else
    
    # 4. Perform the unlock
    result = await db.notes.update_one(
        {"_id": ObjectId(note_id)},
        {"$set": {"locked_by": None, "locked_at": None}}
    )
    
    if result.modified_count > 0:
        await log_audit_event("NOTE_UNLOCKED", user_id, {"note_id": note_id, "forced": force})
        
    return True

async def update_note_with_validation(note_id: str, request: NoteCreateRequest, user: dict) -> dict:
    """Update note with strict FSM, Role, and Lock validation."""
    from core.roles import can_edit_in_status
    
    note = await get_note_by_id(note_id)
    if not note: raise ValueError("Note not found")
    
    user_id = str(user["_id"])
    user_role = user.get("role")
    current_status = note.get("status", "CREATED")
    
    # 1. State-Based Edit Restriction
    if not user_role or not can_edit_in_status(user_role, current_status):
        raise ValueError(f"Edits not allowed in status {current_status} for role {user_role}")
        
    # 2. Concurrency Control (Lock Check)
    if note.get("locked_by") and note.get("locked_by") != user_id:
        raise ValueError("Note is currently locked by another user")
        
    db = await get_async_db()
    await db.notes.update_one(
        {"_id": ObjectId(note_id)},
        {
            "$set": {
                "title": request.title,
                "content": request.content,
                "patient_name": request.patient_name,
                "patient_metadata": request.patient_metadata,
                "updated_at": datetime.now(timezone.utc)
            }
        }

    )
    
    await log_audit_event("NOTE_EDITED", user_id, {"note_id": note_id})
    note = await get_note_by_id(note_id)
    if not note:
        raise ValueError("Failed to retrieve updated note")
    return note
