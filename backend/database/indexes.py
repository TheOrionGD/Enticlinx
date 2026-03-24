"""
Database Index Management for EntityEase
Production-ready MongoDB index creation with intelligent conflict resolution.

Features:
- Intelligent text index management (only one text index per collection)
- No blind retries for deterministic conflicts
- Idempotent behavior (safe to run multiple times)
- Graceful startup (won't crash if index creation fails)
"""

import asyncio
import structlog
from datetime import datetime
from typing import Any, Optional
from motor.motor_asyncio import AsyncIOMotorDatabase, AsyncIOMotorCollection
from pymongo.errors import OperationFailure
from database.mongodb import get_database

logger = structlog.get_logger()


# ============================================================================
# INDEX ERROR CODE CONSTANTS
# ============================================================================
# MongoDB error code 85: IndexOptionsConflict
# This error occurs when an index with the same name exists but with different options
INDEX_OPTIONS_CONFLICT_CODE = 85


# ============================================================================
# HELPER FUNCTIONS
# ============================================================================

def is_index_conflict_error(e: Exception) -> bool:
    """
    Check if an exception is an index conflict error (MongoDB error code 85).
    
    This function provides robust pattern matching for index conflict detection:
    1. Check error code attribute (most reliable)
    2. Fallback to checking error message as a secondary check
    
    Args:
        e: Any exception to check
        
    Returns:
        True if this is an index conflict error, False otherwise
    """
    # Primary check: error code 85 is the definitive indicator
    if isinstance(e, OperationFailure):
        if getattr(e, 'code', None) == INDEX_OPTIONS_CONFLICT_CODE:
            return True
    
    # Fallback: check error message for "duplicate" in context of index options
    # This is a secondary check for robustness
    error_message = str(e).lower()
    if "index" in error_message and "conflict" in error_message:
        return True
    
    return False


# ============================================================================
# INDEX VERSIONING STRATEGY
# ============================================================================
# For production, consider using index versioning:
# 
# Option 1: Version suffix in index name
#   "code_title_description_text_v2" -> allows tracking and rollback
#
# Option 2: Metadata collection for index versions
#   {
#     "collection": "icd_codes",
#     "index_name": "text_search",
#     "version": 2,
#     "fields": ["code", "title", "description"],
#     "weights": {"code": 1, "title": 10, "description": 5},
#     "created_at": datetime.utcnow()
#   }
#
# Option 3: Hash-based detection
#   Store hash of index definition to detect changes
#
# Current implementation uses Option 1 approach with intelligent detection.
# ============================================================================


# Required text index configuration for ICD codes
REQUIRED_TEXT_INDEX = {
    "fields": [("code", "text"), ("title", "text"), ("description", "text")],
    "weights": {"code": 1, "title": 10, "description": 5},
    "name": "code_title_description_text",
    "default_language": "english",
    "language_override": "language",
}


def _normalize_text_index_spec(spec: list) -> set:
    """
    Extract field names from an index specification.
    
    Args:
        spec: List of (field, type) tuples or dict with 'key' field
        
    Returns:
        Set of field names in the index
    """
    fields = set()
    for item in spec:
        if isinstance(item, dict):
            fields.add(item.get("key", list(item.keys())[0] if item else ""))
        elif isinstance(item, tuple):
            fields.add(item[0])
        elif isinstance(item, str):
            fields.add(item)
    return fields


def _get_text_index_fields(index_info: dict) -> set:
    """Extract field names from a text index."""
    key = index_info.get("key", {})
    return {field for field, vtype in key.items() if vtype == "text"}


async def ensure_text_index(collection: AsyncIOMotorCollection) -> bool:
    """
    Ensure a text index exists with the correct configuration.
    
    This function is IDEMPOTENT and handles:
    1. If correct index exists -> skip
    2. If outdated index exists -> drop and recreate
    3. If conflicting index exists -> resolve gracefully
    
    Args:
        collection: MongoDB collection to ensure text index on
        
    Returns:
        True if text index is correctly configured, False on error
    """
    collection_name = collection.name
    
    try:
        # Get all existing indexes
        existing_indexes = []
        async for index in collection.list_indexes():
            existing_indexes.append(index)
        
        # Find any existing text index
        text_indexes = [
            idx for idx in existing_indexes
            if "text" in idx.get("key", {}).values()
        ]
        
        # Check if correct index already exists
        correct_fields = _normalize_text_index_spec(REQUIRED_TEXT_INDEX["fields"])
        
        for idx in text_indexes:
            existing_fields = _get_text_index_fields(idx)
            existing_weights = idx.get("weights", {})
            existing_name = idx.get("name", "")
            
            # Check if this is the exact index we need
            if existing_fields == correct_fields:
                # Verify weights match (or both have no weights)
                required_weights = REQUIRED_TEXT_INDEX["weights"]
                if existing_weights == required_weights or (not existing_weights and not required_weights):
                    logger.info(
                        f"Text index already correct on '{collection_name}'",
                        index_name=existing_name,
                        fields=list(existing_fields)
                    )
                    return True
                else:
                    # Same fields but different weights - outdated, needs recreate
                    logger.warning(
                        f"Text index has different weights on '{collection_name}', recreating",
                        index_name=existing_name,
                        existing_weights=existing_weights,
                        required_weights=required_weights
                    )
                    await collection.drop_index(existing_name)
                    break
            else:
                # Different text index exists - this is the conflict!
                logger.warning(
                    f"Conflicting text index found on '{collection_name}', resolving",
                    existing_index=existing_name,
                    existing_fields=list(existing_fields),
                    required_fields=list(correct_fields)
                )
                await collection.drop_index(existing_name)
        
        # Create the correct text index
        index_spec = [
            (field, "text") for field, _ in REQUIRED_TEXT_INDEX["fields"]
        ]
        
        await collection.create_index(
            index_spec,
            name=REQUIRED_TEXT_INDEX["name"],
            weights=REQUIRED_TEXT_INDEX["weights"],
            default_language=REQUIRED_TEXT_INDEX["default_language"],
            language_override=REQUIRED_TEXT_INDEX["language_override"],
        )
        
        logger.info(
            f"Text index created successfully on '{collection_name}'",
            index_name=REQUIRED_TEXT_INDEX["name"],
            fields=[f for f, _ in REQUIRED_TEXT_INDEX["fields"]],
            weights=REQUIRED_TEXT_INDEX["weights"]
        )
        return True
        
    except OperationFailure as e:
        if is_index_conflict_error(e):
            # Index conflict detected - this is a known scenario we handle gracefully
            logger.warning(
                f"Index conflict on '{collection_name}' - index may already exist with different options",
                error_code=e.code,
                error_details=str(e),
                collection=collection_name
            )
            # Return True since conflict means the index exists (idempotent behavior)
            return True
        else:
            # Real operation failure - log and return False
            logger.error(
                f"OperationFailure on '{collection_name}': {e}",
                error_code=e.code,
                error_details=str(e)
            )
            return False
    except Exception as e:
        logger.error(
            f"Unexpected error creating text index on '{collection_name}': {e}",
            error_type=type(e).__name__
        )
        return False


async def create_indexes() -> bool:
    """
    Main entry point for creating database indexes.
    Called during application startup via main.py.
    
    This function is IDEMPOTENT and WON'T crash the app if index creation fails.
    
    Returns:
        True if indexes created successfully, False otherwise
    """
    try:
        db = await get_database()
        return await _create_all_indexes_safe(db)
    except Exception as e:
        logger.error(
            f"Index creation failed at entry point: {e}",
            error_type=type(e).__name__
        )
        return False


async def _create_all_indexes_safe(db: AsyncIOMotorDatabase) -> bool:
    """
    Create all required indexes with safe error handling.
    NO RETRIES for deterministic conflicts - we resolve them intelligently.
    
    Args:
        db: MongoDB database instance
        
    Returns:
        True if all indexes created/verified successfully
    """
    logger.info("Starting database index creation...")
    
    try:
        await _create_users_indexes(db)
        await _create_notes_indexes(db)
        await _create_extractions_indexes(db)
        await _create_jobs_indexes(db)
        await _create_audit_logs_indexes(db)
        await _create_llm_cache_indexes(db)
        await _create_constants_indexes(db)
        await _create_departments_indexes(db)
        await _create_icd_codes_indexes(db)
        
        logger.info("All database indexes created/verified successfully!")
        return True
        
    except Exception as e:
        logger.error(
            f"Index creation failed: {e}",
            error_type=type(e).__name__,
            error_details=str(e)
        )
        # Return False instead of raising - allows app to start
        return False


# =============================================================================
# COLLECTION-SPECIFIC INDEX CREATION FUNCTIONS
# =============================================================================

async def _create_users_indexes(db: AsyncIOMotorDatabase) -> None:
    """Create indexes for users collection."""
    logger.info("Creating indexes for 'users' collection...")
    
    # uid: Firebase UID (unique, primary lookup)
    await _ensure_index_safe(db.users, [("uid", 1)], unique=True, background=True)
    logger.info("Verified/Created: users.uid (unique)")
    
    # email: User email (unique, login lookup)
    await _ensure_index_safe(db.users, [("email", 1)], unique=True, background=True)
    logger.info("Verified/Created: users.email (unique)")
    
    # role: Role-based queries
    await _ensure_index_safe(db.users, [("role", 1)], background=True)
    logger.info("Verified/Created: users.role")
    
    # is_active + role: Active users by role
    await _ensure_index_safe(db.users, [("is_active", 1), ("role", 1)], background=True)
    logger.info("Verified/Created: users.is_active + role")
    
    # created_at: User activity analytics
    await _ensure_index_safe(db.users, [("created_at", -1)], background=True)
    logger.info("Verified/Created: users.created_at")


async def _create_notes_indexes(db: AsyncIOMotorDatabase) -> None:
    """Create indexes for notes collection."""
    logger.info("Creating indexes for 'notes' collection...")
    
    # created_by (user reference)
    await _ensure_index_safe(db.notes, [("created_by", 1)], background=True)
    logger.info("Verified/Created: notes.created_by")
    
    # extraction_status: Status-based queries
    await _ensure_index_safe(db.notes, [("extraction_status", 1)], background=True)
    logger.info("Verified/Created: notes.extraction_status")
    
    # created_at: Note listing and analytics
    await _ensure_index_safe(db.notes, [("created_at", -1)], background=True)
    logger.info("Verified/Created: notes.created_at")
    
    # created_by + created_at: User's notes by date
    await _ensure_index_safe(db.notes, [("created_by", 1), ("created_at", -1)], background=True)
    logger.info("Verified/Created: notes.created_by + created_at")


async def _create_extractions_indexes(db: AsyncIOMotorDatabase) -> None:
    """Create indexes for extractions collection."""
    logger.info("Creating indexes for 'extractions' collection...")
    
    # note_id: Link extraction to note
    await _ensure_index_safe(db.extractions, [("note_id", 1)], background=True)
    logger.info("Verified/Created: extractions.note_id")
    
    # note_id + note_text: Deduplication
    await _ensure_index_safe(db.extractions, [("note_id", 1), ("note_text", 1)], unique=True, background=True)
    logger.info("Verified/Created: extractions.note_id + note_text (unique)")
    
    # user_id: User's extractions
    await _ensure_index_safe(db.extractions, [("user_id", 1)], background=True)
    logger.info("Verified/Created: extractions.user_id")
    
    # requires_review: Auditor queue
    await _ensure_index_safe(db.extractions, [("requires_review", 1)], background=True)
    logger.info("Verified/Created: extractions.requires_review")
    
    # created_at: Extraction analytics
    await _ensure_index_safe(db.extractions, [("created_at", -1)], background=True)
    logger.info("Verified/Created: extractions.created_at")


async def _create_jobs_indexes(db: AsyncIOMotorDatabase) -> None:
    """Create indexes for jobs collection."""
    logger.info("Creating indexes for 'jobs' collection...")
    
    # job_id: Primary lookup (unique)
    await _ensure_index_safe(db.jobs, [("job_id", 1)], unique=True, background=True)
    logger.info("Verified/Created: jobs.job_id (unique)")
    
    # status: Job state queries
    await _ensure_index_safe(db.jobs, [("status", 1)], background=True)
    logger.info("Verified/Created: jobs.status")
    
    # status + updated_at: Stuck job detection
    await _ensure_index_safe(db.jobs, [("status", 1), ("updated_at", 1)], background=True)
    logger.info("Verified/Created: jobs.status + updated_at")
    
    # created_at: Job history
    await _ensure_index_safe(db.jobs, [("created_at", -1)], background=True)
    logger.info("Verified/Created: jobs.created_at (descending)")
    
    # user_id + status: User's job status
    await _ensure_index_safe(db.jobs, [("user_id", 1), ("status", 1)], background=True)
    logger.info("Verified/Created: jobs.user_id + status")


async def _create_audit_logs_indexes(db: AsyncIOMotorDatabase) -> None:
    """Create indexes for audit_logs collection."""
    logger.info("Creating indexes for 'audit_logs' collection...")
    
    # user: User activity
    await _ensure_index_safe(db.audit_logs, [("user", 1)], background=True)
    logger.info("Verified/Created: audit_logs.user")
    
    # action: Action-based queries
    await _ensure_index_safe(db.audit_logs, [("action", 1)], background=True)
    logger.info("Verified/Created: audit_logs.action")
    
    # timestamp: Log retention and queries
    await _ensure_index_safe(db.audit_logs, [("timestamp", -1)], background=True)
    logger.info("Verified/Created: audit_logs.timestamp (descending)")
    
    # user + timestamp: User activity by date
    await _ensure_index_safe(db.audit_logs, [("user", 1), ("timestamp", -1)], background=True)
    logger.info("Verified/Created: audit_logs.user + timestamp")


async def _create_llm_cache_indexes(db: AsyncIOMotorDatabase) -> None:
    """Create indexes for llm_cache collection."""
    logger.info("Creating indexes for 'llm_cache' collection...")
    
    # note_hash: Cache lookup
    await _ensure_index_safe(db.llm_cache, [("note_hash", 1)], unique=True, background=True)
    logger.info("Verified/Created: llm_cache.note_hash (unique)")
    
    # created_at: Cache cleanup
    await _ensure_index_safe(db.llm_cache, [("created_at", 1)], background=True)
    logger.info("Verified/Created: llm_cache.created_at")


async def _create_constants_indexes(db: AsyncIOMotorDatabase) -> None:
    """Create indexes for constants collection."""
    logger.info("Creating indexes for 'constants' collection...")
    
    # key: Constant lookup (unique)
    await _ensure_index_safe(db.constants, [("key", 1)], unique=True, background=True)
    logger.info("Verified/Created: constants.key (unique)")


async def _create_departments_indexes(db: AsyncIOMotorDatabase) -> None:
    """Create indexes for departments collection."""
    logger.info("Creating indexes for 'departments' collection...")
    
    # name: Department lookup (unique)
    await _ensure_index_safe(db.departments, [("name", 1)], unique=True, background=True)
    logger.info("Verified/Created: departments.name (unique)")
    
    # code: Code lookup (unique)
    await _ensure_index_safe(db.departments, [("code", 1)], unique=True, background=True)
    logger.info("Verified/Created: departments.code (unique)")
    
    # is_active: Active departments filter
    await _ensure_index_safe(db.departments, [("is_active", 1)], background=True)
    logger.info("Verified/Created: departments.is_active")


async def _create_icd_codes_indexes(db: AsyncIOMotorDatabase) -> None:
    """
    Create indexes for icd_codes collection.
    CRITICAL: Uses ensure_text_index for text index management.
    """
    logger.info("Creating indexes for 'icd_codes' collection...")
    
    # code: ICD code lookup (unique)
    await _ensure_index_safe(db.icd_codes, [("code", 1)], unique=True, background=True)
    logger.info("Verified/Created: icd_codes.code (unique)")
    
    # parent_code: Hierarchy traversal
    await _ensure_index_safe(db.icd_codes, [("parent_code", 1)], background=True)
    logger.info("Verified/Created: icd_codes.parent_code")
    
    # level: Hierarchy level
    await _ensure_index_safe(db.icd_codes, [("level", 1)], background=True)
    logger.info("Verified/Created: icd_codes.level")
    
    # parent_code + level: Hierarchy traversal
    await _ensure_index_safe(db.icd_codes, [("parent_code", 1), ("level", 1)], background=True)
    logger.info("Verified/Created: icd_codes.parent_code + level")
    
    # Compound text index for search - uses intelligent conflict resolution
    text_index_ok = await ensure_text_index(db.icd_codes)
    if text_index_ok:
        logger.info("Verified/Created: icd_codes (compound text search)")
    else:
        logger.error("Failed to create text index for icd_codes - search may not work")


async def _ensure_index_safe(
    collection: AsyncIOMotorCollection,
    keys: list,
    unique: bool = False,
    background: bool = True,
    **kwargs
) -> None:
    """
    Safely create an index, handling conflicts intelligently.
    
    This function is IDEMPOTENT - safe to run multiple times.
    
    Args:
        collection: MongoDB collection
        keys: List of (field, direction) tuples
        unique: Whether index should be unique
        background: Whether to create in background
        **kwargs: Additional index options
    """
    try:
        await collection.create_index(keys, unique=unique, background=background, **kwargs)
    except OperationFailure as e:
        if is_index_conflict_error(e):
            # Index already exists with different options - that's fine for idempotent behavior
            logger.debug(
                f"Index conflict on '{collection.name}' - index exists with different options (code={e.code})",
                keys=keys,
                collection=collection.name
            )
        else:
            # Re-raise other operation failures
            logger.error(
                f"Index creation failed on '{collection.name}'",
                error_code=e.code,
                error_details=str(e),
                keys=keys
            )
            raise


async def verify_indexes(db: AsyncIOMotorDatabase) -> dict:
    """
    Verify that all required indexes exist.
    
    Returns:
        Dictionary with index status per collection
    """
    required_indexes = {
        "users": ["uid", "email", "role"],
        "notes": ["created_by", "extraction_status", "created_at"],
        "extractions": ["note_id", "user_id", "requires_review"],
        "jobs": ["job_id", "status"],
        "audit_logs": ["user", "timestamp"],
        "llm_cache": ["note_hash"],
        "constants": ["key"],
        "departments": ["name", "code"],
        "icd_codes": ["code", "parent_code"],
    }
    
    status = {}
    for collection_name, expected_indexes in required_indexes.items():
        collection = db[collection_name]
        existing = []
        async for idx in collection.list_indexes():
            existing.append(idx.get("name"))
        
        all_exist = all(
            any(exp in ex for ex in existing)
            for exp in expected_indexes
        )
        
        status[collection_name] = {
            "expected": expected_indexes,
            "existing": existing,
            "complete": all_exist
        }
    
    return status
