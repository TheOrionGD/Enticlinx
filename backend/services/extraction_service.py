"""
Extraction Service for EntityEase – HAN BASED CLINICAL ENTITY EXTRACTION FRAMEWORK.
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
from pymongo import ReadPreference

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


async def synthesize_remedies(note_text: str, entities: list) -> dict:
    """
    Synthesize potential remedies based on extracted entities and clinical note.
    """
    from services.groq_service import get_groq_client

    client = await get_groq_client()
    if not client:
        return {"remedies": [], "confidence": 0.0}
    
    entities_text = ", ".join([f"{e['text']} ({e['type']})" for e in entities])
    prompt = f"""
    Based on the clinical note: "{note_text[:500]}..."
    And extracted entities: {entities_text}
    
    Synthesize potential treatment remedies or recommendations.
    Provide a list of remedies with confidence scores.
    Format as JSON: {{"remedies": ["remedy1", "remedy2"], "confidence": 0.8}}
    """
    
    try:
        response = await client.chat.completions.create(
            model="llama3-70b-8192",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.3,
            max_tokens=200
        )
        content = (response.choices[0].message.content or "").strip()
        import json
        result = json.loads(content)
        return result
    except Exception as e:
        logger.exception("Remedy synthesis failed - critical AI failure")
        raise


async def query_biohert_protocols(note_text: str, entities: list) -> dict:
    """
    Query BioHert protocols relevant to the clinical note.
    """
    from services.groq_service import get_groq_client

    client = await get_groq_client()
    if not client:
        return {"protocols": [], "confidence": 0.0}
    
    entities_text = ", ".join([f"{e['text']} ({e['type']})" for e in entities])
    prompt = f"""
    Based on the clinical note: "{note_text[:500]}..."
    And extracted entities: {entities_text}
    
    Query relevant clinical protocols from BioHert knowledge base.
    Provide a list of applicable protocols with confidence scores.
    Format as JSON: {{"protocols": ["protocol1", "protocol2"], "confidence": 0.8}}
    """
    
    try:
        response = await client.chat.completions.create(
            model="llama3-70b-8192",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.3,
            max_tokens=200
        )
        content = (response.choices[0].message.content or "").strip()
        import json
        result = json.loads(content)
        return result
    except Exception as e:
        logger.exception("Protocol query failed - critical AI failure")
        raise


async def risk_stratification(entities: list) -> dict:
    """
    Perform risk stratification based on extracted entities.
    """
    # Simple heuristic: count PROBLEM entities and assign risk
    problem_count = sum(1 for e in entities if e.get('type') == 'PROBLEM')
    if problem_count >= 3:
        risk_level = "HIGH"
        score = 0.9
    elif problem_count >= 1:
        risk_level = "MEDIUM"
        score = 0.6
    else:
        risk_level = "LOW"
        score = 0.2
    
    return {"risk_level": risk_level, "score": score, "confidence": 0.8}


async def evaluate_clinical_markers(note_text: str) -> dict:
    """
    Evaluate clinical markers from the note text.
    """
    from services.groq_service import get_groq_client

    client = await get_groq_client()
    if not client:
        return {"markers": [], "confidence": 0.0}
    
    prompt = f"""
    Extract and evaluate clinical markers from the note: "{note_text[:500]}..."
    
    Look for lab values, vital signs, biomarkers.
    Provide analysis with normal/abnormal status.
    Format as JSON: {{"markers": [{{"name": "marker", "value": "val", "status": "normal"}}], "confidence": 0.8}}
    """
    
    try:
        response = await client.chat.completions.create(
            model="llama3-70b-8192",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.3,
            max_tokens=200
        )
        content = (response.choices[0].message.content or "").strip()
        import json
        result = json.loads(content)
        return result
    except Exception as e:
        logger.exception("Marker evaluation failed - critical AI failure")
        raise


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

    # --- Central Validation Layer ---
    from models.pipeline_input import PipelineInput
    from pydantic import ValidationError
    
    try:
        validated_input = PipelineInput(
            note_id=note_id,
            note_text=note_text,
            job_id=job_id,
            model_version=model_version,
            user_id=user_id
        )
        # Use validated content for the rest of the pipeline
        note_text = validated_input.note_text
    except ValidationError as e:
        logger.error("Pipeline input validation failed", errors=e.errors())
        raise HTTPException(
            status_code=400,
            detail=f"Invalid pipeline input: {str(e)}"
        )

    # ── Idempotency Check (Content-Aware) ──────────────────────────────
    content_hash = compute_content_hash(note_text, model_version)
    
    # Check if this exact extraction already exists in truth store
    existing = await db.extractions.find_one({"content_hash": content_hash})
    if existing:
        extraction_id = str(existing["_id"])
        safe_hash = content_hash
        logger.info("Deterministic match found in Extractions", hash=safe_hash[:8])  # type: ignore
        
        if job_id:
            from services.job_service import atomic_transition
            await atomic_transition(
                job_id=job_id,
                from_status=JobStatus.PROCESSING,
                to_status=JobStatus.COMPLETED,
                extra_fields={"extraction_id": extraction_id}
            )
        
        # --- ENSURE NOTE STATUS TRANSITION (Even on Cache Hit) ---
        if note_id:
            avg_confidence = existing.get("average_confidence", 0.0)
            clinical_intel = existing.get("clinical_intelligence")
            review_priority = "NORMAL"
            if avg_confidence > 0.9:
                review_priority = "LOW_PRIORITY_REVIEW"
            elif avg_confidence < 0.6:
                review_priority = "HIGH_PRIORITY_REVIEW"

            from core.roles import can_transition, SYSTEM_ACTOR_AI
            can_move = can_transition(SYSTEM_ACTOR_AI, "CREATED", "AI_PROCESSED", is_system=True) or \
                       can_transition(SYSTEM_ACTOR_AI, "PROCESSING", "AI_PROCESSED", is_system=True)
            
            if can_move:
                await db.notes.update_one(
                    {"_id": ObjectId(note_id)},
                    {
                        "$set": {
                            "status": "AI_PROCESSED", 
                            "review_priority": review_priority,
                            "clinical_intelligence": clinical_intel,
                            "updated_at": datetime.now(timezone.utc)
                        }
                    }
                )
                
                try:
                    from routes.ws import manager
                    await manager.broadcast({
                        "type": "note_status_updated",
                        "note_id": note_id,
                        "status": "AI_PROCESSED",
                        "timestamp": datetime.now(timezone.utc).isoformat()
                    })
                except Exception as e:
                    logger.exception("Broadcast failed during note status update")
                    raise

                await log_audit_event("NOTE_AUTO_PROCESSED_CACHED", SYSTEM_ACTOR_AI, {
                    "note_id": note_id, 
                    "new_status": "AI_PROCESSED",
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
        safe_hash = content_hash
        logger.info("Deterministic match found in Cache", hash=safe_hash[:8])
        entities_data = cached.get("entities", [])
        avg_confidence = cached.get("average_confidence", 0.0)
        biohert_cached = cached.get("biohert_data")
        
        result_data = {
            "entities": entities_data, 
            "average_confidence": avg_confidence,
            "model_version": model_version,
            "cached": True
        }
        
        if biohert_cached:
            result_data["biohert_data"] = biohert_cached
        
        if job_id:
            from services.job_service import atomic_transition
            await atomic_transition(
                job_id=job_id,
                from_status=JobStatus.PROCESSING,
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
        
        from services.groq_service import analyze_note_for_auditor, extract_clinical_intelligence
        
        # Run extraction, auditor analysis, and clinical intelligence in parallel
        pipeline = _ai_pipeline_module.pipeline or await _ai_pipeline_module.get_pipeline_async()
        
        extraction_task = pipeline.process_note(note_text)
        analysis_task = analyze_note_for_auditor(note_text)
        intelligence_task = extract_clinical_intelligence(note_text)
        
        pipeline_result, ai_analysis, clinical_intel_result = await asyncio.gather(
            extraction_task, analysis_task, intelligence_task
        )
        
        logger.info("Pipeline, Analysis, and Clinical Intelligence received", note_id=note_id)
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

        # --- Run BioHert AI Engine Analyses ---
        logger.info("Running BioHert AI Engine analyses", note_id=note_id)
        remedies_task = synthesize_remedies(note_text, entities_data)
        protocols_task = query_biohert_protocols(note_text, entities_data)
        risk_task = risk_stratification(entities_data)
        markers_task = evaluate_clinical_markers(note_text)
        
        remedies_result, protocols_result, risk_result, markers_result = await asyncio.gather(
            remedies_task, protocols_task, risk_task, markers_task
        )
        
        logger.info("BioHert analyses completed", note_id=note_id)

        avg_confidence = (
            pipeline_result.get("confidence")
            or (sum(e["confidence"] for e in entities_data) / len(entities_data) if entities_data else 0.0)
        )
        requires_review = avg_confidence < CONFIDENCE_THRESHOLD

        # --- Store extraction result ---
        clinical_intelligence_data = clinical_intel_result.get("data") if clinical_intel_result.get("success") else None

        # Merge BioHert AI Engine results into clinical intelligence
        biohert_data = {
            "remedies": remedies_result,
            "protocols": protocols_result,
            "risk_stratification": risk_result,
            "clinical_markers": markers_result,
            # Flatten for frontend consumption
            "risk_level": risk_result.get("risk_level", "UNKNOWN"),
            "icd11_mapping": {
                "primary_code": risk_result.get("primary_code", "UNKNOWN"),
                "confidence": avg_confidence,
                "all_mappings": [e["icd_code"] for e in entities_data if e.get("icd_code") and e.get("icd_code") not in ["UNKNOWN", "MAPPING_FAILED"]]
            }
        }
        
        if clinical_intelligence_data:
            clinical_intelligence_data.update(biohert_data)
        else:
            clinical_intelligence_data = biohert_data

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
            ai_analysis=ai_analysis,
            clinical_intelligence=clinical_intelligence_data
        )

        extraction_data = extraction.model_dump(by_alias=True)
        extraction_data["content_hash"] = content_hash  # Link to truth
        
        # Attach structured clinical intelligence output if extraction succeeded
        if clinical_intel_result.get("success") and not clinical_intel_result.get("fallback"):
            extraction_data["clinical_intelligence"] = clinical_intel_result.get("data")
        else:
            extraction_data["clinical_intelligence"] = clinical_intelligence_data
        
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

            # Transition to AI_PROCESSED
            from core.roles import can_transition, SYSTEM_ACTOR_AI
            if can_transition(SYSTEM_ACTOR_AI, "CREATED", "AI_PROCESSED", is_system=True) or \
               can_transition(SYSTEM_ACTOR_AI, "PROCESSING", "AI_PROCESSED", is_system=True):
                await db.notes.update_one(
                    {"_id": ObjectId(note_id)},
                    {
                        "$set": {
                            "status": "AI_PROCESSED", 
                            "review_priority": review_priority,
                            "clinical_intelligence": clinical_intel_result.get("data") if clinical_intel_result.get("success") else None,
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
                        "status": "AI_PROCESSED",
                        "timestamp": datetime.now(timezone.utc).isoformat()
                    })
                except Exception as e:
                    logger.exception("Broadcast failed during note status update")
                    raise

                await log_audit_event("NOTE_AUTO_PROCESSED", SYSTEM_ACTOR_AI, {
                    "note_id": note_id, 
                    "new_status": "AI_PROCESSED",
                    "priority": review_priority,
                    "confidence": avg_confidence,
                    "previous_state": "CREATED"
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
                        
                    # Transition to AI_PROCESSED
                    from core.roles import can_transition, SYSTEM_ACTOR_AI
                    can_move = can_transition(SYSTEM_ACTOR_AI, "PROCESSING", "AI_PROCESSED", is_system=True)
                    logger.info("Checking AI transition to AI_PROCESSED", can_move=can_move, note_id=note_id)
                    
                    if can_move:
                        await db.notes.update_one(
                            {"_id": ObjectId(note_id)},
                            {
                                "$set": {
                                    "status": "AI_PROCESSED", 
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
                                "status": "AI_PROCESSED",
                                "timestamp": datetime.now(timezone.utc).isoformat()
                            })
                        except Exception as e:
                            logger.exception("Broadcast failed during note status update")
                            raise

                        await log_audit_event("NOTE_AUTO_PROCESSED", SYSTEM_ACTOR_AI, {
                            "note_id": note_id, 
                            "new_status": "AI_PROCESSED",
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
                "ai_analysis": ai_analysis,
                "biohert_data": biohert_data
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
    
    from services.job_service import JobService

    # First find the job by either job_id or ObjectId string
    job = await db.jobs.find_one(JobService._build_job_lookup_query(job_id))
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
    Trigger extraction as an async job with strict ordering guarantee.
    
    Ordering Guarantee: DB INSERT → TASK ENQUEUE → MARK QUEUED
    
    Step 1: PERSIST Job to MongoDB (PENDING state) - Atomic write
    Step 2: DISPATCH to Celery queue - Task is enqueued
    Step 3: MARK QUEUED and update Note status - Async notification
    
    If Step 1 fails: Return error (no job persisted)
    If Step 2 fails: Mark job as FAILED (already persisted)
    If Step 3 fails: Still succeeds (async broadcast is non-critical)
    
    Returns:
        {"success": true, "job_id": "..."} on success
        {"success": false, "error": "..."} on failure
    """
    from services.job_service import JobService
    
    # Step 1: PERSIST Job to MongoDB (PENDING)
    # Truth store write BEFORE any async activity.
    try:
        job = await JobService.create_job(note_id=note_id, user_id=user_email)
        job_id = job.job_id
        
        logger.info(f"[CREATE] job_id={job_id} Step 1 complete: Job persisted and queued", 
                   job_id=job_id, note_id=note_id, status="QUEUED")
        
    except Exception as e:
        error_msg = str(e)[:100]
        logger.error(
            "Step 1 FAILED: DB Persistence Error - job creation failed",
            error=error_msg,
            note_id=note_id,
            error_category="DB_PERSISTENCE"
        )
        return {
            "success": False,
            "error": f"Internal state error: failed to persist job - {str(e)}"
        }

    # Step 1.5: OPTIONAL VERIFICATION (Non-blocking)
    try:
        from pymongo import ReadPreference
        db = await get_async_db()
        primary_coll = db.jobs.with_options(read_preference=ReadPreference.PRIMARY) # type: ignore
        
        existing = None
        if ObjectId.is_valid(job_id):
            existing = await primary_coll.find_one({"_id": ObjectId(job_id)})
        if not existing:
            existing = await primary_coll.find_one({"job_id": job_id})

        if not existing:
            # Wait briefly for primary visibility before dispatching
            for attempt in range(6):
                await asyncio.sleep(0.5)
                if ObjectId.is_valid(job_id):
                    existing = await primary_coll.find_one({"_id": ObjectId(job_id)})
                if not existing:
                    existing = await primary_coll.find_one({"job_id": job_id})
                if existing:
                    logger.info(
                        "DISPATCH_GUARD_RECOVERY: Job became visible on primary",
                        job_id=job_id,
                        attempt=attempt + 1
                    )
                    break

        if not existing:
            logger.warning("DISPATCH_GUARD_MISS: Job not immediately visible on primary, proceeding anyway", job_id=job_id)
        else:
            logger.info(f"[DISPATCH_GUARD] job_id={job_id} confirmed and visible on primary", job_id=job_id)
    except Exception as e:
        logger.warning("Verification step skipped or failed", job_id=job_id, error=str(e))

    # Step 2: DISPATCH to Celery queue
    try:
        from worker.tasks import extract_entities_task  # type: ignore
        logger.info(f"[DISPATCH] Enqueueing extraction task for job_id={job_id}", job_id=job_id)
        
        try:
            extract_entities_task.delay(job_id)
        except TypeError:
            logger.warning("Task delay signature not supported, falling back to apply_async", job_id=job_id)
            extract_entities_task.apply_async(args=[job_id], countdown=3)
        
        logger.info(f"[DISPATCH_SUCCESS] job_id={job_id} task queued for worker", job_id=job_id)
    except Exception as e:
        error_msg = str(e)[:100]
        logger.error("Step 2 FAILED: Celery Dispatch Error", error=error_msg, job_id=job_id)
        
        # Attempt recovery: mark job as FAILED
        try:
            from services.job_service import JobStatus
            db = await get_async_db()
            await db.jobs.update_one(
                {"_id": ObjectId(job_id)}, 
                {"$set": {
                    "status": JobStatus.FAILED, 
                    "error_message": f"Dispatch failure: {error_msg}",
                    "updated_at": datetime.now(timezone.utc)
                }}
            )
        except Exception as e:
            logger.exception("Step 2 recovery failed - critical state mismatch")
            raise
        
        return {"success": False, "error": f"Task dispatch failed: {error_msg}"}

    # Step 3: Transition Note status and notify (Non-blocking success)
    try:
        db = await get_async_db()
        await db.notes.update_one(
            {"_id": ObjectId(note_id)},
            {"$set": {
                "status": "PROCESSING",
                "updated_at": datetime.now(timezone.utc)
            }}
        )
        
        # Broadcast WebSocket update (non-blocking)
        try:
            from routes.ws import manager
            await manager.broadcast({
                "type": "note_status_updated",
                "note_id": note_id,
                "status": "PROCESSING",
                "job_id": job_id,
                "timestamp": datetime.now(timezone.utc).isoformat()
            })
        except Exception as e:
            logger.exception("Step 3 broadcast failed")
            raise
        
        await log_audit_event("EXTRACTION_TRIGGERED", user_email, {"note_id": note_id, "job_id": job_id})
        
    except Exception as e:
        logger.warning("Step 3 (Post-dispatch) had minor issues", error=str(e))

    return {
        "success": True,
        "job_id": job_id,
        "message": "Extraction queued successfully"
    }


async def review_entity(extraction_id: str, entity_index: int, action: str, user: dict, payload: Optional[dict] = None) -> dict:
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
    await log_audit_event(event_type, user.get("email", "unknown"), log_data)
    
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
    from models.workflow import WorkflowStatus
    from core.roles import WORKFLOW_OWNERS
    
    db = await get_async_db()
    oid = _safe_object_id(extraction_id)
    
    extraction = await db.extractions.find_one({"_id": oid})
    if not extraction:
        return {"success": False, "error": "Extraction not found"}
    
    current_status = extraction.get("audit_status", WorkflowStatus.CREATED)
    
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
        
    await log_audit_event("WORKFLOW_TRANSITION", user.get("email", "unknown"), {
        "extraction_id": extraction_id,
        "from": current_status,
        "to": next_status
    })
    
    return {"success": True, "new_status": next_status}

