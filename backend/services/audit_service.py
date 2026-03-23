from typing import List, Dict, Any
from datetime import datetime, timezone
from database.mongodb import get_db
from models.extraction import ExtractionResponse
from core.roles import Role
from core.security import get_current_user_role
from routes.ws import broadcast_audit_update

async def get_pending_reviews(limit: int = 20, skip: int = 0) -> List[ExtractionResponse]:
    """Get pending review extractions for auditor"""
    db = get_db()
    pipeline = [
        {"$match": {
            "requires_review": True,
            "audit_status": "pending"
        }},
        {"$sort": {"created_at": -1}},
        {"$skip": skip},
        {"$limit": limit},
        {"$lookup": {
            "from": "notes",
            "localField": "note_id",
            "foreignField": "_id",
            "as": "note"
        }},
        {"$unwind": {"path": "$note", "preserveNullAndEmptyArrays": True}},
        {"$project": {
            "id": {"$toString": "$_id"},
            "note_id": 1,
            "note": {"title": 1, "content": 1, "created_by": 1},
            "entities": 1,
            "icd_codes": 1,
            "confidence_scores": 1,
            "average_confidence": 1,
            "created_at": 1,
            "audit_status": 1
        }}
    ]
    results = await db.extractions.aggregate(pipeline).to_list(length=limit)
    return [ExtractionResponse(**r) for r in results]

async def review_extraction(
    extraction_id: str, 
    action: str,  # approve, reject, edit
    corrections: Dict[str, str] = None,
    user_id: str = None
) -> Dict[str, Any]:
    """Process audit review"""
    db = get_db()
    extraction = await db.extractions.find_one({"_id": extraction_id})
    if not extraction:
        raise ValueError("Extraction not found")
    
    if extraction["audit_status"] != "pending":
        raise ValueError("Extraction already reviewed")
    
    timestamp = datetime.now(timezone.utc)
    
    audit_entry = {
        "user_id": user_id,
        "action": action,
        "timestamp": timestamp,
        "corrections": corrections or {}
    }
    
    update_data = {
        "audit_status": "approved" if action == "approve" else "rejected" if action == "reject" else "edited",
        "$push": {"audit_history": audit_entry}
    }
    if corrections:
        update_data["user_corrections"] = corrections
    
    result = await db.extractions.update_one(
        {"_id": extraction_id}, 
        {"$set": update_data}
    )
    
    if result.modified_count:
        # Broadcast realtime update to auditors
        await broadcast_audit_update(extraction_id, action)
    
    return {"success": True, "action": action, "extraction_id": extraction_id}

async def get_extraction_reviews(extraction_id: str) -> List[Dict]:
    """Get audit history for extraction"""
    db = get_db()
    extraction = await db.extractions.find_one(
        {"_id": extraction_id},
        {"audit_history": 1}
    )
    return extraction.get("audit_history", []) if extraction else []

async def get_my_reviews(user_id: str) -> List[Dict]:
    """Get reviews done by specific auditor"""
    db = get_db()
    pipeline = [
        {"$match": {"audit_history.user_id": user_id}},
        {"$unwind": "$audit_history"},
        {"$match": {"audit_history.user_id": user_id}},
        {"$sort": {"audit_history.timestamp": -1}},
        {"$limit": 50}
    ]
    return await db.extractions.aggregate(pipeline).to_list(length=50)
