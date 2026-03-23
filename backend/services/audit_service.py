from typing import List, Dict, Any, Optional
from datetime import datetime, timezone
from database.mongodb import get_db
from models.extraction import ExtractionResponse
from core.roles import Role


async def log_audit_event(action: str, user_email: str, details: dict = None) -> None:
    """Log an audit event to the audit_logs collection."""
    db = get_db()
    try:
        await db.audit_logs.insert_one({
            "action": action,
            "user": user_email,
            "details": details or {},
            "timestamp": datetime.now(timezone.utc),
        })
    except Exception:
        pass  # Non-blocking audit log


async def get_pending_reviews(limit: int = 20, skip: int = 0) -> List[dict]:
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
    # Convert ObjectId and datetimes
    for r in results:
        if "_id" in r:
            r.pop("_id", None)
        if "created_at" in r and isinstance(r["created_at"], datetime):
            r["created_at"] = r["created_at"].isoformat()
    return results


async def review_extraction(
    extraction_id: str,
    action: str,
    corrections: Optional[Dict[str, str]] = None,
    user_id: str = None
) -> Dict[str, Any]:
    """Process audit review"""
    from bson import ObjectId
    db = get_db()

    query = {"_id": ObjectId(extraction_id)} if ObjectId.is_valid(extraction_id) else {"_id": extraction_id}
    extraction = await db.extractions.find_one(query)
    if not extraction:
        raise ValueError("Extraction not found")

    if extraction.get("audit_status") != "pending":
        raise ValueError("Extraction already reviewed")

    timestamp = datetime.now(timezone.utc)

    audit_entry = {
        "user_id": user_id,
        "action": action,
        "timestamp": timestamp,
        "corrections": corrections or {}
    }

    new_status = "approved" if action == "approve" else "rejected" if action == "reject" else "edited"

    update_doc: Dict[str, Any] = {
        "$set": {"audit_status": new_status},
        "$push": {"audit_history": audit_entry}
    }
    if corrections:
        update_doc["$set"]["user_corrections"] = corrections

    result = await db.extractions.update_one(query, update_doc)

    if result.modified_count:
        try:
            from routes.ws import broadcast_audit_update
            await broadcast_audit_update(extraction_id, action)
        except Exception:
            pass

    return {"success": True, "action": action, "extraction_id": extraction_id}


async def get_extraction_reviews(extraction_id: str) -> List[Dict]:
    """Get audit history for extraction"""
    from bson import ObjectId
    db = get_db()
    query = {"_id": ObjectId(extraction_id)} if ObjectId.is_valid(extraction_id) else {"_id": extraction_id}
    extraction = await db.extractions.find_one(query, {"audit_history": 1})
    history = extraction.get("audit_history", []) if extraction else []
    for entry in history:
        if "timestamp" in entry and isinstance(entry["timestamp"], datetime):
            entry["timestamp"] = entry["timestamp"].isoformat()
    return history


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
    results = await db.extractions.aggregate(pipeline).to_list(length=50)
    for r in results:
        if "_id" in r:
            r["id"] = str(r.pop("_id"))
    return results


async def get_audit_logs(limit: int = 50, skip: int = 0, role_filter: str = None) -> List[Dict]:
    """Get system-wide audit logs (admin)"""
    db = get_db()
    query = {}
    if role_filter and role_filter != "all":
        query["role"] = role_filter
    cursor = db.audit_logs.find(query).sort("timestamp", -1).skip(skip).limit(limit)
    logs = await cursor.to_list(length=limit)
    for log in logs:
        if "_id" in log:
            log["id"] = str(log.pop("_id"))
        if "timestamp" in log and isinstance(log["timestamp"], datetime):
            log["timestamp"] = log["timestamp"].isoformat()
    return logs
