"""
Extraction Service for EntityEase
Clinical entity extraction with job tracking and result linking.
"""

import hashlib
import structlog  # type: ignore
import uuid
import time
import asyncio
from datetime import datetime, timezone
from typing import Optional
from bson import ObjectId  # type: ignore
from database.mongodb import get_async_db, get_database, get_client  # type: ignore
from models.extraction import ExtractionInDB  # type: ignore
from models.job import JobInDB, JobStatus  # type: ignore
from services import ai_pipeline as _ai_pipeline_module  # type: ignore
from services.audit_service import log_audit_event  # type: ignore
from utils.metrics import EXTRACTION_COUNT, EXTRACTION_FAILURE_COUNT  # type: ignore
from core.config import settings  # type: ignore
from core.response import success_response  # type: ignore
import fastapi  # type: ignore
from fastapi import HTTPException  # type: ignore

logger = structlog.get_logger()

# Get extraction settings with proper defaults and logging
_confidence_threshold = getattr(settings, "CONFIDENCE_THRESHOLD", None)
if _confidence_threshold is None:
    logger.warning("CONFIDENCE_THRESHOLD not set in settings; using default 0.75")
    _confidence_threshold = 0.75
CONFIDENCE_THRESHOLD = _confidence_threshold

_max_input_length = getattr(settings, "EXTRACTION_MAX_INPUT_LENGTH", None)
if _max_input_length is None:
    logger.warning("EXTRACTION_MAX_INPUT_LENGTH not set in settings; using default 10000")
    _max_input_length = 10000
MAX_INPUT_LENGTH = _max_input_length


def compute_content_hash(text: str, version: str) -> str:
    """
    Compute a deterministic SHA-256 hash of input text and model version.
    Ensures 'Same input + Same model = Same output'.
    """
    payload = f"{version}:{text}".encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def _safe_object_id(value):
    """Return ObjectId if valid, otherwise raise ValueError."""
    try:
        if isinstance(value, ObjectId):
            return value
        return ObjectId(value)
    except Exception:
        raise ValueError(f"Invalid ObjectId format: {value}")


async def process_extraction(
    note_id: str, 
    note_text: str, 
    job_id: Optional[str] = None,
    model_version: str = "spacy-han-icd-v1.0", 
    user_id: str = "system"
) -> dict:
    """
    Process a clinical note and extract entities.
    
    This function:
    1. Validates input
    2. Checks for cached results
    3. Runs the ML pipeline
    4. Stores and returns results
    5. Updates the linked job with the extraction result
    """
    db = await get_async_db()

    # --- Input validation ---
    from fastapi import HTTPException
    if len(note_text) > MAX_INPUT_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"Input text too long: {len(note_text)} chars (max {MAX_INPUT_LENGTH})"
        )

    # ── Idempotency Check (Content-Aware) ──────────────────────────────
    content_hash = compute_content_hash(note_text, model_version)
    
    # Check if this exact extraction already exists in truth store
    existing = await db.extractions.find_one({"content_hash": content_hash})
    if existing:
        extraction_id = str(existing["_id"])
        safe_hash = str(content_hash)
        logger.info("Deterministic match found in Extractions", hash=safe_hash[:8])  # type: ignore
        
        if job_id:
            from services.job_service import atomic_transition
            await atomic_transition(
                job_id=job_id,
                from_status=JobStatus.PENDING,
                to_status=JobStatus.COMPLETED,
                extra_fields={"extraction_id": extraction_id}
            )
        
        # --- ENSURE NOTE STATUS TRANSITION (Even on Cache Hit) ---
        if note_id:
            avg_confidence = existing.get("average_confidence", 0.0)
            review_priority = "NORMAL"
            if avg_confidence > 0.9:
                review_priority = "LOW_PRIORITY_REVIEW"
            elif avg_confidence < 0.6:
                review_priority = "HIGH_PRIORITY_REVIEW"

            from core.roles import can_transition, SYSTEM_ACTOR_AI
            can_move = can_transition(None, "SUBMITTED", "REVIEWED", is_system=True) or \
                       can_transition(None, "PROCESSING", "REVIEWED", is_system=True)
            
            if can_move:
                await db.notes.update_one(
                    {"_id": ObjectId(note_id)},
                    {
                        "$set": {
                            "status": "REVIEWED", 
                            "review_priority": review_priority,
                            "updated_at": datetime.now(timezone.utc)
                        }
                    }
                )
                
                try:
                    from routes.ws import manager
                    await manager.broadcast({
                        "type": "note_status_updated",
                        "note_id": note_id,
                        "status": "REVIEWED",
                        "timestamp": datetime.now(timezone.utc).isoformat()
                    })
                except Exception: pass

                await log_audit_event("NOTE_AUTO_PROCESSED_CACHED", SYSTEM_ACTOR_AI, {
                    "note_id": note_id, 
                    "new_status": "REVIEWED",
                    "priority": review_priority,
                    "confidence": avg_confidence
                })

        existing["id"] = extraction_id
        if "_id" in existing:
            del existing["_id"]
        return {"success": True, "data": existing, "message": "Idempotent match (Extractions)"}

    # Check dedicated cache (Best-effort performance layer)
    cached = await db.llm_cache.find_one({"content_hash": content_hash})
    if cached:
        safe_hash = str(content_hash)
        logger.info("Deterministic match found in Cache", hash=safe_hash[:8])
        entities_data = cached.get("entities", [])
        avg_confidence = cached.get("average_confidence", 0.0)
        
        result_data = {
            "entities": entities_data, 
            "average_confidence": avg_confidence,
            "model_version": model_version,
            "cached": True
        }
        
        if job_id:
            from services.job_service import atomic_transition
            await atomic_transition(
                job_id=job_id,
                from_status=JobStatus.PENDING,
                to_status=JobStatus.COMPLETED,
                extra_fields={"result": result_data}
            )
        
        return {"success": True, "data": result_data, "message": "Idempotent match (Cache)"}

    logger.info("Starting entity extraction for note", note_id=note_id, job_id=job_id)
    start_time = time.time()

    try:
        # --- Run ML Pipeline ---
        # --- Run ML Pipeline in Parallel with AI Analysis ---
        logger.info("Accessing AI pipeline and Analysis engine", note_id=note_id)
        
        from services.gemini_service import analyze_note_for_auditor
        
        # Run extraction and analysis in parallel to save time
        pipeline = _ai_pipeline_module.pipeline or await _ai_pipeline_module.get_pipeline_async()
        
        extraction_task = pipeline.process_note(note_text)
        analysis_task = analyze_note_for_auditor(note_text)
        
        pipeline_result, ai_analysis = await asyncio.gather(extraction_task, analysis_task)
        
        logger.info("Pipeline and Analysis result received", note_id=note_id)
        latency = time.time() - start_time

        # --- Extract entities from pipeline result ---
        if "data" in pipeline_result and "entities" in pipeline_result["data"]:
            entities_raw = pipeline_result["data"]["entities"]
        elif "entities" in pipeline_result:
            entities_raw = pipeline_result["entities"]
        else:
            entities_raw = []

        entities_data = []
        for e in entities_raw:
            # Enforce canonical field and block UNKNOWN
            icd_code_value = e.get("icd_code") or e.get("icd11_code")
            if not icd_code_value or icd_code_value in ["UNKNOWN", "MAPPING_FAILED"]:
                logger.error("System contract violation: entity missing ICD code", entity=e.get("text"))
                # Flag as failed mapping instead of silent pseudo-success
                icd_code_value = "ERROR_MAPPING_FAILED"
                
            entities_data.append({
                "text": e.get("text", ""),
                "type": e.get("type", "Unknown"),
                "confidence": e.get("confidence", 0.0),
                "icd11_code": icd_code_value,
                "icd_code": icd_code_value,
                "icd_confidence": e.get("icd_confidence", 0.0)
            })

        avg_confidence = (
            pipeline_result.get("confidence")
            or (sum(e["confidence"] for e in entities_data) / len(entities_data) if entities_data else 0.0)
        )
        requires_review = avg_confidence < CONFIDENCE_THRESHOLD

        # --- Store extraction result ---
        extraction = ExtractionInDB(
            note_id=note_id,
            user_id=user_id,
            entities=entities_data,
            model_version=model_version,
            average_confidence=avg_confidence,
            latency_ms=latency * 1000,
            requires_review=requires_review,
            note_text=note_text,
            icd_codes=[e.get("icd_code") for e in entities_data if e.get("icd_code") and e.get("icd_code") != "UNKNOWN"],
            confidence_scores=[e.get("confidence", 0.0) for e in entities_data],
            ai_analysis=ai_analysis
        )

        extraction_data = extraction.model_dump(by_alias=True)
        extraction_data["content_hash"] = content_hash  # Link to truth
        
        client = get_client()
        if not client:
            # Fallback if client is not available (should not happen in prod)
            db = await get_async_db()
            result = await db.extractions.insert_one(extraction_data)
            extraction_id = str(result.inserted_id)
            extraction.id = result.inserted_id

            if job_id:
                from services.job_service import atomic_transition
                job_result = {
                    "extraction_id": extraction_id,
                    "note_id": note_id,
                    "entities": entities_data,
                    "average_confidence": avg_confidence,
                    "latency_ms": latency * 1000,
                    "model_version": model_version
                }
                await atomic_transition(
                    job_id=job_id,
                    from_status=JobStatus.PROCESSING,
                    to_status=JobStatus.COMPLETED,
                    extra_fields={"extraction_id": extraction_id, "result": job_result}
                )

            await db.notes.update_one(
                {"_id": ObjectId(note_id)},
                {"$set": {"status": "PROCESSING", "updated_at": datetime.now(timezone.utc)}}
            )

            review_priority = "NORMAL"
            if avg_confidence > 0.9:
                review_priority = "LOW_PRIORITY_REVIEW"
            elif avg_confidence < 0.6:
                review_priority = "HIGH_PRIORITY_REVIEW"

            # Transition to REVIEWED
            from core.roles import can_transition, SYSTEM_ACTOR_AI
            if can_transition(None, "PROCESSING", "REVIEWED", is_system=True):
                await db.notes.update_one(
                    {"_id": ObjectId(note_id)},
                    {
                        "$set": {
                            "status": "REVIEWED", 
                            "review_priority": review_priority,
                            "updated_at": datetime.now(timezone.utc)
                        }
                    }
                )
                
                # Broadcast final state
                try:
                    from routes.ws import manager
                    await manager.broadcast({
                        "type": "note_status_updated",
                        "note_id": note_id,
                        "status": "REVIEWED",
                        "timestamp": datetime.now(timezone.utc).isoformat()
                    })
                except Exception: pass

                await log_audit_event("NOTE_AUTO_PROCESSED", SYSTEM_ACTOR_AI, {
                    "note_id": note_id, 
                    "new_status": "REVIEWED",
                    "priority": review_priority,
                    "confidence": avg_confidence,
                    "previous_state": "PROCESSING"
                })
            else:
                await db.notes.update_one(
                    {"_id": ObjectId(note_id)},
                    {"$set": {"review_priority": review_priority}}
                )
        else:
            async with await client.start_session() as session:
                async with session.start_transaction():
                    db = client[settings.DATABASE_NAME]
                    
                    # Insert extraction
                    result = await db.extractions.insert_one(extraction_data, session=session)
                    extraction_id = str(result.inserted_id)
                    extraction.id = result.inserted_id

                    # Update job if present (using atomic_transition)
                    if job_id:
                        from services.job_service import atomic_transition
                        job_result = {
                            "extraction_id": extraction_id,
                            "note_id": note_id,
                            "entities": entities_data,
                            "average_confidence": avg_confidence,
                            "latency_ms": latency * 1000,
                            "model_version": model_version
                        }
                        await atomic_transition(
                            job_id=job_id,
                            from_status=JobStatus.PROCESSING,
                            to_status=JobStatus.COMPLETED,
                            extra_fields={"extraction_id": extraction_id, "result": job_result}
                        )

                    # --- Transition Note to PROCESSING ---
                    # Ensures observability during AI execution
                    await db.notes.update_one(
                        {"_id": ObjectId(note_id), "status": {"$in": ["SUBMITTED", "PROCESSING"]}},
                        {"$set": {"status": "PROCESSING", "updated_at": datetime.now(timezone.utc)}},
                        session=session
                    )

                    # --- Confidence-Based Routing (Safe Version) ---
                    # confidence > 0.9 -> LOW_PRIORITY_REVIEW
                    # confidence < 0.6 -> HIGH_PRIORITY_REVIEW
                    # Never allow direct transition to AUDITED by AI
                    
                    review_priority = "NORMAL"
                    if avg_confidence > 0.9:
                        review_priority = "LOW_PRIORITY_REVIEW"
                    elif avg_confidence < 0.6:
                        review_priority = "HIGH_PRIORITY_REVIEW"
                        
                    # Transition to REVIEWED
                    from core.roles import can_transition, SYSTEM_ACTOR_AI
                    can_move = can_transition(None, "PROCESSING", "REVIEWED", is_system=True)
                    logger.info("Checking AI transition to REVIEWED", can_move=can_move, note_id=note_id)
                    
                    if can_move:
                        await db.notes.update_one(
                            {"_id": ObjectId(note_id)},
                            {
                                "$set": {
                                    "status": "REVIEWED", 
                                    "review_priority": review_priority,
                                    "updated_at": datetime.now(timezone.utc)
                                }
                            },
                            session=session
                        )
                        
                        # Broadcast final state
                        try:
                            from routes.ws import manager
                            await manager.broadcast({
                                "type": "note_status_updated",
                                "note_id": note_id,
                                "status": "REVIEWED",
                                "timestamp": datetime.now(timezone.utc).isoformat()
                            })
                        except Exception: pass

                        await log_audit_event("NOTE_AUTO_PROCESSED", SYSTEM_ACTOR_AI, {
                            "note_id": note_id, 
                            "new_status": "REVIEWED",
                            "priority": review_priority,
                            "confidence": avg_confidence,
                            "previous_state": "PROCESSING"
                        })
                    else:
                        await db.notes.update_one(
                            {"_id": ObjectId(note_id)},
                            {"$set": {"review_priority": review_priority}}
                        )

        # --- Store in cache (Best-effort performance layer, outside transaction) ---
        db = await get_async_db()
        try:
            await db.llm_cache.insert_one({
                "content_hash": content_hash,
                "note_hash": hashlib.sha256(note_text.encode("utf-8")).hexdigest(),
                "entities": entities_data,
                "average_confidence": avg_confidence,
                "model_version": model_version,
                "note_id": note_id,
                "processed_at": datetime.now(timezone.utc),
                "ai_analysis": ai_analysis
            })
        except Exception as e:
            logger.warning("Cache update failed - non-critical", error=str(e))

        EXTRACTION_COUNT.inc()

        # --- Prepare response ---
        data_out = extraction.model_dump(by_alias=False)
        data_out["id"] = extraction_id

        return {
            "success": True,
            "data": data_out,
            "message": "Extraction successful"
        }

    except Exception as e:
        latency = time.time() - start_time
        logger.error("Extraction failed", error=str(e), job_id=job_id)
        EXTRACTION_FAILURE_COUNT.inc()
        
        # Update job with failure (using atomic_transition)
        if job_id:
            from services.job_service import atomic_transition
            await atomic_transition(
                job_id=job_id,
                from_status=JobStatus.PROCESSING, # Likely failing during processing
                to_status=JobStatus.FAILED,
                extra_fields={"error_message": str(e)}
            )
        
        # Revert note to ERROR state for human correction
        if note_id:
            db = await get_async_db()
            await db.notes.update_one(
                {"_id": ObjectId(note_id)},
                {
                    "$set": {
                        "status": "ERROR",
                        "review_priority": "HIGH_PRIORITY_REVIEW", # Flag for Doctor attention
                        "updated_at": datetime.now(timezone.utc)
                    },
                    "$push": {
                        "compliance_flags": {
                            "user": "SYSTEM_AI",
                            "issue": f"AI Processing Failed: {str(e)}",
                            "timestamp": datetime.now(timezone.utc)
                        }
                    }
                }
            )
            await log_audit_event("NOTE_AUTO_PROCESS_FAILED", "SYSTEM_AI", {
                "note_id": note_id, 
                "error": str(e),
                "previous_state": "PROCESSING"
            })

        return {
            "success": False,
            "error": f"Extraction failed securely - {str(e)}"
        }


async def get_extraction_by_id(ext_id: str) -> dict | None:
    """Get extraction by MongoDB ObjectId."""
    db = await get_async_db()
    if not ObjectId.is_valid(ext_id):
        return None
    extraction = await db.extractions.find_one({"_id": ObjectId(ext_id)})
    if extraction:
        extraction["id"] = str(extraction.pop("_id"))
    return extraction


async def get_extraction_by_job_id(job_id: str) -> dict | None:
    """
    Get extraction by job_id.
    
    Links job to extraction result for frontend polling.
    """
    db = await get_async_db()
    
    # First find the job
    job = await db.jobs.find_one({"job_id": job_id})
    if not job:
        return None
    
    # If job has extraction_id, fetch that
    extraction_id = job.get("extraction_id")
    if extraction_id:
        return await get_extraction_by_id(extraction_id)
    
    current_status = job.get("status")
    # If job has not yet completed, return its current progress
    if current_status in [JobStatus.PENDING, JobStatus.QUEUED, JobStatus.PROCESSING]:
        progress = 25 if current_status == JobStatus.PENDING else 50 if current_status == JobStatus.QUEUED else 75
        return {
            "job_id": job_id,
            "status": current_status,
            "progress": progress,
            "note_id": job.get("note_id"),
            "processing": True
        }
    
    # If job failed, return error information
    if current_status == JobStatus.FAILED:
        return {
            "job_id": job_id,
            "status": JobStatus.FAILED,
            "error": job.get("error_message", "Unknown error"),
            "failed": True
        }
    
    # If job completed but extraction is not linked, return job status instead of false 404
    if current_status == JobStatus.COMPLETED:
        return {
            "job_id": job_id,
            "status": JobStatus.COMPLETED,
            "warning": "Job completed but extraction result not yet linked"
        }
    
    return None


async def trigger_extraction_async(
    note_id: str, 
    note_text: str, 
    user_email: str
) -> dict:
    """
    Trigger extraction as an async job with strict determinism.
    Ordering: DB INSERT -> TASK ENQUEUE -> MARK QUEUED.
    """
    from services.job_service import JobService
    
    # Step 1: PERSIST Job (PENDING)
    # This ensures the job exists in truth store before any async activity.
    try:
        job = await JobService.create_job(note_id=note_id, user_id=user_email)
        job_id = job.job_id
    except Exception as e:
        logger.error("Step 1 Failed: DB Persistence Error", error=str(e), note_id=note_id)
        return {
            "success": False,
            "error": f"Internal state error: failed to persist job - {str(e)}"
        }

    # Step 2: DISPATCH to Celery
    try:
        from worker.tasks import extract_entities_task  # type: ignore
        # Confirm write availability before sending task
        extract_entities_task.delay(job_id, note_id, note_text)
    except Exception as e:
        logger.error("Step 2 Failed: Celery Dispatch Error", error=str(e), job_id=job_id)
        # Attempt recovery: mark job as failed immediately
        try:
            from services.job_service import JobStatus
            db = await get_async_db()
            await db.jobs.update_one(
                {"job_id": job_id}, 
                {"$set": {
                    "status": JobStatus.FAILED, 
                    "error_message": f"Celery broker failure: {str(e)}"
                }}
            )
        except Exception: pass
        
        return {
            "success": False,
            "error": "Service Unavailable: Extraction queue offline"
        }

    # Step 3: Transition Note to PROCESSING and Broadcast
    # This matches the "magic moment" where the UI updates instantly
    try:
        db = await get_async_db()
        await db.notes.update_one(
            {"_id": ObjectId(note_id)},
            {"$set": {"status": "PROCESSING", "updated_at": datetime.now(timezone.utc)}}
        )
        
        from routes.ws import manager
        await manager.broadcast({
            "type": "note_status_updated",
            "note_id": note_id,
            "status": "PROCESSING",
            "timestamp": datetime.now(timezone.utc).isoformat()
        })
        
        await JobService.mark_as_queued(job_id)
        logger.info("Pipeline successful: Job queued and dispatched", job_id=job_id)
    except Exception as e:
        logger.warning("Step 3 Lag: Failed to transition note or broadcast", job_id=job_id, error=str(e))

    await log_audit_event("EXTRACTION_TRIGGERED", user_email, {"note_id": note_id, "job_id": job_id})

    response = success_response(
        data={"job_id": job_id},
        message="Extraction job successfully persisted and dispatched",
        system_mode="deterministic"
    )
    response["job_id"] = job_id # Compatibility
    return response




async def review_entity(extraction_id: str, entity_index: int, action: str, user: dict, payload: dict = None) -> dict:
    """
    Update review status and clinical data for a specific entity.
    """
    from core.roles import has_permission
    if not has_permission(user.get("role", ""), "entity.review"):
        return {"success": False, "error": "Insufficient permissions for entity review"}

    db = await get_async_db()
    oid = _safe_object_id(extraction_id)
    
    # 1. Update the clinical data if it's an edit
    update_query = {
        "$push": {
            "entity_reviews": {
                "index": entity_index,
                "action": action,
                "user": user.get("email"),
                "timestamp": datetime.now(timezone.utc),
                "payload": payload
            }
        }
    }
    
    if action == "edit" and payload:
        # Construct the positional update for the entities array
        # Note: Index is 0-based
        set_fields = {}
        if "icd_code" in payload:
            set_fields[f"entities.{entity_index}.icd_code"] = payload["icd_code"]
            set_fields[f"entities.{entity_index}.icd11_code"] = payload["icd_code"]
        if "text" in payload:
            set_fields[f"entities.{entity_index}.text"] = payload["text"]
        
        if set_fields:
            update_query["$set"] = set_fields

    result = await db.extractions.update_one({"_id": oid}, update_query)
    
    if result.modified_count == 0:
        return {"success": False, "error": "Extraction not found or not updated"}
        
    # Log specific event for ICD code modifications
    log_data = {
        "extraction_id": extraction_id,
        "entity_index": entity_index,
        "action": action,
        "payload": payload
    }
    
    event_type = "ICD_CODE_MODIFIED" if action in ["edit", "reject"] else "ENTITY_REVIEWED"
    await log_audit_event(event_type, user.get("email"), log_data)
    
    return {"success": True, "message": f"Entity {entity_index} {action}ed"}


async def transition_workflow(extraction_id: str, next_status: str, user: dict) -> dict:
    """
    Transition extraction through the workflow with strict role ownership.
    
    Workflow Ownership:
    SUBMITTED -> CLINICIAN (Owned state, ready for CSER)
    IN_REVIEW -> CSER (Owned state, ready for AUDITOR)
    AUDITED -> AUDITOR (Owned state, ready for ADMIN)
    APPROVED -> ADMIN (Final state)
    """
    from models.extraction import WorkflowStatus
    from core.roles import WORKFLOW_OWNERS
    
    db = await get_async_db()
    oid = _safe_object_id(extraction_id)
    
    extraction = await db.extractions.find_one({"_id": oid})
    if not extraction:
        return {"success": False, "error": "Extraction not found"}
    
    current_status = extraction.get("audit_status", WorkflowStatus.SUBMITTED)
    
    # 1. Validate Transition
    expected_next = WorkflowStatus.get_next(current_status)
    if not expected_next or next_status != expected_next:
        return {
            "success": False, 
            "error": f"Invalid transition: {current_status} -> {next_status}. Expected: {expected_next}"
        }
    
    # 2. Validate Ownership/Permission
    # To transition FROM a state, you must have the role that OWNS that state 
    # OR be an ADMIN.
    required_role = WORKFLOW_OWNERS.get(current_status)
    user_role = user.get("role", "").upper()
    
    if user_role != "ADMIN" and user_role != required_role:
        return {
            "success": False, 
            "error": f"Ownership violation: Only {required_role} can transition from {current_status}"
        }
    
    # 3. Perform Transition
    now = datetime.now(timezone.utc)
    audit_entry = {
        "from": current_status,
        "to": next_status,
        "user": user.get("email"),
        "timestamp": now
    }
    
    result = await db.extractions.update_one(
        {"_id": oid},
        {
            "$set": {"audit_status": next_status, "updated_at": now},
            "$push": {"audit_history": audit_entry}
        }
    )
    
    if result.modified_count == 0:
        return {"success": False, "error": "Failed to update extraction status"}
        
    await log_audit_event("WORKFLOW_TRANSITION", user.get("email"), {
        "extraction_id": extraction_id,
        "from": current_status,
        "to": next_status
    })
    
    return {"success": True, "new_status": next_status}

