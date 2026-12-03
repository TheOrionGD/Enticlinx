from fastapi import APIRouter, Body, Depends, HTTPException
from typing import List
import logging
import structlog
from database.mongodb import get_async_db

logger = structlog.get_logger(__name__)
from bson import ObjectId
from datetime import datetime, timezone, timedelta

from core.response import SuccessResponse
from core.roles import Role, can_transition
from middleware.auth_middleware import get_current_user, require_permission
from models.note import NoteCreateRequest, NoteResponse
from services.note_service import create_note, get_notes, get_note_by_id, delete_note, lock_note, unlock_note
from services.extraction_service import trigger_extraction_async
from services.predictive_service import generate_predictive_insights
from routes.ws import manager

router = APIRouter(tags=["Notes"])


@router.post("", response_model=SuccessResponse[NoteResponse])
async def create_new_note(
    request: NoteCreateRequest,
    user: dict = Depends(require_permission("notes.submit"))
):
    note_data = await create_note(request, str(user["_id"]))
    
    # Ensure status is CREATED
    db = await get_async_db()
    await db.notes.update_one({"_id": ObjectId(note_data["id"])}, {"$set": {"status": "CREATED"}})
    note_data["status"] = "CREATED"

    # --- AUTO-TRIGGER AI EXTRACTION ---
    # Trigger extraction immediately as requested for flawless lifecycle
    try:
        await trigger_extraction_async(
            note_id=note_data["id"],
            note_text=request.content,
            user_email=user.get("email", "unknown")
        )
    except Exception as e:
        # Don't fail the note creation if extraction trigger fails, but log it
        print(f"FAILED TO AUTO-TRIGGER EXTRACTION: {str(e)}")

    # --- BROADCAST TO DOCTORS ---
    # Notify doctors that a new note is awaiting their queue (after AI)
    await manager.broadcast({
        "type": "NOTE_CREATED",
        "note_id": note_data["id"],
        "patient_name": request.patient_name,
        "submitted_by": user.get("name"),
        "timestamp": datetime.now(timezone.utc).isoformat()
    }, role_filter="doctor")

    return SuccessResponse(data=note_data, message="Note created and extraction initialized")


@router.get("", response_model=SuccessResponse[List[NoteResponse]])
async def list_notes(
    skip: int = 0, 
    limit: int = 50, 
    status: str | None = None,
    user: dict = Depends(get_current_user)
):
    user_role = user.get("role")
    notes_data = await get_notes(
        user_id=str(user["_id"]), 
        user_role=user_role, 
        skip=skip, 
        limit=limit, 
        status=status
    )
    return SuccessResponse(data=notes_data, message="Notes retrieved")


@router.get("/{id}", response_model=SuccessResponse[NoteResponse])
async def get_note(id: str, user: dict = Depends(get_current_user)):
    if id in ("undefined", "null") or not id.strip():
        raise HTTPException(status_code=400, detail="Invalid note ID parameter")
    note_data = await get_note_by_id(id)
    if not note_data:
        raise HTTPException(status_code=404, detail="Note not found")
    
    # Access control check based on interaction mapping
    user_role = user.get("role")
    user_id = str(user["_id"])
    
    if user_role == Role.PATIENT.value:
        # Patient can ONLY view if APPROVED and matches patient identity
        if note_data.get("status") != "APPROVED":
             raise HTTPException(status_code=403, detail="Note not yet available for patient viewing")
             
        # Check if note belongs to this patient (simplified name check or creator check)
        if note_data.get("user_id") != user_id and note_data.get("patient_name") != user.get("username"):
            raise HTTPException(status_code=403, detail="Access denied")
    
    return SuccessResponse(data=note_data, message="Note retrieved")


@router.put("/{id}", response_model=SuccessResponse[NoteResponse])
async def update_note(id: str, request: NoteCreateRequest, user: dict = Depends(get_current_user)):
    """Update note with strict validation and priority re-evaluation."""
    from services.note_service import update_note_with_validation
    from services.audit_service import log_audit_event
    try:
        updated_note = await update_note_with_validation(id, request, user)
        
        # Priority Re-evaluation: Reset to NORMAL on edit/recovery
        db = await get_async_db()
        await db.notes.update_one(
            {"_id": ObjectId(id)},
            {"$set": {"review_priority": "NORMAL"}}
        )
        updated_note["review_priority"] = "NORMAL"
        
        return SuccessResponse(data=updated_note, message="Note updated and priority reset")
    except ValueError as e:
        await log_audit_event("NOTE_EDIT_DENIED", str(user["_id"]), {
            "note_id": id, 
            "reason": str(e),
            "actor_role": user.get("role")
        })
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.delete("/{id}", response_model=SuccessResponse[bool])
async def remove_note(id: str, user: dict = Depends(get_current_user)):
    if id in ("undefined", "null") or not id.strip():
        raise HTTPException(status_code=400, detail="Invalid note ID parameter")
    success = await delete_note(id, str(user["_id"]))
    if not success:
        raise HTTPException(status_code=404, detail="Note not found")
    return SuccessResponse(data=success, message="Note deleted")
@router.post("/{id}/transition", response_model=SuccessResponse[NoteResponse])
async def transition_note(id: str, payload: dict = Body(...), user: dict = Depends(get_current_user)):
    """Transition note through workflow states using strict FSM, Locking, and Forensic Logging."""
    status = payload.get("status")
    if not status:
        raise HTTPException(status_code=400, detail="Status is required")
    from models.workflow import WorkflowStatus
    from core.roles import can_transition, SYSTEM_ACTOR_AI
    from services.audit_service import log_audit_event
    
    db = await get_async_db()
    note = await get_note_by_id(id)
    if not note:
        raise HTTPException(status_code=404, detail="Note not found")
        
    user_id = str(user["_id"])
    user_role = str(user.get("role", ""))
    current_status = str(note.get("status", "CREATED")).upper().strip()
    target_status = str(status).upper().strip()
    
    # 0. Idempotency Check: If already in target status, just return success
    if current_status == target_status:
        # If the user holds the lock, release it as a transition normally would
        if note.get("locked_by") == user_id:
            await db.notes.update_one({"_id": ObjectId(id)}, {"$set": {"locked_by": None, "locked_at": None}})
            note = await get_note_by_id(id)
        return SuccessResponse(data=note, message=f"Note is already in {target_status} status")

    is_system = user.get("username") == SYSTEM_ACTOR_AI
    
    # 1. Mandatory Lock Ownership: Must hold lock to change status (except SYSTEM_AI)
    if not is_system:
        if note.get("locked_by") != user_id:
            await log_audit_event("NOTE_STATUS_CHANGE_DENIED", user_id, {
                "note_id": id, 
                "reason": "Lock ownership violation",
                "previous_state": current_status,
                "attempted_state": target_status,
                "actor_role": user_role
            })
            raise HTTPException(status_code=403, detail="Must hold the lock to change note status")
            
        locked_at = note.get("locked_at")
        if locked_at:
            if locked_at.tzinfo is None:
                locked_at = locked_at.replace(tzinfo=timezone.utc)
            if (datetime.now(timezone.utc) - locked_at).total_seconds() > 900: # 15 minutes
                await log_audit_event("NOTE_STATUS_CHANGE_DENIED", user_id, {
                    "note_id": id, 
                    "reason": "Lock expired",
                    "previous_state": current_status,
                    "attempted_state": target_status,
                    "actor_role": user_role
                })
                raise HTTPException(status_code=403, detail="Lock expired. Please re-acquire lock.")

    # 2. Strict FSM and Role-Ownership check
    if not can_transition(user_role, current_status, target_status, is_system=is_system):
        await log_audit_event("NOTE_STATUS_CHANGE_DENIED", user_id, {
            "note_id": id, 
            "from": current_status, 
            "to": target_status, 
            "reason": "FSM transition or role ownership violation",
            "actor_role": user_role
        })
        raise HTTPException(
            status_code=403, 
            detail=f"Invalid transition from {current_status} to {target_status} for role {user_role}"
        )
    
    # 3. Handle Event Type
    event_name = "NOTE_STATUS_CHANGED"
    if current_status == "APPROVED" and target_status == "AUDITED":
        event_name = "NOTE_ROLLED_BACK"
    
    # 4. Perform Transition and AUTO-RELEASE LOCK
    update_fields = {
        "status": target_status, 
        "updated_at": datetime.now(timezone.utc),
        "locked_by": None,
        "locked_at": None
    }
    
    # Reset priority if transitioning back to CREATED (rejection or recovery)
    if target_status == "CREATED":
        update_fields["review_priority"] = "NORMAL"
        
    await db.notes.update_one({"_id": ObjectId(id)}, {"$set": update_fields})
    
    # 4b. Sync Extraction status for key transitions
    if target_status in ["AUDIT", "FINALIZED", "CREATED"]:
        try:
            # Update the latest extraction for this note
            await db.extractions.find_one_and_update(
                {"note_id": id}, 
                {"$set": {"audit_status": target_status, "updated_at": datetime.now(timezone.utc)}},
                sort=[("created_at", -1)]
            )
        except Exception as e:
            logger.warning("Failed to sync extraction status", error=str(e))
    
    updated_note = await get_note_by_id(id)
    
    # 5. Broadcast real-time update
    try:
        # DOCTOR APPROVES -> AUDIT (Notify Auditor)
        if target_status == "AUDIT":
            await manager.broadcast({
                "type": "NOTE_REVISED",
                "note_id": id,
                "message": f"Case {id[:8]} approved by Dr. {user.get('name')} and ready for audit.",
                "timestamp": datetime.now(timezone.utc).isoformat()
            }, role_filter="auditor")
        
        # AUDITOR FINALIZES -> FINALIZED (Notify Nurse)
        elif target_status == "FINALIZED":
            await manager.broadcast({
                "type": "NOTE_AUDITED",
                "note_id": id,
                "message": f"Case {id[:8]} has been finalized and released.",
                "timestamp": datetime.now(timezone.utc).isoformat()
            }, role_filter="nurse")

        # Generic update for everyone else watching
        await manager.broadcast({
            "type": "note_status_updated",
            "note_id": id,
            "status": target_status,
            "timestamp": datetime.now(timezone.utc).isoformat()
        })
    except Exception as e:
        logger.warning("WebSocket broadcast failed", error=str(e))

    await log_audit_event(event_name, user_id, {
        "note_id": id, 
        "from": current_status, 
        "to": target_status, 
        "actor": "system" if is_system else "user",
        "actor_role": user_role
    })
    
    return SuccessResponse(data=updated_note, message=f"Note status changed to {target_status} and lock released")


@router.post("/{id}/lock", response_model=SuccessResponse[NoteResponse])
async def acquire_lock(id: str, user: dict = Depends(get_current_user)):
    """Acquire a lock on a note with rate limiting check."""
    from services.note_service import lock_note
    from services.audit_service import log_audit_event
    result = await lock_note(id, str(user["_id"]))
    if not result:
        await log_audit_event("LOCK_ACQUIRE_FAILED", str(user["_id"]), {
            "note_id": id,
            "reason": "Note already locked by another user or rate limited"
        })
        raise HTTPException(status_code=409, detail="Note is currently locked or access denied")
    return SuccessResponse(data=result, message="Lock acquired")


@router.post("/{id}/unlock", response_model=SuccessResponse[bool])
async def release_lock(id: str, user: dict = Depends(get_current_user)):
    """Release a lock on a note."""
    from services.note_service import unlock_note
    success = await unlock_note(id, str(user["_id"]))
    if not success:
        raise HTTPException(status_code=403, detail="Not authorized to release this lock")
    return SuccessResponse(data=success, message="Lock released")


@router.post("/{id}/flag", response_model=SuccessResponse[NoteResponse])
async def flag_note(id: str, issue: str = Body(..., embed=True), user: dict = Depends(require_permission("compliance.validate"))):
    """Flag a note for compliance issues."""
    db = await get_async_db()
    flag = {
        "user": user.get("email"),
        "issue": issue,
        "timestamp": datetime.now(timezone.utc)
    }
    await db.notes.update_one(
        {"_id": ObjectId(id)},
        {"$push": {"compliance_flags": flag}}
    )
    
    updated_note = await get_note_by_id(id)
    from services.audit_service import log_audit_event
    await log_audit_event("NOTE_FLAGGED", str(user["_id"]), {"note_id": id, "issue": issue})
    
    return SuccessResponse(data=updated_note, message="Note flagged for compliance review")


@router.post("/analyze-insights", response_model=SuccessResponse[List[dict]])
async def analyze_clinical_insights(
    payload: dict = Body(...),
    user: dict = Depends(require_permission("notes.submit"))
):
    """
    Real-time clinical narrative analysis for predictive insights.
    """
    content = payload.get("content", "")
    patient_name = payload.get("patient_name", "")
    
    # Optional: Fetch patient history from DB if needed
    history = []
    if patient_name:
        db = await get_async_db()
        # Fetch last 3 notes for this patient to provide context
        past_notes = await db.notes.find(
            {"patient_name": patient_name, "status": "FINALIZED"},
            sort=[("created_at", -1)]
        ).limit(3).to_list(length=3)
        history = [n["content"] for n in past_notes if "content" in n]

    insights = await generate_predictive_insights(content, history)
    return SuccessResponse(data=insights, message="Clinical insights generated")
