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
    my_notes = await db.notes.count_documents({"created_by": user_id})
    processed_notes = await db.notes.count_documents({"created_by": user_id, "extraction_status": "completed"})
    pending_notes = await db.notes.count_documents({"created_by": user_id, "extraction_status": {"$in": ["pending", "processing"]}})
    
    recent_notes_cursor = db.notes.find({"created_by": user_id}).sort("created_at", -1).limit(5)
    recent_notes = await recent_notes_cursor.to_list(length=5)
    
    # Serialize PyObjectId for JSON
    for note in recent_notes:
        note["id"] = str(note["_id"])
        if "_id" in note:
            del note["_id"]
        if "created_at" in note:
            note["created_at"] = note["created_at"].isoformat()
            
    return {
        "my_notes": my_notes,
        "processed_notes": processed_notes,
        "pending_notes": pending_notes,
        "recent_notes": recent_notes
    }

async def get_auditor_dashboard(db):
    notes_for_review = await db.extractions.count_documents({"requires_review": True})
    flagged_extractions = notes_for_review  # The requirement implies these may be the same
    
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
        "notes_for_review": notes_for_review,
        "flagged_extractions": flagged_extractions,
        "avg_confidence_score": round(avg_confidence_score, 2),
        "recent_flagged_notes": recent_flagged_notes
    }
