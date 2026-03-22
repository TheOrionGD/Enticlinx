"""
LLM Response Caching Service
Caches LLM extraction results by content hash to reduce API usage
"""
import hashlib
from datetime import datetime, timezone
import structlog
from database.mongodb import get_db
from models.extraction_schema import ExtractionResult

logger = structlog.get_logger()


def compute_text_hash(text: str) -> str:
    """Compute SHA256 hash of note text"""
    return hashlib.sha256(text.encode()).hexdigest()


async def get_cached_extraction(note_hash: str) -> dict | None:
    """
    Retrieve cached extraction result if it exists
    
    Args:
        note_hash: SHA256 hash of note text
    
    Returns:
        Extraction result or None if not cached
    """
    try:
        db = get_db()
        cached = await db.llm_cache.find_one({"note_hash": note_hash})
        
        if cached:
            # Remove MongoDB ID before returning
            cached.pop("_id", None)
            logger.info("Cache hit", hash=note_hash)
            return cached
        
        logger.info("Cache miss", hash=note_hash)
        return None
        
    except Exception as e:
        logger.error("Failed to retrieve cached extraction", error=str(e))
        return None


async def cache_extraction(
    note_hash: str,
    entities: list,
    confidence: float,
    model_provider: str = "unknown"
) -> bool:
    """
    Cache an extraction result
    
    Args:
        note_hash: SHA256 hash of note text
        entities: List of extracted entities
        confidence: Overall confidence score
        model_provider: LLM provider used
    
    Returns:
        Success status
    """
    try:
        db = get_db()
        
        # Check if already cached
        existing = await db.llm_cache.find_one({"note_hash": note_hash})
        if existing:
            logger.info("Extraction already cached", hash=note_hash)
            return True
        
        cache_entry = {
            "note_hash": note_hash,
            "entities": entities,
            "confidence": confidence,
            "model_provider": model_provider,
            "timestamp": datetime.now(timezone.utc),
            "hit_count": 0
        }
        
        await db.llm_cache.insert_one(cache_entry)
        logger.info("Cached extraction", hash=note_hash, entity_count=len(entities))
        return True
        
    except Exception as e:
        logger.error("Failed to cache extraction", error=str(e))
        return False


async def increment_cache_hit(note_hash: str) -> bool:
    """Increment hit count for cached extraction"""
    try:
        db = get_db()
        await db.llm_cache.update_one(
            {"note_hash": note_hash},
            {"$inc": {"hit_count": 1}, "$set": {"last_accessed": datetime.now(timezone.utc)}}
        )
        return True
    except Exception as e:
        logger.error("Failed to increment cache hit", error=str(e))
        return False


async def clear_old_cache(days: int = 30) -> int:
    """
    Clear cache entries older than specified days
    
    Returns:
        Number of entries deleted
    """
    try:
        from datetime import timedelta
        db = get_db()
        
        cutoff_date = datetime.now(timezone.utc) - timedelta(days=days)
        result = await db.llm_cache.delete_many({"timestamp": {"$lt": cutoff_date}})
        
        logger.info("Cache cleanup completed", deleted_count=result.deleted_count, days=days)
        return result.deleted_count
        
    except Exception as e:
        logger.error("Failed to clear cache", error=str(e))
        return 0


async def get_cache_stats() -> dict:
    """Get cache statistics"""
    try:
        db = get_db()
        
        total_entries = await db.llm_cache.count_documents({})
        total_hits = await db.llm_cache.aggregate([
            {"$group": {"_id": None, "total_hits": {"$sum": "$hit_count"}}}
        ]).to_list(1)
        
        hit_sum = total_hits[0]["total_hits"] if total_hits else 0
        
        return {
            "total_cached_entries": total_entries,
            "total_cache_hits": hit_sum,
            "average_hits_per_entry": hit_sum / total_entries if total_entries > 0 else 0
        }
        
    except Exception as e:
        logger.error("Failed to get cache stats", error=str(e))
        return {"total_cached_entries": 0, "total_cache_hits": 0, "average_hits_per_entry": 0}
