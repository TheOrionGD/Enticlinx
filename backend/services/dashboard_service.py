async def get_admin_dashboard(db):
    total_users = await db.users.count_documents({})
    total_notes = await db.notes.count_documents({})
    processed_notes = await db.notes.count_documents({"extraction_status": "completed"})
    
    # Check if there are other statuses like processing
    pending_notes = await db.notes.count_documents({"extraction_status": {"$in": ["pending", "processing"]}})
    
    total_jobs = await db.jobs.count_documents({})
    
    return {
        "total_users": total_users,
        "total_notes": total_notes,
        "processed_notes": processed_notes,
        "pending_notes": pending_notes,
        "total_jobs": total_jobs
    }

async def get_clinician_dashboard(db, user_id):
    from datetime import datetime, timezone, timedelta
    now = datetime.now(timezone.utc)
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    
    notes_created = await db.notes.count_documents({"user_id": user_id})
    processed_notes = await db.notes.count_documents({"user_id": user_id, "extraction_status": "completed"})
    pending_notes = await db.notes.count_documents({"user_id": user_id, "extraction_status": {"$in": ["pending", "processing"]}})
    notes_today = await db.notes.count_documents({"user_id": user_id, "created_at": {"$gte": today_start}})
    
    # Patients handled (distinct patient names)
    pipeline = [
        {"$match": {"user_id": user_id, "patient_name": {"$ne": None}}},
        {"$group": {"_id": "$patient_name"}},
        {"$count": "count"}
    ]
    cursor = db.notes.aggregate(pipeline)
    result = await cursor.to_list(length=1)
    patients_handled = result[0]["count"] if result else 0
    
    recent_notes_cursor = db.notes.find({"user_id": user_id}).sort("created_at", -1).limit(5)
    recent_notes = await recent_notes_cursor.to_list(length=5)
    
    # Serialize PyObjectId for JSON
    for note in recent_notes:
        note["id"] = str(note["_id"])
        if "_id" in note:
            del note["_id"]
        if "created_at" in note:
            note["created_at"] = note["created_at"].isoformat()
            
    return {
        "notes_created": notes_created,
        "processed_notes": processed_notes,
        "pending_notes": pending_notes,
        "notes_today": notes_today,
        "patients_handled": patients_handled,
        "recent_notes": recent_notes
    }

async def get_auditor_dashboard(db):
    pending_reviews = await db.extractions.count_documents({"requires_review": True})
    rejected = await db.extractions.count_documents({"audit_status": "rejected"})
    approved = await db.extractions.count_documents({"audit_status": "approved"})
    
    pipeline = [{"$group": {"_id": None, "avg_conf": {"$avg": "$average_confidence"}}}]
    cursor = db.extractions.aggregate(pipeline)
    result = await cursor.to_list(length=1)
    avg_confidence_score = result[0]["avg_conf"] if result and result[0]["avg_conf"] is not None else 0.0
    
    recent_flagged_cursor = db.extractions.find({"requires_review": True}).sort("created_at", -1).limit(5)
    recent_flagged_notes = await recent_flagged_cursor.to_list(length=5)
    
    # Serialize PyObjectId for JSON
    for extraction in recent_flagged_notes:
        extraction["id"] = str(extraction["_id"])
        if "_id" in extraction:
            del extraction["_id"]
        if "created_at" in extraction:
            extraction["created_at"] = extraction["created_at"].isoformat()
            
    return {
        "pending_reviews": pending_reviews,
        "rejected": rejected,
        "approved": approved,
        "avg_confidence_score": round(avg_confidence_score, 2),
        "recent_flagged_notes": recent_flagged_notes
    }
