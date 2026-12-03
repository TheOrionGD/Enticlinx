"""
LLM Response Caching Service
Caches LLM extraction results by content hash to reduce API usage
"""
import hashlib
from datetime import datetime, timezone
import structlog
from database.mongodb import get_async_db

logger = structlog.get_logger()


def compute_content_hash(text: str, model_version: str) -> str:
    """
    Compute SHA256 hash of note content + model version.
    Ensures 'Same input + Same model = Same output'.
    """
    payload = f"{model_version}:{text}".encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


async def get_cached_extraction(content_hash: str) -> dict | None:
    """
    Retrieve cached extraction result if it exists
    
    Args:
        content_hash: SHA256 hash of content + model version
    
    Returns:
        Extraction result or None if not cached
    """
    try:
        db = await get_async_db()
        cached = await db.llm_cache.find_one({"content_hash": content_hash})
        
        if cached:
            # Update access time
            await db.llm_cache.update_one(
                {"content_hash": content_hash},
                {
                    "$inc": {"access_count": 1},
                    "$set": {"last_accessed": datetime.now(timezone.utc)}
                }
            )
            
            # Remove MongoDB ID before returning
            cached.pop("_id", None)
            logger.info("Cache hit", hash=content_hash[:8])
            return cached
        
        logger.info("Cache miss", hash=content_hash[:8])
        return None
        
    except Exception as e:
        logger.error("Failed to retrieve cached extraction", error=str(e))
        return None


async def cache_extraction(
    content_hash: str,
    note_content: str,
    model_version: str,
    entities: list,
    average_confidence: float
) -> bool:
    """
    Cache an extraction result
    
    Args:
        content_hash: SHA256 hash of content + model version
        note_content: Original note text
        model_version: Model version used
        entities: List of extracted entities
        average_confidence: Overall confidence score
    
    Returns:
        Success status
    """
    try:
        db = await get_async_db()
        
        # Check if already cached
        existing = await db.llm_cache.find_one({"content_hash": content_hash})
        if existing:
            logger.info("Extraction already cached", hash=content_hash[:8])
            return True
        
        cache_entry = {
            "content_hash": content_hash,
            "note_content": note_content,
            "model_version": model_version,
            "entities": entities,
            "average_confidence": average_confidence,
            "created_at": datetime.now(timezone.utc),
            "last_accessed": datetime.now(timezone.utc),
            "access_count": 0
        }
        
        await db.llm_cache.insert_one(cache_entry)
        logger.info("Cached extraction", hash=content_hash[:8], entity_count=len(entities))
        return True
        
    except Exception as e:
        logger.error("Failed to cache extraction", error=str(e))
        return False


async def clear_old_cache(days: int = 30) -> int:
    """
    Clear cache entries older than specified days
    
    Args:
        days: Age threshold in days
        
    Returns:
        Number of entries cleared
    """
    try:
        db = await get_async_db()
        cutoff = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=days)
        
        result = await db.llm_cache.delete_many({"last_accessed": {"$lt": cutoff}})
        cleared = result.deleted_count
        
        if cleared > 0:
            logger.info("Cleared old cache entries", count=cleared, days=days)
        
        return cleared
    except Exception as e:
        logger.error("Failed to clear old cache", error=str(e))
        return 0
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
        db = await get_async_db()
        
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
        db = await get_async_db()
        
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
