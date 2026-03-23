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
        
        # Notes per day pipeline prep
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
            pipeline = [
                {"$match": {"note_id": {"$in": [str(n["_id"]) for n in await db.notes.find(own_notes_match).to_list(None)]}}}
            ]
            pending_extractions = await db.extractions.count_documents({
                "note_id": {"$in": [str(n["_id"]) for n in await db.notes.find(own_notes_match).to_list(None)]},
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
    
    # Common stats
    today_start = datetime.combine(datetime.now(timezone.utc).date(), time.min).replace(tzinfo=timezone.utc)
    stats["notes_today"] = await db.notes.count_documents({"created_at": {"$gte": today_start}})
    
    return stats
        {
            "$group": {
                "_id": None,
                "avg_confidence": {"$avg": "$average_confidence"},
                "avg_latency": {"$avg": "$latency_ms"}
            }
        }
    ]
    
    avg_cursor = db.extractions.aggregate(pipeline)
    avg_results = await avg_cursor.to_list(length=1)
    
    total_notes = await total_notes_task
    total_extractions = await total_extractions_task
    notes_today = await notes_today_task
    
    avg_confidence = 0.0
    avg_latency = 0.0
    
    if avg_results:
        avg_confidence = avg_results[0].get("avg_confidence", 0.0) or 0.0
        avg_latency = avg_results[0].get("avg_latency", 0.0) or 0.0
        
    return {
        "total_notes": total_notes,
        "total_extractions": total_extractions,
        "average_confidence": round(avg_confidence, 4),
        "average_latency": round(avg_latency, 2),
        "notes_today": notes_today
    }
