from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import structlog

from core.config import settings
from core.env import validate_env
from database.mongodb import connect_to_mongo, close_mongo_connection
from database.indexes import create_indexes
from middleware.request_id import RequestIDMiddleware
from middleware.error_handler import global_exception_handler
from middleware.rate_limiter import RateLimiterMiddleware
from core.exceptions import EntityEaseException

from routes import audit, health, auth, notes, extraction, dashboard, admin, chat, jobs, ws, analytics, icd, upload, settings as settings_router
from utils.metrics import get_metrics_response

logger = structlog.get_logger()

from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Starting up EntityEase API")
    validate_env()
    
    # Connect to MongoDB
    await connect_to_mongo()
    
    # Create indexes with graceful failure handling
    # App will start even if index creation fails - logs error but allows API to function
    index_success = await create_indexes()
    if not index_success:
        logger.error(
            "Index creation failed during startup - API will start but some features may be degraded",
            warning="Search functionality may be unavailable until indexes are created"
        )
    
    # Initialize AI services at startup
    try:
        # Initialize Gemini client for AI chat
        from services.gemini_service import ensure_gemini_initialized
        await ensure_gemini_initialized()
        
        # Initialize the clinical entity extraction pipeline
        from services.ai_pipeline import ensure_pipeline_initialized
        await ensure_pipeline_initialized()
        
        logger.info("AI services initialized successfully")
    except Exception as e:
        logger.warning(
            "AI service initialization failed - AI features will use fallback mode",
            error=str(e)
        )
    
    # Initialize ICD code service
    try:
        from services.icd_service import icd_service
        icd_service.load_codes()
        logger.info("ICD service initialized")
    except Exception as e:
        logger.warning(
            "ICD service initialization failed - ICD features may be unavailable",
            error=str(e)
        )
    
    yield
    
    logger.info("Shutting down EntityEase API")
    await close_mongo_connection()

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
app.add_exception_handler(EntityEaseException, global_exception_handler)
app.add_exception_handler(HTTPException, global_exception_handler)
app.add_exception_handler(Exception, global_exception_handler)

# CORS middleware — origins parsed from VITE_ALLOWED_ORIGINS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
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
    from routes.health import health_check
    return await health_check()

@app.get("/metrics")
def metrics_root():
    from utils.metrics import get_metrics_response
    return get_metrics_response()

@app.get("/api/v1/metrics")
def metrics_endpoint():
    return get_metrics_response()

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,
        log_level="info"
    )