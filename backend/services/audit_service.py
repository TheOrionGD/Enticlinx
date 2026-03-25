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


async def get_audit_logs(
    limit: int = 50,
    skip: int = 0,
    role_filter: str = None,
    user: str = None,
    action: str = None,
    resource: str = None,
    start_date: datetime = None,
    end_date: datetime = None,
    search: str = None
) -> Dict[str, Any]:
    """Get system-wide audit logs (admin) with advanced filtering and pagination.
    
    Args:
        limit: Maximum number of logs to return (default 50)
        skip: Number of logs to skip for pagination (default 0)
        role_filter: Filter by user role (clinician, admin, auditor)
        user: Filter by username/email (partial match)
        action: Filter by action type
        resource: Filter by resource type (e.g., 'note', 'extraction', 'user')
        start_date: Filter logs from this date onwards
        end_date: Filter logs up to this date
        search: Full-text search in action descriptions
    
    Returns:
        Dict containing 'logs' (list of audit entries) and 'total' (count for pagination)
    """
    db = get_db()
    query: Dict[str, Any] = {}
    
    # Role filter
    if role_filter and role_filter != "all":
        query["role"] = role_filter
    
    # User filter (partial match, case-insensitive)
    if user:
        query["user"] = {"$regex": user, "$options": "i"}
    
    # Action filter
    if action:
        query["action"] = {"$regex": action, "$options": "i"}
    
    # Resource filter
    if resource:
        query["resource"] = resource
    
    # Date range filter
    if start_date or end_date:
        query["timestamp"] = {}
        if start_date:
            query["timestamp"]["$gte"] = start_date
        if end_date:
            query["timestamp"]["$lte"] = end_date
    
    # Full-text search in details
    if search:
        query["$or"] = [
            {"action": {"$regex": search, "$options": "i"}},
            {"user": {"$regex": search, "$options": "i"}},
            {"details.description": {"$regex": search, "$options": "i"}},
            {"details.message": {"$regex": search, "$options": "i"}},
        ]
    
    # Get total count for pagination
    total = await db.audit_logs.count_documents(query)
    
    # Execute query with pagination and sorting
    cursor = db.audit_logs.find(query).sort("timestamp", -1).skip(skip).limit(limit)
    logs = await cursor.to_list(length=limit)
    
    # Convert ObjectId and datetimes
    for log in logs:
        if "_id" in log:
            log["id"] = str(log.pop("_id"))
        if "timestamp" in log and isinstance(log["timestamp"], datetime):
            log["timestamp"] = log["timestamp"].isoformat()
    
    return {"logs": logs, "total": total}


async def get_audit_log_stats(
    start_date: datetime = None,
    end_date: datetime = None
) -> Dict[str, Any]:
    """Get aggregated statistics for audit logs.
    
    Args:
        start_date: Start date for statistics period
        end_date: End date for statistics period
    
    Returns:
        Dict containing aggregated statistics by role, action, and time
    """
    db = get_db()
    match_stage: Dict[str, Any] = {}
    
    if start_date or end_date:
        match_stage["timestamp"] = {}
        if start_date:
            match_stage["timestamp"]["$gte"] = start_date
        if end_date:
            match_stage["timestamp"]["$lte"] = end_date
    
    # Role activity aggregation
    role_pipeline = [
        {"$match": match_stage} if match_stage else {"$match": {}},
        {"$group": {"_id": "$role", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}}
    ]
    role_stats = await db.audit_logs.aggregate(role_pipeline).to_list(length=100)
    
    # Action type aggregation
    action_pipeline = [
        {"$match": match_stage} if match_stage else {"$match": {}},
        {"$group": {"_id": "$action", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 20}
    ]
    action_stats = await db.audit_logs.aggregate(action_pipeline).to_list(length=20)
    
    # Daily activity trend
    daily_pipeline = [
        {"$match": match_stage} if match_stage else {"$match": {}},
        {
            "$group": {
                "_id": {
                    "$dateToString": {"format": "%Y-%m-%d", "date": "$timestamp"}
                },
                "count": {"$sum": 1}
            }
        },
        {"$sort": {"_id": -1}},
        {"$limit": 30}
    ]
    daily_stats = await db.audit_logs.aggregate(daily_pipeline).to_list(length=30)
    
    # Total count
    total_count = await db.audit_logs.count_documents(match_stage if match_stage else {})
    
    return {
        "total": total_count,
        "by_role": [{"role": r["_id"] or "unknown", "count": r["count"]} for r in role_stats],
        "by_action": [{"action": a["_id"], "count": a["count"]} for a in action_stats],
        "daily_trend": [{"date": d["_id"], "count": d["count"]} for d in daily_stats]
    }
async def generate_audit_export() -> str:
    """Generate a CSV export of all audit logs."""
    import csv
    import io
    import json
    db = get_db()
    cursor = db.audit_logs.find().sort("timestamp", -1)
    logs = await cursor.to_list(length=10000)
    
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Timestamp", "User", "Role", "Action", "Resource", "Details"])
    
    for log in logs:
        writer.writerow([
            log.get("timestamp").isoformat() if isinstance(log.get("timestamp"), datetime) else log.get("timestamp"),
            log.get("user"),
            log.get("role"),
            log.get("action"),
            log.get("resource"),
            json.dumps(log.get("details", {}))
        ])
    
    return output.getvalue()
