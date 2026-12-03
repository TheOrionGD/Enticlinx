import asyncio
import structlog
from datetime import datetime, timezone
from bson import ObjectId
import random

from database.mongodb import connect_to_mongo, get_async_db, close_mongo_connection
from core.roles import Role
from database.validate_collections import REQUIRED_COLLECTIONS, DEFAULT_DEPARTMENTS

logger = structlog.get_logger(__name__)

USERS_TO_SEED = [
    {"username": "godfrey_admin", "email": "godfrey.admin@enticlinx.dev", "password": "Godfrey@123", "role": "admin"},
    {"username": "gangash_doctor", "email": "gangash.doctor@enticlinx.dev", "password": "Gangash@123", "role": "doctor"},
    {"username": "serena_nurse", "email": "serena.nurse@enticlinx.dev", "password": "Serena@123", "role": "nurse"},
    {"username": "luffy_patient", "email": "luffy.patient@enticlinx.dev", "password": "Luffy@123", "role": "patient"},
    {"username": "staff_user", "email": "staff@enticlinx.dev", "password": "Staff@123", "role": "staff"},
    {"username": "charan_auditor", "email": "charan.auditor@enticlinx.dev", "password": "Charan@123", "role": "auditor"}
]

async def seed_database():
    """Main seeding function."""
    await connect_to_mongo()
    db = await get_async_db()
    
    logger.info("Starting database seeding process...")
    
    # 1. Create/Ensure Collections
    existing_collections = await db.list_collection_names()
    for col in REQUIRED_COLLECTIONS:
        if col not in existing_collections:
            await db.create_collection(col)
            logger.info(f"Created collection: {col}")

    # 2. Seed Users
    logger.info("Seeding users...")
    for user_def in USERS_TO_SEED:
        user_data = {
            "username": user_def["username"],
            "email": user_def["email"],
            "password_hash": user_def["password"], # Plain text as requested
            "role": user_def["role"],
            "status": "active",
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc)
        }
        await db.users.update_one(
            {"email": user_def["email"]},
            {"$set": user_data},
            upsert=True
        )
    logger.info(f"Seeded {len(USERS_TO_SEED)} users")

    # 3. Seed Departments (at least 20)
    logger.info("Seeding departments...")
    depts = list(DEFAULT_DEPARTMENTS)
    while len(depts) < 20:
        i = len(depts)
        depts.append({"name": f"Dept {i}", "code": f"D{i}", "is_active": True})
    
    await db.departments.delete_many({})
    await db.departments.insert_many(depts)
    logger.info("Seeded 20 departments")

    # 4. Seed ICD Codes (at least 20)
    # Note: ICD codes are usually seeded from CSV, but we'll ensure at least 20 exist.
    icd_count = await db.icd_codes.count_documents({})
    if icd_count < 20:
        logger.info("Seeding sample ICD codes...")
        sample_icds = [
            {"code": f"A{i:02}", "title": f"Condition {i}", "description": f"Description for condition {i}"}
            for i in range(20)
        ]
        await db.icd_codes.insert_many(sample_icds)
        logger.info("Seeded 20 sample ICD codes")

    # 5. Seed Notes (at least 20)
    logger.info("Seeding notes...")
    doctor = await db.users.find_one({"role": "doctor"})
    doctor_id = str(doctor["_id"]) if doctor else "system"
    
    notes = [
        {
            "content": f"Sample clinical note {i}. Patient presents with various symptoms.",
            "user_id": doctor_id,
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc)
        }
        for i in range(20)
    ]
    await db.notes.delete_many({})
    await db.notes.insert_many(notes)
    logger.info("Seeded 20 notes")

    # 6. Seed Extractions (at least 20)
    logger.info("Seeding extractions...")
    extractions = [
        {
            "note_id": str(ObjectId()),
            "user_id": doctor_id,
            "entities": [{"text": "symptom", "label": "SYMPTOM", "start": 0, "end": 7}],
            "audit_status": "SUBMITTED",
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc)
        }
        for i in range(20)
    ]
    await db.extractions.delete_many({})
    await db.extractions.insert_many(extractions)
    logger.info("Seeded 20 extractions")

    # 7. Seed Jobs (at least 20)
    logger.info("Seeding jobs...")
    from models.job import JobStatus
    jobs = [
        {
            "job_id": f"job_{ObjectId()}",
            "note_id": str(ObjectId()),
            "user_id": doctor_id,
            "status": JobStatus.COMPLETED,
            "created_at": datetime.now(timezone.utc),
            "updated_at": datetime.now(timezone.utc)
        }
        for i in range(20)
    ]
    await db.jobs.delete_many({})
    await db.jobs.insert_many(jobs)
    logger.info("Seeded 20 jobs")

    # 8. Seed Audit Logs (at least 20)
    logger.info("Seeding audit logs...")
    logs = [
        {
            "event": "SYSTEM_SEED",
            "user": "system",
            "details": {"item": i},
            "timestamp": datetime.now(timezone.utc)
        }
        for i in range(20)
    ]
    await db.audit_logs.delete_many({})
    await db.audit_logs.insert_many(logs)
    logger.info("Seeded 20 audit logs")

    logger.info("Seeding process completed successfully!")
    await close_mongo_connection()

if __name__ == "__main__":
    asyncio.run(seed_database())
