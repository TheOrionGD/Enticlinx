import structlog
from bson import ObjectId
from database.mongodb import get_db
from models.note import NoteInDB, NoteCreateRequest
from services.audit_service import log_audit_event

logger = structlog.get_logger()

async def create_note(request: NoteCreateRequest, user_email: str) -> dict:
    db = get_db()
    
    note = NoteInDB(
        title=request.title,
        content=request.content,
        created_by=user_email
    )
    
    result = await db.notes.insert_one(note.model_dump(by_alias=True))
    note.id = result.inserted_id
    
    out = note.model_dump(by_alias=False)
    out["id"] = str(out["id"])
    
    await log_audit_event("NOTE_CREATED", user_email, {"note_id": out["id"]})
    
    return out

async def get_notes(user_email: str = None, skip: int = 0, limit: int = 50) -> list:
    db = get_db()
    
    query = {}
    if user_email:
        query["created_by"] = user_email
        
    cursor = db.notes.find(query).skip(skip).limit(limit).sort("created_at", -1)
    notes = await cursor.to_list(length=limit)
    
    for n in notes:
        n["id"] = str(n.pop("_id"))
        
    return notes

async def get_note_by_id(note_id: str) -> dict | None:
    db = get_db()
    if not ObjectId.is_valid(note_id):
        return None
    note = await db.notes.find_one({"_id": ObjectId(note_id)})
    if note:
        note["id"] = str(note.pop("_id"))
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
