from motor.motor_asyncio import AsyncIOMotorClient, AsyncIOMotorDatabase
import structlog

from core.config import settings

logger = structlog.get_logger()

class MongoDB:
    client: AsyncIOMotorClient | None = None
    db: AsyncIOMotorDatabase | None = None

db_layer = MongoDB()

async def connect_to_mongo():
    logger.info("Connecting to MongoDB...")
    db_layer.client = AsyncIOMotorClient(settings.MONGODB_URI)
    db_layer.db = db_layer.client[settings.DATABASE_NAME]
    logger.info("Connected to MongoDB.")

async def close_mongo_connection():
    logger.info("Closing MongoDB connection...")
    if db_layer.client:
        db_layer.client.close()
    logger.info("MongoDB connection closed.")

def get_db():
    """Synchronous database access (legacy). Prefer get_database() for async operations."""
    return db_layer.db

async def get_database() -> AsyncIOMotorDatabase:
    """Async database access - returns the database instance."""
    if db_layer.db is None:
        raise RuntimeError("Database not connected. Call connect_to_mongo() first.")
    return db_layer.db
