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

    # === NEW INDEXES FOR STATIC DATA MIGRATION ===
    # constants.key unique
    await db.constants.create_index("key", unique=True)

    # departments.name, code unique + active filter
    await db.departments.create_index("name", unique=True)
    await db.departments.create_index("code", unique=True)
    await db.departments.create_index("is_active")

    # icd_codes.code unique + compound for search
    await db.icd_codes.create_index("code", unique=True)
    await db.icd_codes.create_index("title", background=True)  # Text search
    await db.icd_codes.create_index("parent_code")
    await db.icd_codes.create_index("level")
    # Compound index for hierarchy traversal + search
    await db.icd_codes.create_index([("parent_code", 1), ("level", 1)])
    await db.icd_codes.create_index([("code", "text"), ("title", "text")])

    logger.info("Database indexes created successfully (incl. static data collections).")
