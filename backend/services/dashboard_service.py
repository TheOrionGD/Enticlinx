async def get_admin_dashboard(db):
    total_users = await db.users.count_documents({})
    total_notes = await db.notes.count_documents({})
    processed_notes = await db.notes.count_documents({"extraction_status": "completed"})
    
    # Check if there are other statuses like processing
    pending_notes = await db.notes.count_documents({"extraction_status": {"$in": ["pending", "processing"]}})
    
    total_jobs = await db.jobs.count_documents({})
    
    # Aggregate notes per day (last 30 days)
    from datetime import datetime, timezone, timedelta
    now = datetime.now(timezone.utc)
    thirty_days_ago = now - timedelta(days=30)
    
    notes_pipeline = [
        {"$match": {"created_at": {"$gte": thirty_days_ago}}},
        {"$group": {
            "_id": {
                "$dateToString": {
                    "format": "%Y-%m-%d",
                    "date": "$created_at"
                }
            },
            "count": {"$sum": 1}
        }},
        {"$sort": {"_id": 1}}
    ]
    
    notes_cursor = db.notes.aggregate(notes_pipeline)
    notes_per_day = await notes_cursor.to_list(length=None)
    notes_per_day = [{"date": item["_id"], "count": item["count"]} for item in notes_per_day]
    
    # Aggregate API usage (jobs per day, assuming jobs represent API calls)
    jobs_pipeline = [
        {"$match": {"created_at": {"$gte": thirty_days_ago}}},
        {"$group": {
            "_id": {
                "$dateToString": {
                    "format": "%Y-%m-%d",
                    "date": "$created_at"
                }
            },
            "count": {"$sum": 1}
        }},
        {"$sort": {"_id": 1}}
    ]
    
    jobs_cursor = db.jobs.aggregate(jobs_pipeline)
    api_usage = await jobs_cursor.to_list(length=None)
    api_usage = [{"date": item["_id"], "count": item["count"]} for item in api_usage]
    
    return {
        "total_users": total_users,
        "total_notes": total_notes,
        "processed_notes": processed_notes,
        "pending_notes": pending_notes,
        "total_jobs": total_jobs,
        "notes_per_day": notes_per_day,
        "api_usage": api_usage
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
            
    # Get recent suggestions (entities from recent pending/completed extractions)
    suggestions = []
    if recent_notes:
        note_ids = [n.get("id") or str(n.get("_id", "")) for n in recent_notes]
        # Clean up note_ids
        note_ids = [nid for nid in note_ids if nid]
        
        if note_ids:
            from bson import ObjectId
            # Use string representation since notes might store it as string or ObjectId
            obj_ids = []
            for nid in note_ids:
                try:
                    obj_ids.append(ObjectId(nid))
                except Exception as e: logger.warning("Silent error suppressed", error=str(e))
                    
            extractions_cursor = db.extractions.find({
                "$or": [
                    {"note_id": {"$in": note_ids}},
                    {"note_id": {"$in": obj_ids}}
                ]
            }).sort("created_at", -1).limit(5)
            
            recent_extractions = await extractions_cursor.to_list(length=5)
            
            suggestion_id = 1
            for ext in recent_extractions:
                entities = ext.get("entities", [])
                for ent in entities:
                    if "icd_code" in ent and ent["icd_code"]:
                        suggestions.append({
                            "id": suggestion_id,
                            "text": f"Found {ent.get('text', 'entity')} — {ent.get('type', 'Unknown')} detected in recent note. Verify as primary or secondary dx.",
                            "code": ent["icd_code"],
                            "confidence": ent.get("confidence", 0.0),
                            "status": "pending" if ext.get("audit_status") == "pending" else "accepted"
                        })
                        suggestion_id += 1
                        if len(suggestions) >= 3:
                            break
                if len(suggestions) >= 3:
                    break

    return {
        "notes_created": notes_created,
        "processed_notes": processed_notes,
        "pending_notes": pending_notes,
        "notes_today": notes_today,
        "patients_handled": patients_handled,
        "recent_notes": recent_notes,
        "recent_suggestions": suggestions
    }

async def get_nurse_dashboard(db):
    """
    Dashboard for Nurses.
    Focuses on ICD validation and entity review tasks.
    """
    from models.workflow import WorkflowStatus
    
    # CSER handles tasks in SUBMITTED state
    pending_validations = await db.extractions.count_documents({
        "audit_status": WorkflowStatus.AI_PROCESSED
    })
    
    reviewed = await db.extractions.count_documents({
        "audit_status": WorkflowStatus.DOCTOR_REVIEW
    })
    
    pipeline = [{"$group": {"_id": None, "avg_conf": {"$avg": "$average_confidence"}}}]
    cursor = db.extractions.aggregate(pipeline)
    result = await cursor.to_list(length=1)
    avg_confidence_score = result[0]["avg_conf"] if result and result[0]["avg_conf"] is not None else 0.0
    
    recent_work_cursor = db.extractions.find({
        "audit_status": WorkflowStatus.AI_PROCESSED
    }).sort("created_at", -1).limit(5)
    
    recent_work = await recent_work_cursor.to_list(length=5)
    for ext in recent_work:
        ext["id"] = str(ext["_id"])
        if "_id" in ext: del ext["_id"]
        if "created_at" in ext: ext["created_at"] = ext["created_at"].isoformat()
            
    return {
        "pending_validations": pending_validations,
        "reviewed": reviewed,
        "avg_confidence_score": round(avg_confidence_score, 2),
        "recent_work": recent_work
    }


async def get_auditor_dashboard(db):
    """
    Dashboard for Auditors.
    Focuses on compliance validation and final audit reports.
    """
    from models.workflow import WorkflowStatus
    
    # Auditor handles tasks in AUDIT (ready for audit after doctor approval)
    pending_reviews = await db.extractions.count_documents({
        "audit_status": WorkflowStatus.AUDIT
    })
    
    approved = await db.extractions.count_documents({
        "audit_status": WorkflowStatus.FINALIZED
    })

    # For now, edited/rejected are derived or 0 until we have explicit tracking
    # But we can count extractions that were sent back to DOCTOR_REVIEW as 'rejected' 
    # and those that have user_corrections as 'edited'
    rejected = await db.extractions.count_documents({
        "audit_status": WorkflowStatus.DOCTOR_REVIEW,
        "audit_history.action": "reject"
    })
    
    edited = await db.extractions.count_documents({
        "user_corrections": {"$exists": True, "$ne": {}}
    })

    from datetime import datetime, timezone
    today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    notes_today = await db.extractions.count_documents({
        "created_at": {"$gte": today_start}
    })
    
    recent_audits_cursor = db.extractions.find({
        "audit_status": WorkflowStatus.AUDIT
    }).sort("created_at", -1).limit(5)
    
    recent_audits = await recent_audits_cursor.to_list(length=5)
    for ext in recent_audits:
        ext["id"] = str(ext["_id"])
        if "_id" in ext: del ext["_id"]
        if "created_at" in ext: ext["created_at"] = ext["created_at"].isoformat()
            
    return {
        "pending_reviews": pending_reviews,
        "approved": approved,
        "rejected": rejected,
        "edited": edited,
        "notes_today": notes_today,
        "recent_audits": recent_audits
    }
