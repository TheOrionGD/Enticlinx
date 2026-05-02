from typing import Any, Dict
from fastapi import APIRouter, HTTPException
import structlog
from database.mongodb import get_async_db
from core.config import settings
from core.response import success_response
import redis.asyncio as redis
import time

logger = structlog.get_logger()
router = APIRouter(tags=["System Truth"])


@router.get("")
@router.get("/")
async def health_check() -> Dict[str, Any]:
    """
    System Truth Health Check.
    Verifies all hard dependencies. Failures reflect REAL inoperability.
    """
    subsystems: Dict[str, str] = {
        "database": "unknown",
        "cache_layer": "unknown",
        "ai_pipeline": "unknown",
    }
    overall_status = "healthy"

    if settings.NODE_ENV == "test":
        subsystems["database"] = "test"
        subsystems["cache_layer"] = "test"
        subsystems["ai_pipeline"] = "test"
        result = {
            "status": "healthy",
            "timestamp": time.time(),
            "subsystems": subsystems,
        }
        return success_response(data=result, message="Test mode health check passed")

    # 1. Verify MongoDB (Truth Store)
    try:
        db = await get_async_db()
        if db is not None and hasattr(db, "command"):
            await db.command("ping")
            subsystems["database"] = "functional"
        else:
            subsystems["database"] = "unavailable"
            overall_status = "unhealthy"
    except Exception as e:
        logger.error("Health check failure: MongoDB", error=str(e))
        subsystems["database"] = f"error: {str(e)[:80]}"
        overall_status = "unhealthy"

    # 2. Verify Redis (Rate Limiter / Cache)
    try:
        r = redis.from_url(settings.REDIS_URI, socket_connect_timeout=2.0)
        await r.ping()
        subsystems["cache_layer"] = "functional"
        await r.close()
    except Exception as e:
        logger.error("Health check failure: Redis", error=str(e))
        subsystems["cache_layer"] = f"error: {str(e)[:80]}"
        overall_status = "unhealthy"

    # 3. Verify ML Pipeline (Model Load)
    try:
        from services import ai_pipeline
        if getattr(ai_pipeline, "pipeline", None) and getattr(ai_pipeline.pipeline, "ner_extractor", None):
            subsystems["ai_pipeline"] = "functional"
        else:
            subsystems["ai_pipeline"] = "degraded"
            if overall_status == "healthy":
                overall_status = "degraded"
    except Exception as e:
        logger.error("Health check failure: AI Pipeline", error=str(e))
        subsystems["ai_pipeline"] = f"error: {str(e)[:80]}"
        if overall_status == "healthy":
            overall_status = "degraded"

    result: Dict[str, Any] = {
        "status": overall_status,
        "timestamp": time.time(),
        "subsystems": subsystems,
    }

    if overall_status == "unhealthy":
        raise HTTPException(status_code=503, detail=result)

    return success_response(data=result, message="Health check passed")


@router.get("/db")
async def db_health_check() -> Dict[str, Any]:
    """
    Detailed Database Validation Check.
    Verifies connection latency, existing collections, and document counts.
    """
    if settings.NODE_ENV == "test":
        return success_response(
            data={
                "status": "healthy",
                "latency_ms": 0,
                "collections": {},
                "message": "Test mode DB check skipped"
            },
            message="Database health check skipped in test mode"
        )

    try:
        from database.mongodb import get_async_db
        db = await get_async_db()
        
        start_time = time.time()
        await db.command("ping")
        latency_ms = round((time.time() - start_time) * 1000, 2)
        
        collections = await db.list_collection_names()
        stats = {}
        for col in collections:
            count = await db[col].count_documents({})
            stats[col] = count
            
        return {
            "status": "healthy",
            "latency_ms": latency_ms,
            "collections": stats,
            "message": "Database is fully connected and strictly driven."
        }
    except Exception as e:
        logger.error("DB Detailed Health check failure", error=str(e))
        raise HTTPException(status_code=503, detail={"status": "unhealthy", "error": str(e)})


def get_metrics() -> Any:
    """Return Prometheus metrics text format."""
    from utils.metrics import get_metrics_response  # type: ignore
    return get_metrics_response()


@router.get("/metrics")
async def health_metrics():
    return get_metrics()
