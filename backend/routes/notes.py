from fastapi import APIRouter, Depends, HTTPException
from typing import List
from database.mongodb import get_async_db
from bson import ObjectId
from datetime import datetime, timezone

from core.response import SuccessResponse
from core.roles import Role
from middleware.auth_middleware import get_current_user, require_permission
from models.note import NoteCreateRequest, NoteResponse
from services.note_service import create_note, get_notes, get_note_by_id, delete_note

router = APIRouter(tags=["Notes"])


@router.post("", response_model=SuccessResponse[NoteResponse])
async def create_new_note(
    request: NoteCreateRequest,
    user: dict = Depends(require_permission("notes.submit"))
):
    note_data = await create_note(request, str(user["_id"]))
    return SuccessResponse(data=note_data, message="Note created successfully")


@router.get("", response_model=SuccessResponse[List[NoteResponse]])
async def list_notes(skip: int = 0, limit: int = 50, user: dict = Depends(get_current_user)):
    notes_data = await get_notes(str(user["_id"]), skip, limit)
    return SuccessResponse(data=notes_data, message="Notes retrieved")


@router.get("/{id}", response_model=SuccessResponse[NoteResponse])
async def get_note(id: str, user: dict = Depends(get_current_user)):
    if id in ("undefined", "null") or not id.strip():
        raise HTTPException(status_code=400, detail="Invalid note ID parameter")
    note_data = await get_note_by_id(id)
    if not note_data or note_data.get("user_id") != str(user["_id"]):
        raise HTTPException(status_code=404, detail="Note not found")
    return SuccessResponse(data=note_data, message="Note retrieved")


@router.put("/{id}", response_model=SuccessResponse[dict])
async def update_note(id: str, request: NoteCreateRequest, user: dict = Depends(get_current_user)):
    if id in ("undefined", "null") or not id.strip():
        raise HTTPException(status_code=400, detail="Invalid note ID parameter")
    db = await get_async_db()
    if not ObjectId.is_valid(id):
        raise HTTPException(status_code=400, detail="Invalid note ID")

    update_result = await db.notes.update_one(
        {"_id": ObjectId(id), "user_id": str(user["_id"])},
        {"$set": {"title": request.title, "content": request.content, "updated_at": datetime.now(timezone.utc)}}
    )

    if update_result.modified_count == 0:
        raise HTTPException(status_code=404, detail="Note not found or unauthorized")

    note = await get_note_by_id(id)
    return SuccessResponse(data=note, message="Note updated")


@router.delete("/{id}", response_model=SuccessResponse[bool])
async def remove_note(id: str, user: dict = Depends(get_current_user)):
    if id in ("undefined", "null") or not id.strip():
        raise HTTPException(status_code=400, detail="Invalid note ID parameter")
    success = await delete_note(id, str(user["_id"]))
    if not success:
        raise HTTPException(status_code=404, detail="Note not found")
    return SuccessResponse(data=success, message="Note deleted")
