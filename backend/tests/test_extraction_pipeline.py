import pytest
from bson import ObjectId

@pytest.mark.asyncio
async def test_extraction_pipeline_integration(test_mongodb, async_client, mock_auth):
    """Integration test for the complete extraction pipeline"""
    # User is already seeded in conftest.py with this ID
    user_email = "clinician@example.com"
    
    note = {
        "_id": ObjectId("507f1f77bcf86cd799439013"),
        "title": "Pipeline Test Note",
        "content": "Patient presents with severe hypertension and type 2 diabetes mellitus.",
        "created_by": user_email,
        "created_at": "2024-01-01T00:00:00Z",
        "extraction_status": "pending"
    }
    await test_mongodb.notes.update_one({"_id": note["_id"]}, {"$set": note}, upsert=True)
    response = await async_client.post("/api/v1/extraction", 
        params={"user_email": user_email},
        json={"note_id": str(note["_id"])}
    )

    assert response.status_code == 200
    job_data = response.json()
    assert job_data["success"] is True
    job_id = job_data["data"]["job_id"]

    # Wait for in-process job completion
    import asyncio
    for _ in range(50):
        job = await test_mongodb.jobs.find_one({"job_id": job_id})
        if job and job["status"] == "completed":
            break
        await asyncio.sleep(0.1)

    # Verify job completion
    job = await test_mongodb.jobs.find_one({"job_id": job_id})
    assert job is not None
    assert job["status"] == "completed"

    # Verify extraction document
    extraction = await test_mongodb.extractions.find_one({"note_id": str(note["_id"])})
    assert extraction is not None
    assert len(extraction["entities"]) > 0
    assert extraction["average_confidence"] > 0

@pytest.mark.asyncio
async def test_extraction_with_caching(test_mongodb, mock_auth):
    """Test LLM response caching"""
    from services.extraction_service import process_extraction
    import hashlib
    
    note_text = "Patient has hypertension."
    note_hash = hashlib.sha256(note_text.encode()).hexdigest()
    note_id = str(ObjectId())
    
    # First call - should create extraction
    result1 = await process_extraction(note_id, note_text)
    assert result1["success"] is True
    
    # Verify cache entry created
    cache_entry = await test_mongodb.llm_cache.find_one({"note_hash": note_hash})
    assert cache_entry is not None
    
    # Second call with same text - should use cache
    result2 = await process_extraction(str(ObjectId()), note_text)
    assert result2["success"] is True
    
    # Results should be identical
    assert result1["data"]["entities"] == result2["data"]["entities"]

@pytest.mark.asyncio
async def test_rate_limiting(test_mongodb, async_client, mock_auth):
    """Test rate limiting for extraction endpoint"""
    user_email = "clinician@example.com"
    note_id_val = ObjectId("507f1f77bcf86cd799439014")
    
    # Pre-insert the note because note_id is now strictly checked
    await test_mongodb.notes.insert_one({
        "_id": note_id_val,
        "content": "Patient has hypertension.",
        "user_id": str(mock_auth["_id"])
    })

    # Make 10 requests (within limit)
    for i in range(10):
        response = await async_client.post("/api/v1/extraction", 
            params={"user_email": user_email},
            json={"note_id": str(note_id_val), "note_text": "Patient has hypertension."}
        )
        assert response.status_code == 200

@pytest.mark.asyncio
async def test_input_validation(test_mongodb, mock_auth):
    """Test input validation for note text"""
    from services.extraction_service import process_extraction
    from fastapi import HTTPException
    
    # Test valid input
    note_id_val = str(ObjectId())
    await test_mongodb.notes.insert_one({
        "_id": ObjectId(note_id_val),
        "content": "Valid note text.",
        "user_id": str(mock_auth["_id"])
    })
    result = await process_extraction(note_id_val, "Valid note text.")
    assert result["success"] is True
    
    # Test too long input
    long_text = "A" * 10001
    with pytest.raises(HTTPException) as excinfo:
        await process_extraction(str(ObjectId()), long_text)
    assert excinfo.value.status_code == 400

@pytest.mark.asyncio
async def test_job_timeout_recovery(test_mongodb):
    """Test job timeout and recovery logic"""
    from services.job_service import check_stuck_jobs
    from datetime import datetime, timezone, timedelta
    
    stuck_time = datetime.now(timezone.utc) - timedelta(minutes=45)
    job = {
        "_id": ObjectId(),
        "job_id": "stuck_job_123",
        "status": "processing",
        "created_at": stuck_time,
        "updated_at": stuck_time
    }
    await test_mongodb.jobs.insert_one(job)
    await check_stuck_jobs()
    
    updated_job = await test_mongodb.jobs.find_one({"job_id": "stuck_job_123"})
    assert updated_job["status"] == "failed"
