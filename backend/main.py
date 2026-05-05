import os
import sys
import logging
import warnings

# Silence verbose ML logs before imports
os.environ["TRANSFORMERS_VERBOSITY"] = "error"
os.environ["HF_HUB_DISABLE_SYMLINKS_WARNING"] = "1"
os.environ["HF_HUB_DISABLE_PROGRESS_BARS"] = "1"

# Silence deprecation warnings
warnings.filterwarnings("ignore", category=DeprecationWarning)
# Specific FastAPI deprecation warning silence
warnings.filterwarnings("ignore", message=".*`example` has been deprecated.*")

from fastapi import FastAPI, HTTPException  # type: ignore
from fastapi.responses import FileResponse # type: ignore
from fastapi.staticfiles import StaticFiles # type: ignore
from fastapi.middleware.cors import CORSMiddleware  # type: ignore
import structlog  # type: ignore
import utils.logger  # Configure logging

# Silence noisy third-party loggers
logging.getLogger("httpx").setLevel(logging.WARNING)
logging.getLogger("huggingface_hub").setLevel(logging.ERROR)
logging.getLogger("transformers").setLevel(logging.ERROR)

from core.config import settings  # type: ignore
from core.env import validate_env  # type: ignore
import database.mongodb as mongodb  # type: ignore
import database.indexes as db_indexes  # type: ignore
from middleware.request_id import RequestIDMiddleware  # type: ignore
from middleware.error_handler import global_exception_handler  # type: ignore
from middleware.rate_limiter import RateLimiterMiddleware  # type: ignore
from middleware.validation_middleware import validation_middleware  # type: ignore
from core.exceptions import EntityEaseException  # type: ignore

from routes import audit, health, auth, notes, extraction, dashboard, admin, chat, jobs, ws, analytics, icd, upload, settings as settings_router  # type: ignore
from utils.metrics import get_metrics_response  # type: ignore

logger = structlog.get_logger()

from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting up EntityEase API - ZERO-ILLUSION VALIDATION")

    # 1. Environment validation
    try:
        validate_env()
    except Exception as e:
        logger.critical("Environment validation failed - SYSTEM DEGRADED", error=str(e))
        return

    # In tests, skip external and heavy startup checks entirely.
    if settings.NODE_ENV == "test":
        logger.info("Test mode startup detected - skipping database, cache, ML, and worker initialization")
        yield
        logger.info("Shutting down EntityEase API")
        return

    # 2. MongoDB connection
    try:
        await mongodb.connect_to_mongo()
        logger.info("MongoDB connection established")
    except Exception as e:
        if settings.IS_PRODUCTION:
            logger.critical("MongoDB connection failed - SYSTEM DEGRADED", error=str(e))
            return
        else:
            logger.warning(
                "⚠️ MongoDB connection failed - starting in DEGRADED MODE. "
                "Check Atlas IP whitelist and network connectivity.",
                error=str(e)[:200],
                hint="Visit MongoDB Atlas → Network Access → Add your current IP address"
            )

    # 3. Database indexes
    try:
        from database.validate_collections import validate_and_seed_collections
        await validate_and_seed_collections()
        logger.info("Database collections validated")

        await db_indexes.create_indexes()
        logger.info("Database indexes created")
    except Exception as e:
        if settings.IS_PRODUCTION:
            logger.critical("Database initialization failed - SYSTEM DEGRADED", error=str(e))
            return
        else:
            logger.warning("Database initialization skipped - MongoDB unavailable", error=str(e)[:150])

    # 4. Redis connection (for rate limiting)
    try:
        from middleware.rate_limiter import test_redis_connection
        redis_ok = await test_redis_connection()
        if not redis_ok:
            raise Exception("Redis connection failed")
        logger.info("Redis connection verified")
    except Exception as e:
        if settings.IS_PRODUCTION:
            logger.critical("❌ Redis connection failed - SYSTEM DEGRADED", error=str(e))
            return
        else:
            logger.warning(
                "⚠️ Redis unavailable - rate limiting will use in-memory fallback (no Docker needed)",
                error=str(e),
                node_env=settings.NODE_ENV
            )

    # 5. ML Model validation
    try:
        from services.ai_pipeline import ensure_pipeline_initialized
        await ensure_pipeline_initialized()
        logger.info("ML pipeline initialized")
    except Exception as e:
        logger.critical("ML pipeline initialization failed - SYSTEM DEGRADED", error=str(e))
        return

    # 6. ICD Dataset validation
    try:
        from services.icd_service import icd_service
        icd_service.load_codes()
    except Exception as e:
        logger.critical("ICD service initialization failed - SYSTEM DEGRADED", error=str(e))
        return

    # 7. Worker queue validation (Celery)
    try:
        from worker.tasks import test_celery_connection
        celery_ok = await test_celery_connection()
        if not celery_ok:
            if settings.IS_PRODUCTION:
                raise Exception("Celery worker queue unavailable")
            else:
                logger.warning("Worker queue (Celery/Redis) unavailable - background extraction tasks disabled")
        else:
            logger.info("Worker queue (Celery) verified")
    except Exception as e:
        if settings.IS_PRODUCTION:
            logger.critical("Worker queue validation failed - SYSTEM DEGRADED", error=str(e))
            return
        else:
            logger.warning("Worker queue validation failed - continuing in degraded mode (no Docker needed)", error=str(e))

    # 8. Groq AI service
    try:
        from services.groq_service import check_groq_health
        health = await check_groq_health()
        if health == "healthy":
            logger.info("Groq AI service verified")
        elif settings.IS_PRODUCTION:
            raise Exception(health)
        else:
            logger.warning(
                "Groq AI service unavailable - continuing in degraded mode",
                health=health,
            )
    except Exception as e:
        if settings.IS_PRODUCTION:
            logger.critical("❌ Groq AI service initialization failed - SYSTEM DEGRADED", error=str(e))
            return
        logger.warning(
            "Groq AI service initialization failed - continuing in degraded mode",
            error=str(e),
        )

    # 9. Code Integrity and Reliability Check
    try:
        from core.integrity import validate_code_integrity
        if not validate_code_integrity():
            logger.critical("System integrity scan failed - STOPPING SYSTEM")
            raise SystemExit("System integrity violation detected")
    except Exception as e:
        if isinstance(e, SystemExit): return
        logger.error("Integrity check failed to execute", error=str(e))
        if settings.IS_PRODUCTION:
            return

    logger.info("ALL SYSTEMS VALIDATED - EntityEase API READY")

    yield

    logger.info("Shutting down EntityEase API")
    await mongodb.close_mongo_connection()

app = FastAPI(
    title="EntityEase API",
    description="Clinical AI Platform Backend", 
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan
)

app.add_middleware(RequestIDMiddleware)
app.add_middleware(RateLimiterMiddleware)
app.add_middleware(validation_middleware)
app.add_exception_handler(EntityEaseException, global_exception_handler)
app.add_exception_handler(HTTPException, global_exception_handler)
app.add_exception_handler(Exception, global_exception_handler)

# CORS middleware — origins parsed from VITE_ALLOWED_ORIGINS
logger.info("Configuring CORS", origins=settings.CORS_ORIGINS, is_production=settings.IS_PRODUCTION)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if not settings.IS_PRODUCTION else settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Lifespan handles startup and shutdown

# Include Routers
app.include_router(health.router, prefix="/api/v1/health", tags=["Health"])
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Auth"])
app.include_router(notes.router, prefix="/api/v1/notes", tags=["Notes"])
app.include_router(extraction.router, prefix="/api/v1/extraction", tags=["Extraction"])
app.include_router(extraction.router, prefix="/extraction", tags=["Extraction"], include_in_schema=False)
app.include_router(jobs.router, prefix="/api/v1/jobs", tags=["Jobs"])
app.include_router(dashboard.router, prefix="/api/v1/dashboard", tags=["Dashboard"])
app.include_router(admin.router, prefix="/api/v1/admin", tags=["Admin"])
app.include_router(audit.router, prefix="/api/v1/audit", tags=["Audit"])
app.include_router(chat.router, prefix="/api/v1/chat", tags=["Chat"])
app.include_router(icd.router, prefix="/api/v1/icd", tags=["ICD"])
app.include_router(upload.router, prefix="/api/v1/upload", tags=["Upload"])
app.include_router(settings_router.router, prefix="/api/v1/settings", tags=["Settings"])

app.include_router(ws.router, prefix="/api/v1/ws", tags=["WebSocket"])
app.include_router(analytics.router, prefix="/api/v1", tags=["Analytics"])

# Mount static files
static_dir = os.path.join(os.path.dirname(__file__), "static")
if not os.path.exists(static_dir):
    os.makedirs(static_dir)
app.mount("/static", StaticFiles(directory=static_dir), name="static")

# Production Favicon Route
@app.get("/favicon.ico", include_in_schema=False)
async def favicon():
    favicon_path = os.path.join(static_dir, "favicon.ico")
    if os.path.exists(favicon_path):
        return FileResponse(favicon_path)
    # Fallback to source logo if ICO is missing
    logo_path = os.path.join(static_dir, "logo_source.png")
    if os.path.exists(logo_path):
        return FileResponse(logo_path)
    raise HTTPException(status_code=404)

# Root endpoints for standard locations
@app.get("/")
async def root():
    return {
        "message": "EntityEase API v1.0.0 - Clinical AI Platform",
        "health": "/health",
        "metrics": "/metrics", 
        "api_prefix": "/api/v1",
        "docs": "/docs",
        "redoc": "/redoc"
    }

@app.get("/health")
async def health_alias():
    # Proxy to full health check
    from routes.health import health_check  # type: ignore
    return await health_check()

@app.get("/metrics")
def metrics_root():
    from utils.metrics import get_metrics_response  # type: ignore
    return get_metrics_response()

@app.get("/api/v1/metrics")
def metrics_endpoint():
    return get_metrics_response()

if __name__ == "__main__":
    import uvicorn  # type: ignore
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=settings.PORT,
        reload=False,
        log_level="info"
    )
