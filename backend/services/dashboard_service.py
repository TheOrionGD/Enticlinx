import structlog
from datetime import datetime, time, timezone
from database.mongodb import get_db

logger = structlog.get_logger()

async def get_role_dashboard_stats(role: str, user_id: str = None) -> dict:
    db = get_db()
    
    stats = {}
    
    if role == "admin":
        stats["total_users"] = await db.users.count_documents({})
        stats["total_notes"] = await db.notes.count_documents({})
        stats["total_ai_requests"] = await db.extractions.count_documents({})
        
        pipeline = [
            {"$group": {"_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$created_at"}}, "count": {"$sum": 1}}},
            {"$sort": {"_id": -1}},
            {"$limit": 30}
        ]
        notes_trend = await db.notes.aggregate(pipeline).to_list(length=30)
        stats["notes_per_day"] = [{"date": item["_id"], "count": item["count"]} for item in notes_trend]
        
        pipeline_api = [
            {"$group": {"_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$created_at"}}, "count": {"$sum": 1}}}
        ]
        api_trend = await db.extractions.aggregate(pipeline_api).to_list(length=30)
        stats["api_usage"] = [{"date": item["_id"], "count": item["count"]} for item in api_trend]
        
    elif role == "clinician":
        if user_id:
            own_notes_match = {"created_by": user_id}
            stats["patients_handled"] = await db.notes.count_documents({"created_by": user_id})
            stats["notes_created"] = await db.notes.count_documents({"created_by": user_id})
            own_note_ids = [str(n["_id"]) for n in await db.notes.find(own_notes_match).to_list(None)]
            pending_extractions = await db.extractions.count_documents({
                "note_id": {"$in": own_note_ids},
                "requires_review": True,
                "audit_status": "pending"
            })
            stats["pending_notes"] = pending_extractions
            
    elif role == "auditor":
        stats["pending_reviews"] = await db.extractions.count_documents({
            "requires_review": True, 
            "audit_status": "pending"
        })
        stats["approved"] = await db.extractions.count_documents({"audit_status": "approved"})
        stats["rejected"] = await db.extractions.count_documents({"audit_status": "rejected"})
        stats["edited"] = await db.extractions.count_documents({"audit_status": "edited"})
    
    today_start = datetime.combine(datetime.now(timezone.utc).date(), time.min).replace(tzinfo=timezone.utc)
    stats["notes_today"] = await db.notes.count_documents({"created_at": {"$gte": today_start}})
    
    return stats
