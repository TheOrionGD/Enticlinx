import structlog
from datetime import datetime, time, timezone
from database.mongodb import get_db

logger = structlog.get_logger()

async def get_dashboard_stats() -> dict:
    db = get_db()
    
    total_notes_task = db.notes.count_documents({})
    total_extractions_task = db.extractions.count_documents({})
    
    # Notes today
    today_start = datetime.combine(datetime.now(timezone.utc).date(), time.min).replace(tzinfo=timezone.utc)
    notes_today_task = db.notes.count_documents({"created_at": {"$gte": today_start}})
    
    # Aggregations for averages
    pipeline = [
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
