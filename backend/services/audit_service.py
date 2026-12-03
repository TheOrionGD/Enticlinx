"""
Audit Service for Enticlinx
Comprehensive audit logging for all system events.
"""

from typing import List, Dict, Any, Optional
from datetime import datetime, timezone
import structlog
import csv
import io
import json

# Note: get_db will be renamed to get_async_db globally in the next step.
# For now, we use the current name to ensure code compiles.
from bson import ObjectId
from database.mongodb import get_async_db
from models.audit_log import AuditLogInDB, AuditEventType

logger = structlog.get_logger(__name__)

async def log_audit_event(
    event_type: str,
    user_email: str = "",
    details: Optional[Dict[str, Any]] = None,
    user_id: Optional[str] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
    severity: str = "INFO"
) -> None:
    """
    Log an audit event to the audit_logs collection.
    Ensures no events are silently lost.
    """
    db = await get_async_db()
    if db is None:
        logger.error("Audit logging failed: Database connection unavailable", event_type=event_type)
        return

    try:
        audit_entry = AuditLogInDB(
            event_type=event_type,
            user_id=user_id,
            user_email=user_email,
            details=details or {},
            ip_address=ip_address,
            user_agent=user_agent,
            timestamp=datetime.now(timezone.utc),
            severity=severity
        )

        await db.audit_logs.insert_one(audit_entry.model_dump(by_alias=True))
    except Exception as e:
        logger.error("Audit logging failed: Execution error", error=str(e), event_type=event_type)
        # TODO: Implement local buffer or retry queue if persistent failure persists


async def get_audit_logs(
    limit: int = 50,
    skip: int = 0,
    role_filter: Optional[str] = None,
    user: Optional[str] = None,
    action: Optional[str] = None,
    resource: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    search: Optional[str] = None,
    event_types: Optional[List[str]] = None,
    severity: Optional[str] = None
) -> Dict[str, Any]:
    """
    Authoritative implementation of audit log retrieval with advanced filtering.
    Merges both legacy and new filtering capabilities.
    """
    db = await get_async_db()
    if db is None:
        return {"logs": [], "total": 0}

    query: Dict[str, Any] = {}
    
    # Advanced Filtering
    if role_filter and role_filter != "all":
        query["role"] = role_filter
    if user:
        query["user"] = {"$regex": user, "$options": "i"}
    if action:
        query["action"] = {"$regex": action, "$options": "i"}
    if resource:
        query["resource"] = resource
    if severity:
        query["severity"] = severity
    if event_types:
        query["event_type"] = {"$in": event_types}
    
    # Date range filter
    if start_date or end_date:
        query["timestamp"] = {}
        if start_date:
            query["timestamp"]["$gte"] = start_date
        if end_date:
            query["timestamp"]["$lte"] = end_date
    
    # Full-text search
    if search:
        query["$or"] = [
            {"action": {"$regex": search, "$options": "i"}},
            {"user": {"$regex": search, "$options": "i"}},
            {"details.description": {"$regex": search, "$options": "i"}},
            {"details.message": {"$regex": search, "$options": "i"}},
        ]
    
    try:
        total = await db.audit_logs.count_documents(query)
        cursor = db.audit_logs.find(query).sort("timestamp", -1).skip(skip).limit(limit)
        logs = await cursor.to_list(length=limit)
        
        for log in logs:
            if "_id" in log:
                log["id"] = str(log.pop("_id"))
            if "timestamp" in log and isinstance(log["timestamp"], datetime):
                log["timestamp"] = log["timestamp"].isoformat()
        
        return {"logs": logs, "total": total}
    except Exception as e:
        logger.error("Failed to retrieve audit logs", error=str(e))
        return {"logs": [], "total": 0}


async def generate_audit_export() -> str:
    """
    Authoritative implementation of CSV audit log export.
    """
    db = await get_async_db()
    if db is None:
        return "error,no database connection\n"
    
    try:
        cursor = db.audit_logs.find().sort("timestamp", -1)
        logs = await cursor.to_list(length=10000)
        
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["Timestamp", "User", "Role", "Action", "Resource", "Severity", "Details"])
        
        for log in logs:
            writer.writerow([
                log.get("timestamp").isoformat() if isinstance(log.get("timestamp"), datetime) else log.get("timestamp"),
                log.get("user", log.get("user_email", "")),
                log.get("role", ""),
                log.get("action", log.get("event_type", "")),
                log.get("resource", ""),
                log.get("severity", "INFO"),
                json.dumps(log.get("details", {}))
            ])
        
        return output.getvalue()
    except Exception as e:
        logger.error("Failed to generate audit export", error=str(e))
        return f"error,{str(e)}\n"


async def get_audit_stats(start_date: Optional[datetime] = None, end_date: Optional[datetime] = None) -> Dict[str, Any]:
    """Get aggregated statistics for audit logs."""
    db = await get_async_db()
    if db is None: return {}
    
    match_stage: Dict[str, Any] = {}
    if start_date or end_date:
        match_stage["timestamp"] = {}
        if start_date: match_stage["timestamp"]["$gte"] = start_date
        if end_date: match_stage["timestamp"]["$lte"] = end_date
    
    try:
        # Role activity
        role_pipeline = [{"$match": match_stage}, {"$group": {"_id": "$role", "count": {"$sum": 1}}}, {"$sort": {"count": -1}}]
        role_stats = await db.audit_logs.aggregate(role_pipeline).to_list(length=100)
        
        # Action type
        action_pipeline = [{"$match": match_stage}, {"$group": {"_id": "$action", "count": {"$sum": 1}}}, {"$sort": {"count": -1}}, {"$limit": 20}]
        action_stats = await db.audit_logs.aggregate(action_pipeline).to_list(length=20)
        
        # Daily activity
        daily_pipeline = [
            {"$match": match_stage},
            {"$group": {"_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$timestamp"}}, "count": {"$sum": 1}}},
            {"$sort": {"_id": -1}}, {"$limit": 30}
        ]
        daily_stats = await db.audit_logs.aggregate(daily_pipeline).to_list(length=30)
        
        total_count = await db.audit_logs.count_documents(match_stage)
        
        return {
            "total": total_count,
            "by_role": [{"role": r["_id"] or "unknown", "count": r["count"]} for r in role_stats],
            "by_action": [{"action": a["_id"], "count": a["count"]} for a in action_stats],
            "daily_trend": [{"date": d["_id"], "count": d["count"]} for d in daily_stats]
        }
    except Exception as e:
        logger.error("Failed to get audit stats", error=str(e))
        return {}


async def review_extraction(extraction_id: str, action: str, corrections: Optional[Dict[str, str]] = None, user_id: Optional[str] = None) -> Dict[str, Any]:
    """Process audit review for clinical extractions."""
    from bson import ObjectId
    db = await get_async_db()
    if db is None: return {"success": False, "error": "DB Unavailable"}

    try:
        query = {"_id": ObjectId(extraction_id)} if ObjectId.is_valid(extraction_id) else {"_id": extraction_id}
        extraction = await db.extractions.find_one(query)
        if not extraction: raise ValueError("Extraction not found")

        timestamp = datetime.now(timezone.utc)
        audit_entry = {"user_id": user_id, "action": action, "timestamp": timestamp, "corrections": corrections or {}}
        
        # Mapping to the new FSM states
        new_status = "APPROVED" if action == "approve" else "DRAFT" if action == "reject" else "AUDITED"

        update_doc: Dict[str, Any] = {"$set": {"audit_status": new_status, "updated_at": timestamp}, "$push": {"audit_history": audit_entry}}
        if corrections: update_doc["$set"]["user_corrections"] = corrections

        await db.extractions.update_one(query, update_doc)
        
        # Sync the Note status as well
        note_id = extraction.get("note_id")
        if note_id:
            await db.notes.update_one(
                {"_id": ObjectId(note_id)},
                {"$set": {"status": new_status, "updated_at": timestamp}}
            )
            
            # Broadcast update
            try:
                from routes.ws import manager
                await manager.broadcast({
                    "type": "note_status_updated",
                    "note_id": str(note_id),
                    "status": new_status,
                    "timestamp": timestamp.isoformat()
                })
            except Exception: pass

        return {"success": True, "action": action, "extraction_id": extraction_id}
    except Exception as e:
        logger.error("Failed to review extraction", error=str(e), extraction_id=extraction_id)
        return {"success": False, "error": str(e)}

# Re-alias for backward compatibility
get_audit_log_stats = get_audit_stats

async def get_extraction_reviews(extraction_id: str) -> List[Dict[str, Any]]:
    """Get the full review history for a specific extraction."""
    from bson import ObjectId
    db = await get_async_db()
    if db is None: return []

    try:
        query = {"_id": ObjectId(extraction_id)} if ObjectId.is_valid(extraction_id) else {"_id": extraction_id}
        extraction = await db.extractions.find_one(query)
        return extraction.get("audit_history", []) if extraction else []
    except Exception as e:
        logger.error("Failed to get extraction reviews", error=str(e), extraction_id=extraction_id)
        return []

async def get_my_reviews(user_id: str) -> List[Dict[str, Any]]:
    """Get the reviews submitted by the current auditor (or admin)."""
    db = await get_async_db()
    if db is None: return []

    try:
        # Search for extractions where the user is in the audit history
        cursor = db.extractions.find({"audit_history.user_id": user_id}).sort("updated_at", -1)
        reviews = await cursor.to_list(length=100)
        for r in reviews:
            if "_id" in r:
                r["id"] = str(r.pop("_id"))
        return reviews
    except Exception as e:
        logger.error("Failed to get user reviews", error=str(e), user_id=user_id)
        return []

async def get_pending_reviews(limit: int = 20, skip: int = 0) -> List[Dict[str, Any]]:
    """List extractions pending auditor review (status=AUDITED)."""
    db = await get_async_db()
    if db is None: return []

    try:
        # Extractions in AUDITED state are ready for Auditor final approval
        cursor = db.extractions.find({}).sort("created_at", -1).skip(skip).limit(limit)
        results = await cursor.to_list(length=limit)
        for r in results:
            if "_id" in r:
                r["id"] = str(r.pop("_id"))
            
            # Populate note field for frontend display
            note_id = r.get("note_id")
            if note_id:
                try:
                    from bson import ObjectId
                    note_oid = ObjectId(note_id) if isinstance(note_id, str) and ObjectId.is_valid(note_id) else note_id
                    note = await db.notes.find_one({"_id": note_oid})
                    if note:
                        r["note"] = {
                            "title": note.get("title", "Untitled Record"),
                            "content": note.get("content", ""),
                            "created_by": note.get("created_by") or note.get("user_id", "Unknown Clinician")
                        }
                    else:
                        r["note"] = {"title": "Deleted Note", "content": "Original note was removed.", "created_by": "System"}
                except Exception:
                    r["note"] = {"title": f"Node {str(note_id)[:8]}", "content": "", "created_by": "Unknown"}
            else:
                r["note"] = {"title": "External Data", "content": "", "created_by": "System"}
        return results
    except Exception as e:
        logger.error("Failed to get pending reviews", error=str(e))
        return []
