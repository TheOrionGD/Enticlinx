from motor.motor_asyncio import AsyncIOMotorClient
import structlog

from core.config import settings

logger = structlog.get_logger()

class MongoDB:
    client: AsyncIOMotorClient | None = None
    db = None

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
    return db_layer.db
