import asyncio
from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
from pymongo import MongoClient
from pymongo.database import Database
import structlog

from core.config import settings

logger = structlog.get_logger()

class MongoDB:
    client: AsyncIOMotorClient | None = None
    db: AsyncIOMotorDatabase | None = None
    sync_client: MongoClient | None = None
    sync_db: Database | None = None

db_layer = MongoDB()

async def connect_to_mongo():
    """
    Initialize MongoDB connections (Singleton Pattern).
    Configured for production safety and high concurrency.
    """
    try:
        current_loop = asyncio.get_running_loop()
    except RuntimeError:
        current_loop = None

    if db_layer.client:
        # Check if the client is tied to the current running loop
        # Motor clients are bound to the loop they were created in.
        # If the loop changed (e.g. in a Celery worker using asyncio.run), we must reconnect.
        if hasattr(db_layer.client, "io_loop") and db_layer.client.io_loop != current_loop:
            logger.warning("MongoDB client loop mismatch, re-initializing connection")
            await close_mongo_connection()
        else:
            return

    logger.info("Initializing production-grade MongoDB connection")
    
    # ── Production-Safe Configuration ──────────────────────────────────────────
    connection_params = {
        "serverSelectionTimeoutMS": 5000,   # Fail fast on DNS/selection stalls
        "connectTimeoutMS": 5000,          # Fail fast on connection establishment
        "socketTimeoutMS": 10000,          # Avoid hangs on long-running queries
        "maxPoolSize": 50,                 # High concurrency pooling
        "retryWrites": True,               # Resilient writes (Atlas default)
        "appName": "entityease"
    }

    db_layer.client = AsyncIOMotorClient(settings.MONGODB_URI, **connection_params)
    db_layer.db = db_layer.client[settings.DATABASE_NAME]
    
    # Singleton sync client for ML/Legacy use
    db_layer.sync_client = MongoClient(settings.MONGODB_URI, **connection_params)
    db_layer.sync_db = db_layer.sync_client[settings.DATABASE_NAME]
    
    logger.info("MongoDB connection established", 
                db_name=settings.DATABASE_NAME, 
                pool_size=50)

async def close_mongo_connection():
    if db_layer.client:
        db_layer.client.close()
        db_layer.client = None
        db_layer.db = None

    if db_layer.sync_client:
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
        db_layer.sync_client = MongoClient(settings.MONGODB_URI)
        db_layer.sync_db = db_layer.sync_client[settings.DATABASE_NAME]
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
