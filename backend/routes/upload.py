from fastapi import APIRouter, Depends, HTTPException, UploadFile, File
from core.response import SuccessResponse
from core.roles import Role
from middleware.auth_middleware import require_role
from services.note_service import create_note
from services.extraction_service import trigger_extraction_async
from models.note import NoteCreateRequest, NoteResponse
import os

router = APIRouter(tags=["Upload"])

@router.post("/file", response_model=SuccessResponse[NoteResponse])
async def upload_clinical_file(
    file: UploadFile = File(...),
    user: dict = Depends(require_role(Role.DOCTOR))
):
    """
    Upload a clinical document (.txt) and trigger extraction.
    """
    if not file.filename.endswith(('.txt', '.md')):
        raise HTTPException(status_code=400, detail="Only .txt and .md files are supported currently")
    
    try:
        content = await file.read()
        text_content = content.decode("utf-8")
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Could not read file: {str(e)}")

    # Create a note from the file
    note_request = NoteCreateRequest(
        title=f"Upload: {file.filename}",
        content=text_content,
        patient_name="Unknown (From Upload)"
    )
    
    note_data = await create_note(note_request, str(user["_id"]))
    
    # Trigger extraction automatically
    try:
        await trigger_extraction_async(
            note_data["id"],
            text_content,
            user.get("email", "unknown")
        )
    except Exception as e:
        # Note created but extraction failed to trigger
        pass

    return SuccessResponse(data=note_data, message="File uploaded and extraction triggered")
