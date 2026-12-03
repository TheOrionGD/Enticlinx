import structlog
from database.mongodb import get_async_db
from core.config import settings

logger = structlog.get_logger()

# Bump this string whenever the CSV source or ENTITY_KEYWORD_PATTERNS change.
# Startup seeding is skipped when the stored version already matches.
CLINICAL_METADATA_VERSION = "v2.0.0"

REQUIRED_COLLECTIONS = [
    "users",
    "notes",
    "extractions",
    "icd_codes",
    "departments",
    "constants",
    "jobs",
    "audit_logs",
    "llm_cache",
    "chats",
    "clinical_metadata"
]

DEFAULT_ROLES = {
    "ADMIN": "admin",
    "DOCTOR": "doctor",
    "NURSE": "nurse",
    "STAFF": "staff",
    "CLINICIAN": "doctor",
    "AUDITOR": "auditor",
    "CSER": "staff"
}

DEFAULT_ENTITY_COLORS = {
    "PROBLEM": "text-red-700 bg-red-50 border-red-100",
    "SYMPTOM": "text-gold-dark bg-gold-light/50 border-gold-medium/20",
    "MEDICATION": "text-silver-dark bg-silver-light border-silver-medium/30",
    "PROCEDURE": "text-gold-medium bg-gold-light/30 border-gold-medium/20",
    "ANATOMY": "text-text-secondary bg-silver-light border-silver-medium/20"
}

DEFAULT_DEPARTMENTS = [
    {"name": "Cardiology", "code": "CARD", "is_active": True},
    {"name": "Neurology", "code": "NEUR", "is_active": True},
    {"name": "Oncology", "code": "ONCO", "is_active": True},
    {"name": "Emergency", "code": "EMER", "is_active": True},
    {"name": "General Practice", "code": "GENP", "is_active": True}
]

async def validate_and_seed_collections() -> bool:
    """
    Validates that required collections exist and seeds default data.
    Enforces system integrity by checking role consistency.
    """
    try:
        db = await get_async_db()
        
        # ── System Integrity: Role Consistency Check ──────────────────
        from core.roles import Role
        enum_roles = {r.value for r in Role}
        default_roles_set = set(DEFAULT_ROLES.values())
        
        if not default_roles_set.issubset(enum_roles):
            missing = default_roles_set - enum_roles
            logger.critical("SYSTEM_INTEGRITY_VIOLATION: Roles in DEFAULT_ROLES not in Role enum", missing=missing)
            return False

        # 1. Collection check
        existing_collections = await db.list_collection_names()
        
        for col in REQUIRED_COLLECTIONS:
            if col not in existing_collections:
                logger.info(f"Collection '{col}' does not exist. Creating...")
                await db.create_collection(col)
                logger.info(f"[SUCCESS] Collection '{col}' created")
        
        logger.info("[SUCCESS] All required collections are present")
        
        # 2. Seed data
        if not settings.IS_PRODUCTION:
            # Seed Constants
            constants_col = db["constants"]
            
            roles_doc = await constants_col.find_one({"key": "roles"})
            if not roles_doc:
                await constants_col.insert_one({"key": "roles", "value": DEFAULT_ROLES})
                logger.info("[SEED] Seeded 'roles' in constants collection")
            else:
                # Validate existing roles in DB against Enum
                db_roles = set(roles_doc.get("value", {}).values())
                if not db_roles.issubset(enum_roles):
                    logger.warning("DB_ROLE_MISMATCH: DB roles contain values not in Role enum", 
                                   extra=db_roles - enum_roles)
                
            colors_doc = await constants_col.find_one({"key": "entityColors"})
            if not colors_doc:
                await constants_col.insert_one({"key": "entityColors", "value": DEFAULT_ENTITY_COLORS})
                logger.info("[SEED] Seeded 'entityColors' in constants collection")
                
            # Seed Departments
            dept_col = db["departments"]
            dept_count = await dept_col.count_documents({})
            if dept_count == 0:
                await dept_col.insert_many(DEFAULT_DEPARTMENTS)
                logger.info("[SEED] Seeded default departments in departments collection")

            # Seed Clinical Metadata
            await _seed_clinical_metadata(db)

        return True
    except Exception as e:
        logger.error(f"Collection validation/seeding failed: {str(e)}")
        return False


def _build_icd_keyword_mappings() -> dict:
    """
    Build ICD keyword mappings from icd11_codes.csv.

    Each row produces one entry keyed by the lowercased, stripped title.
    The ICD code itself is also added as a direct-lookup key.
    Format: { keyword: [code, confidence, title] }
    """
    import csv
    import os

    csv_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "icd11_codes.csv")
    if not os.path.exists(csv_path):
        logger.warning("[SEED] icd11_codes.csv not found, falling back to empty keyword mappings", path=csv_path)
        return {}

    mappings: dict = {}
    skipped = 0
    with open(csv_path, encoding="utf-8-sig", newline="") as fh:
        for row in csv.DictReader(fh):
            code = (row.get("Code") or "").strip()
            title = (row.get("Title") or "").strip()
            if not code or not title:
                skipped += 1
                continue

            keyword = title.lower()

            # Title → code mapping (exact title as keyword, high confidence)
            if keyword not in mappings:
                mappings[keyword] = [code, 0.9, title]

            # ICD code itself as a direct-lookup keyword (e.g. "I10" → hypertension)
            code_key = code.lower()
            if code_key not in mappings:
                mappings[code_key] = [code, 1.0, title]

    logger.info(
        "[SEED] Built ICD keyword mappings from CSV",
        total=len(mappings),
        skipped=skipped,
        csv=csv_path,
    )
    return mappings


async def _seed_clinical_metadata(db) -> None:
    """Upserts ICD keyword mappings and entity patterns into clinical_metadata."""
    from pymongo import UpdateOne

    ICD_KEYWORD_MAPPINGS = _build_icd_keyword_mappings()

    ENTITY_KEYWORD_PATTERNS = {
        "MEDICATION": [
            r"\b(sertraline|fluoxetine|paroxetine|escitalopram|venlafaxine|bupropion)\b",
            r"\b(alprazolam|diazepam|lorazepam|clonazepam|temazepam|zolpidem)\b",
            r"\b(prednisone|methylprednisolone|dexamethasone|hydroxychloroquine)\b",
        ],
        "PROCEDURE": [
            r"\b(biopsy|surgery|resection|excision|amputation|drainage|transplant)\b",
            r"\b(endoscopy|colonoscopy|bronchoscopy|laparoscopy|arthroscopy)\b",
            r"\b(angiography|catheterization|stenting|angioplasty|bypass)\b",
            r"\b(mri|ct scan|x-ray|ultrasound|echocardiogram|ekg|eeg)\b",
            r"\b(dialysis|chemotherapy|radiation|immunotherapy|transfusion)\b",
            r"\b(intubation|ventilation|cpr|defibrillation|cardioversion)\b",
        ],
        "ANATOMY": [
            r"\b(heart|lung|liver|kidney|brain|spine|stomach|intestine|colon|rectum)\b",
            r"\b(pancreas|spleen|gallbladder|thyroid|adrenal|prostate|ovary|uterus)\b",
            r"\b(artery|vein|capillary|aorta|ventricle|atrium|valve|septum)\b",
            r"\b(neuron|synapse|cortex|hippocampus|amygdala|thalamus|hypothalamus)\b",
            r"\b(bronchus|alveoli|pleura|diaphragm|trachea|larynx|pharynx)\b",
        ],
    }

    col = db["clinical_metadata"]

    # ── Version gate ────────────────────────────────────────────────────────
    # Skip the bulk-write entirely when the stored schema version matches.
    # To force a re-seed, bump CLINICAL_METADATA_VERSION at the top of this file.
    version_doc = await col.find_one({"key": "_schema_version"})
    if version_doc and version_doc.get("version") == CLINICAL_METADATA_VERSION:
        logger.info(
            "[SEED] Clinical metadata up-to-date, skipping",
            version=CLINICAL_METADATA_VERSION,
        )
        return
    # ────────────────────────────────────────────────────────────────────────

    operations = [
        UpdateOne(
            {"key": "icd_keyword_mappings"},
            {"$set": {"key": "icd_keyword_mappings", "data": ICD_KEYWORD_MAPPINGS}},
            upsert=True,
        ),
        UpdateOne(
            {"key": "entity_keyword_patterns"},
            {"$set": {"key": "entity_keyword_patterns", "data": ENTITY_KEYWORD_PATTERNS}},
            upsert=True,
        ),
        UpdateOne(
            {"key": "_schema_version"},
            {"$set": {"key": "_schema_version", "version": CLINICAL_METADATA_VERSION}},
            upsert=True,
        ),
    ]
    result = await col.bulk_write(operations)
    logger.info(
        "[SEED] Clinical metadata seeded",
        version=CLINICAL_METADATA_VERSION,
        upserted=result.upserted_count,
        modified=result.modified_count,
    )
