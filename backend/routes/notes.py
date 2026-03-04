from fastapi import APIRouter, Depends, HTTPException
from typing import List

from core.response import SuccessResponse
from middleware.auth_middleware import get_current_user
from models.note import NoteCreateRequest, NoteResponse
from services.note_service import create_note, get_notes, get_note_by_id, delete_note

router = APIRouter(prefix="/api/notes", tags=["Notes"])

@router.post("", response_model=SuccessResponse[NoteResponse])
async def create_new_note(request: NoteCreateRequest, user: dict = Depends(get_current_user)):
    note_data = await create_note(request, user["email"])
    return SuccessResponse(data=note_data, message="Note created successfully")

@router.get("", response_model=SuccessResponse[List[NoteResponse]])
async def list_notes(skip: int = 0, limit: int = 50, user: dict = Depends(get_current_user)):
    notes_data = await get_notes(user["email"], skip, limit)
    return SuccessResponse(data=notes_data, message="Notes retrieved")

@router.get("/{id}", response_model=SuccessResponse[NoteResponse])
async def get_note(id: str, user: dict = Depends(get_current_user)):
    note_data = await get_note_by_id(id)
    if not note_data or note_data["created_by"] != user["email"]:
        raise HTTPException(status_code=404, detail="Note not found")
    return SuccessResponse(data=note_data, message="Note retrieved")

@router.delete("/{id}", response_model=SuccessResponse[bool])
async def remove_note(id: str, user: dict = Depends(get_current_user)):
    success = await delete_note(id, user["email"])
    if not success:
        raise HTTPException(status_code=404, detail="Note not found")
    return SuccessResponse(data=success, message="Note deleted")
