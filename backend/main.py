from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import structlog

from core.config import settings
from database.mongodb import connect_to_mongo, close_mongo_connection
from database.indexes import create_indexes
from middleware.request_id import RequestIDMiddleware
from middleware.error_handler import global_exception_handler
from middleware.rate_limiter import RateLimiterMiddleware
from core.exceptions import EntityEaseException

from routes import health, auth, notes, extraction, dashboard, admin, chat
from utils.metrics import get_metrics_response

logger = structlog.get_logger()

app = FastAPI(
    title="EntityEase API",
    description="Clinical AI Platform Backend",
    version="1.0.0"
)

app.add_middleware(RequestIDMiddleware)
app.add_middleware(RateLimiterMiddleware)
app.add_exception_handler(EntityEaseException, global_exception_handler)
app.add_exception_handler(Exception, global_exception_handler)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    logger.info("Starting up EntityEase API")
    await connect_to_mongo()
    await create_indexes()

@app.on_event("shutdown")
async def shutdown_event():
    logger.info("Shutting down EntityEase API")
    await close_mongo_connection()

# Include Routers
app.include_router(health.router)
app.include_router(auth.router)
app.include_router(notes.router)
app.include_router(extraction.router)
app.include_router(dashboard.router)
app.include_router(admin.router)
app.include_router(chat.router)

@app.get("/metrics")
def metrics_endpoint():
    return get_metrics_response()
