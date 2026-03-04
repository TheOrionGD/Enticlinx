import structlog
from database.mongodb import get_db

logger = structlog.get_logger()

async def create_indexes():
    db = get_db()
    if db is None:
        logger.error("Database connection not established. Cannot create indexes.")
        return

    logger.info("Creating database indexes...")
    
    # users.email unique
    await db.users.create_index("email", unique=True)
    
    # notes.created_by
    await db.notes.create_index("created_by")
    
    # extractions.note_id
    await db.extractions.create_index("note_id")
    
    logger.info("Database indexes created successfully.")
