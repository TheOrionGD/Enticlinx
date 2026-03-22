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

    # notes indexes
    await db.notes.create_index("created_by")
    await db.notes.create_index("extraction_status")
    await db.notes.create_index("created_at")

    # extractions.note_id
    await db.extractions.create_index("note_id")

    # jobs indexes
    await db.jobs.create_index("job_id", unique=True)
    await db.jobs.create_index("status")
    await db.jobs.create_index("created_at")

    logger.info("Database indexes created successfully.")
