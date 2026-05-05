import asyncio
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo import MongoClient
from pymongo.database import Database
from pymongo.errors import ServerSelectionTimeoutError, AutoReconnect, NetworkTimeout
import structlog
from datetime import datetime, timezone

from core.config import settings
from core.error_classification import DatabaseConnectivityError

from functools import wraps
import time

logger = structlog.get_logger()

def retry_mongodb(max_retries=3, delay=1):
    """Decorator to retry MongoDB operations on transient failures."""
    def decorator(func):
        @wraps(func)
        async def wrapper(*args, **kwargs):
            last_exception = None
            for attempt in range(max_retries):
                try:
                    return await func(*args, **kwargs)
                except (AutoReconnect, NetworkTimeout, ServerSelectionTimeoutError) as e:
                    last_exception = e
                    logger.warning(f"MongoDB operation failed, retrying (attempt {attempt + 1}/{max_retries})", 
                                 error=str(e), func=func.__name__)
                    await asyncio.sleep(delay * (attempt + 1))
            if last_exception:
                raise last_exception
            raise RuntimeError(f"Operation {func.__name__} failed after {max_retries} attempts without a specific exception")
        return wrapper
    return decorator

class MongoDB:
    client: AsyncIOMotorClient | None = None
    db: AsyncIOMotorDatabase | None = None
    sync_client: MongoClient | None = None
    sync_db: Database | None = None
    created_in_loop: asyncio.AbstractEventLoop | None = None
    last_connection_attempt: datetime | None = None
    connection_retry_count: int = 0
    _initialized_pid: int | None = None  # Track which process initialized the client

db_layer = MongoDB()

async def connect_to_mongo():
    """
    Initialize MongoDB connection (Singleton Pattern - Per Worker Process).
    
    CRITICAL REQUIREMENTS:
    - One Motor client per worker process (not per task/request)
    - Client reused across all tasks in the same worker
    - If process is forked, client is re-initialized (detected via PID check)
    - Event loop mismatch detection prevents cross-loop corruption
    
    MongoDB Configuration:
    - Atlas-optimized timeouts
    - Write/read retry enabled for transient failures
    - Replica set aware
    """
    import os
    
    current_pid = os.getpid()
    try:
        current_loop = asyncio.get_running_loop()
    except RuntimeError:
        current_loop = None

    # --- PRODUCTION SAFETY GUARD ---
    if settings.NODE_ENV == "test" and "entityease" in settings.DATABASE_NAME and settings.DATABASE_NAME != "entityease_test":
        logger.critical("SAFETY_VIOLATION: Connecting to production-like database in test environment", 
                        db_name=settings.DATABASE_NAME)
        raise RuntimeError(f"Safety violation: Test environment attempted to connect to {settings.DATABASE_NAME}")

    # DETECTION: Process forked (e.g., prefork Celery worker)
    if db_layer._initialized_pid and db_layer._initialized_pid != current_pid:
        logger.warning(
            "Process forked: reinitializing MongoDB client",
            old_pid=db_layer._initialized_pid,
            new_pid=current_pid
        )
        await close_mongo_connection()

    if db_layer.client:
        # Motor clients are bound to the loop they were created in.
        # If the loop changed, we must reconnect.
        if db_layer.created_in_loop != current_loop:
            logger.warning(
                "Event loop mismatch detected - reinitializing Motor client",
                old_loop_id=id(db_layer.created_in_loop) if db_layer.created_in_loop else None,
                new_loop_id=id(current_loop) if current_loop else None
            )
            await close_mongo_connection()
        else:
            # Connection already exists and is on correct loop - reuse it
            return

    logger.info("Initializing MongoDB connection for worker process", pid=current_pid)
    
    # ── Atlas-Compatible Configuration ────────────────────────────────────────
    connection_params = {
        "serverSelectionTimeoutMS": 30000,  # 30s — Atlas can be slow to respond
        "connectTimeoutMS": 20000,          # 20s — time to open connection
        "socketTimeoutMS": 30000,           # 30s — reasonable for operations
        "appName": "entityease",
        "retryWrites": True,                # Allow retries for transient errors
        "retryReads": True,                 # Allow retries for transient errors
        "w": "majority",                    # Force write consistency
        "readPreference": "primaryPreferred", # Prefer primary but allow secondary reads
    }

    try:
        db_layer.last_connection_attempt = datetime.now(timezone.utc)
        
        logger.info("Attempting MongoDB connection", pid=current_pid)
        
        db_layer.client = AsyncIOMotorClient(settings.MONGODB_URI, **connection_params)
        db_layer.db = db_layer.client[settings.DATABASE_NAME]
        
        # Redact URI for safe logging
        host_info = settings.MONGODB_URI.split("@")[-1].split("/")[0] if "@" in settings.MONGODB_URI else "localhost"
        logger.info(
            "Motor client created and bound to event loop",
            host=host_info,
            loop_id=id(current_loop) if current_loop else None,
            pid=current_pid
        )
        
        # Test the connection with a simple command
        await db_layer.db.command("ping")
        
        db_layer.created_in_loop = current_loop
        db_layer._initialized_pid = current_pid
        db_layer.connection_retry_count = 0
        
        logger.info(
            "MongoDB async connection established and verified",
            db_name=settings.DATABASE_NAME,
            pid=current_pid
        )
        
    except (ServerSelectionTimeoutError, AutoReconnect, NetworkTimeout, Exception) as e:
        logger.error("Failed to connect to MongoDB", error=str(e), pid=current_pid)
        # Clean up on failure
        await close_mongo_connection()
        raise DatabaseConnectivityError(f"Unable to connect to MongoDB: {str(e)}")
    
    # Try sync client connection (optional, for fallback)
    try:
        db_layer.sync_client = MongoClient(settings.MONGODB_URI, **connection_params)
        db_layer.sync_db = db_layer.sync_client[settings.DATABASE_NAME]
        logger.debug("MongoDB sync connection established", pid=current_pid)
    except Exception as e:
        logger.warning("Sync MongoDB connection failed (non-critical)", error=str(e), pid=current_pid)

async def close_mongo_connection():
    """
    Close MongoDB connections gracefully.
    Called during worker shutdown or on critical failures.
    """
    if db_layer.client:
        logger.info("Closing MongoDB async connection")
        db_layer.client.close()
        db_layer.client = None
        db_layer.db = None
        db_layer.created_in_loop = None
        db_layer._initialized_pid = None

    if db_layer.sync_client:
        logger.info("Closing MongoDB sync connection")
        db_layer.sync_client.close()
        db_layer.sync_client = None
        db_layer.sync_db = None

async def get_async_db() -> AsyncIOMotorDatabase:
    """
    Asynchronous database access - returns the database instance.
    Use this for all async FastAPI routes and services.
    """
    if db_layer.db is None or db_layer.client is None:
        await connect_to_mongo()
    
    if db_layer.db is None:
        raise RuntimeError("Failed to initialize MongoDB database instance")
        
    return db_layer.db


def get_sync_db() -> Database:
    """
    Synchronous database access.
    Use ONLY in synchronous contexts (ML models, migrations, etc).
    """
    if db_layer.sync_db is None:
        from core.config import settings
        
        connection_params = {
            "serverSelectionTimeoutMS": 5000,
            "connectTimeoutMS": 5000,
            "appName": "entityease_sync",
            "w": "majority",
            "readPreference": "primary",
        }
        
        db_layer.sync_client = MongoClient(settings.MONGODB_URI, **connection_params)
        db_layer.sync_db = db_layer.sync_client[settings.DATABASE_NAME]
        
        host_info = settings.MONGODB_URI.split("@")[-1].split("/")[0] if "@" in settings.MONGODB_URI else "localhost"
        logger.debug("MongoDB sync connection established", host=host_info, db_name=settings.DATABASE_NAME)
    return db_layer.sync_db


def get_client() -> AsyncIOMotorClient | None:
    """Get the MongoDB async client instance for sessions/transactions."""
    return db_layer.client


def get_db():
    """DEPRECATED: Use get_async_db() or get_sync_db() instead."""
    import warnings
    warnings.warn("get_db() is deprecated, use get_async_db()", DeprecationWarning, stacklevel=2)
    return db_layer.db


async def get_database():
    """DEPRECATED: Alias for get_async_db()."""
    return await get_async_db()
