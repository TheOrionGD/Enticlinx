from typing import Dict, List, Any
from datetime import datetime, timedelta, time, timezone
from database.mongodb import get_async_db
import structlog

logger = structlog.get_logger()

async def get_analytics_data(role: str, days: int = 30, user_id: str | None = None) -> Dict[str, Any]:
    """
    Role-specific analytics data for charts/graphs.
    Returns trends, KPIs, timelines.
    """
    db = await get_async_db()
    end_date = datetime.now(timezone.utc)
    start_date = end_date - timedelta(days=days)
    
    base_match = {"created_at": {"$gte": start_date, "$lt": end_date}}
    
    if role == "admin":
        return await _get_admin_analytics(db, start_date, end_date, days)
    
    elif role == "auditor":
        return await _get_auditor_analytics(db, base_match, user_id)
    
    elif role == "clinician":
        return await _get_clinician_analytics(db, base_match, user_id)
    
    raise ValueError(f"Unsupported role: {role}")

async def _get_admin_analytics(db, start_date, end_date, days: int) -> Dict[str, Any]:
    # Notes per day
    notes_pipeline = [
        {"$match": {"created_at": {"$gte": start_date, "$lt": end_date}}},
        {"$group": {"_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$created_at"}}, "count": {"$sum": 1}}},
        {"$sort": {"_id": 1}},
    ]
    notes_trend = await db.notes.aggregate(notes_pipeline).to_list(length=days)
    notes_per_day = [{"date": item["_id"], "count": item["count"]} for item in notes_trend]
    
    # API usage (extractions)
    api_pipeline = [
        {"$match": {"created_at": {"$gte": start_date, "$lt": end_date}}},
        {"$group": {"_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$created_at"}}, "count": {"$sum": 1}}},
        {"$sort": {"_id": 1}},
    ]
    api_trend = await db.extractions.aggregate(api_pipeline).to_list(length=days)
    api_usage = [{"date": item["_id"], "count": item["count"]} for item in api_trend]
    
    # Additional admin metrics
    total_users = await db.users.count_documents({})
    rejection_rate = await db.extractions.count_documents({"audit_status": "rejected"})
    total_extractions = await db.extractions.count_documents({})
    
    # Extraction entities by category (daily)
    entities_pipeline = [
        {"$match": {"created_at": {"$gte": start_date, "$lt": end_date}}},
        {"$unwind": "$entities"},
        {"$group": {
            "_id": {
                "date": {"$dateToString": {"format": "%Y-%m-%d", "date": "$created_at"}},
                "type": "$entities.type"
            },
            "count": {"$sum": 1}
        }},
        {"$sort": {"_id.date": 1, "_id.type": 1}}
    ]
    entities_raw = await db.extractions.aggregate(entities_pipeline).to_list(length=None)
    
    # Group by date, then by type
    entities_by_date = {}
    for item in entities_raw:
        date = item["_id"]["date"]
        etype = item["_id"]["type"].lower()
        count = item["count"]
        if date not in entities_by_date:
            entities_by_date[date] = {}
        entities_by_date[date][etype] = count
    
    # Convert to list with consistent keys
    entity_types = ["problems", "medications", "anatomy"]  # based on chart
    extraction_entities_trend = []
    for date in sorted(entities_by_date.keys()):
        day_data = {"name": date.split("-")[2]}  # day of month
        for etype in entity_types:
            day_data[etype] = entities_by_date[date].get(etype, 0)
        extraction_entities_trend.append(day_data)

    # Top clinicians (last 30 days)
    clinician_pipeline = [
        {"$match": {"created_at": {"$gte": start_date, "$lt": end_date}}},
        {"$group": {"_id": "$created_by", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 5}
    ]
    top_clinicians_raw = await db.notes.aggregate(clinician_pipeline).to_list(length=5)
    
    top_clinicians = []
    for item in top_clinicians_raw:
        user = await db.users.find_one({"uid": item["_id"]} if item["_id"] else {"uid": ""}, {"name": 1, "email": 1})
        top_clinicians.append({
            "name": user["name"] if user and user.get("name") else (user["email"] if user else item["_id"] or "System"),
            "count": item["count"]
        })

    return {
        "notes_per_day": notes_per_day,
        "api_usage": api_usage,
        "extraction_entities_trend": extraction_entities_trend,
        "total_users": total_users,
        "total_extractions": total_extractions,
        "rejection_rate": rejection_rate,
        "avg_daily_notes": sum(d["count"] for d in notes_per_day) / len(notes_per_day) if notes_per_day else 0,
        "top_clinicians": top_clinicians
    }
async def _get_auditor_analytics(db, base_match: Dict, user_id: str | None) -> Dict[str, Any]:
    pipeline = [
        {"$match": {**base_match, "audit_status": {"$ne": "pending"}}},
        {"$addFields": {
            "first_audit_timestamp": {"$ifNull": [{"$arrayElemAt": ["$audit_history.timestamp", 0]}, "$created_at"]}
        }},
        {"$group": {
            "_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$first_audit_timestamp"}},
            "approved": {"$sum": {"$cond": [{"$eq": ["$audit_status", "FINALIZED"]}, 1, 0]}},
            "rejected": {"$sum": {"$cond": [{"$eq": ["$audit_status", "DOCTOR_REVIEW"]}, 1, 0]}},
            "edited": {"$sum": {"$cond": [{"$eq": ["$audit_status", "AUDIT"]}, 1, 0]}}
        }},
        {"$sort": {"_id": 1}}
    ]
    review_trends = await db.extractions.aggregate(pipeline).to_list(None)
    trends = [{"date": item["_id"], **{k: item.get(k, 0) for k in ["approved", "rejected", "edited"]}} for item in review_trends]
    
    pending = await db.extractions.count_documents({**base_match, "audit_status": "pending"})
    
    total_reviewed = sum(sum(t.get(k, 0) for k in ["approved", "rejected", "edited"]) for t in trends)
    total_rejected = sum(t.get("rejected", 0) for t in trends)
    
    return {
        "review_trends": trends,
        "pending_reviews": pending,
        "rejection_rate": total_rejected / total_reviewed if total_reviewed > 0 else 0
    }

async def _get_clinician_analytics(db, base_match: Dict, user_id: str | None) -> Dict[str, Any]:
    # Clinician: notes created, pending reviews, avg latency
    own_notes = await db.notes.count_documents({**base_match, "created_by": user_id})
    pending = await db.extractions.count_documents({
        **base_match,
        "note_id": {"$in": [n["_id"] for n in await db.notes.find({"created_by": user_id}).to_list(None)]},
        "audit_status": "pending"
    })
    
    # Timeline: recent notes
    timeline_pipeline = [
        {"$match": {**base_match, "created_by": user_id}},
        {"$sort": {"created_at": -1}},
        {"$limit": 10},
        {"$project": {"title": 1, "created_at": 1, "status": {"$ifNull": ["$extraction_status", "draft"]}}}
    ]
    timeline = await db.notes.aggregate(timeline_pipeline).to_list(None)
    
    return {
        "own_notes": own_notes,
        "pending_reviews": pending,
        "recent_notes": timeline
    }

