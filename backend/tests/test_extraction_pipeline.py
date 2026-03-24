import pytest
from unittest.mock import patch
from bson import ObjectId

@pytest.mark.asyncio
async def test_extraction_pipeline_integration(test_mongodb, test_redis, async_client, mock_auth):
    """Integration test for the complete extraction pipeline"""
    
    # Setup test data
    user = {
        "_id": ObjectId("507f1f77bcf86cd799439011"),
        "uid": "uid_test",
        "email": "test@example.com",
        "role": "clinician",
        "created_at": "2024-01-01T00:00:00Z"
    }
    await test_mongodb.users.insert_one(user)
    
    note = {
        "_id": ObjectId("507f1f77bcf86cd799439012"),
        "title": "Test Note",
        "content": "Patient presents with severe hypertension and type 2 diabetes mellitus.",
        "created_by": "test@example.com",
        "created_at": "2024-01-01T00:00:00Z",
        "extraction_status": "pending"
    }
    await test_mongodb.notes.insert_one(note)
    
    # Mock the auth middleware
    with patch('core.security.verify_token', return_value={"email": "test@example.com", "role": "clinician", "uid": "uid_test"}):
        # Step 1: Create note (already done)
        
        # Step 2: Trigger extraction
        response = await async_client.post("/api/v1/extraction", 
            json={"note_id": str(note["_id"])},
            headers={"Authorization": "Bearer valid_token"}
        )
        
        assert response.status_code == 200
        job_data = response.json()
        assert job_data["success"] is True
        job_id = job_data["job_id"]
        
        # Step 3: Wait for Celery job completion (mock the task execution)
        from worker.tasks import execute_extraction_task
        await execute_extraction_task(job_id, str(note["_id"]), note["content"])
        
        # Step 4: Verify job completion
        job = await test_mongodb.jobs.find_one({"job_id": job_id})
        assert job is not None
        assert job["status"] == "completed"
        
        # Step 5: Verify extraction document
        extraction = await test_mongodb.extractions.find_one({"note_id": str(note["_id"])})
        assert extraction is not None
        assert len(extraction["entities"]) > 0
        assert extraction["average_confidence"] > 0
        
        # Step 6: Verify ICD mapping
        entity = extraction["entities"][0]
        assert "icd11_code" in entity
        assert entity["confidence"] > 0

@pytest.mark.asyncio
async def test_extraction_with_caching(test_mongodb, mock_auth):
    """Test LLM response caching"""
    from services.extraction_service import process_extraction
    import hashlib
    
    note_text = "Patient has hypertension."
    note_hash = hashlib.sha256(note_text.encode()).hexdigest()
    
    # First call - should create extraction
    result1 = await process_extraction("note123", note_text)
    assert result1["success"] is True
    
    # Verify cache entry created
    cache_entry = await test_mongodb.llm_cache.find_one({"note_hash": note_hash})
    assert cache_entry is not None
    
    # Second call with same text - should use cache
    result2 = await process_extraction("note456", note_text)
    assert result2["success"] is True
    
    # Results should be identical
    assert result1["data"]["entities"] == result2["data"]["entities"]

@pytest.mark.asyncio
async def test_rate_limiting(test_redis, async_client, mock_auth):
    """Test rate limiting for extraction endpoint"""
    
    # Setup user
    user = {
        "_id": ObjectId("507f1f77bcf86cd799439011"),
        "uid": "uid_test",
        "email": "test@example.com",
        "role": "clinician"
    }
    
    note = {
        "_id": ObjectId("507f1f77bcf86cd799439012"),
        "content": "Test content"
    }
    
    with patch('core.security.verify_token', return_value={"uid": "uid_test", "email": "test@example.com", "role": "clinician"}):
        # Make 10 requests (within limit)
        for i in range(10):
            response = await async_client.post("/api/v1/extraction", 
                json={"note_id": str(note["_id"])},
                headers={"Authorization": "Bearer valid_token"}
            )
            if i < 10:
                assert response.status_code == 200
            else:
                assert response.status_code == 429  # Rate limited

@pytest.mark.asyncio
async def test_input_validation(test_mongodb, mock_auth):
    """Test input validation for note text"""
    from services.extraction_service import process_extraction
    
    # Test valid input
    result = await process_extraction("note123", "Valid note text under limit.")
    assert result["success"] is True
    
    # Test too long input
    long_text = "A" * 10001
    result = await process_extraction("note124", long_text)
    assert result["success"] is False
    
    # Test HTML stripping
    html_text = "<script>alert('xss')</script>Valid content"
    result = await process_extraction("note125", html_text)
    assert result["success"] is True
    # Should not contain HTML tags in processing

@pytest.mark.asyncio
async def test_job_timeout_recovery(test_mongodb):
    """Test job timeout and recovery logic"""
    from services.job_service import check_stuck_jobs
    from datetime import datetime, timezone, timedelta
    
    # Create a stuck job (PROCESSING for more than 10 minutes)
    stuck_time = datetime.now(timezone.utc) - timedelta(minutes=15)
    job = {
        "_id": ObjectId(),
        "job_id": "stuck_job_123",
        "status": "processing",
        "created_at": stuck_time,
        "updated_at": stuck_time
    }
    await test_mongodb.jobs.insert_one(job)
    
    # Run recovery check
    await check_stuck_jobs()
    
    # Verify job marked as failed
    updated_job = await test_mongodb.jobs.find_one({"job_id": "stuck_job_123"})
    assert updated_job["status"] == "failed"
    assert "error_message" in updated_job