from enum import Enum
import structlog

logger = structlog.get_logger(__name__)

class Role(str, Enum):
    ADMIN = "admin"
    DOCTOR = "doctor"
    NURSE = "nurse"
    PATIENT = "patient"
    STAFF = "staff"
    AUDITOR = "auditor"

# ── PERMISSION MATRIX ──────────────────────────────────────────────────────────
# Format: role -> set of permissions
# Actions are namespaced: module.action
PERMISSIONS = {
    Role.ADMIN: {
        "system.manage",
        "roles.administer",
        "analytics.view",
        "compliance.manage",
        "users.create",
        "users.delete",
        "audit.view_all",
        "entity.review",
        "notes.view_all"
    },
    Role.DOCTOR: {
        "notes.submit",
        "notes.view",
        "results.view",
        "chat.use",
        "case.correct",
        "users.create"
    },
    Role.NURSE: {
        "notes.submit",
        "notes.view",
        "results.view",
        "chat.use"
    },
    Role.STAFF: {
        "audit.review",
        "compliance.validate",
        "audit.reports.view",
        "entity.review"
    },
    Role.AUDITOR: {
        "audit.view_all",
        "audit.review",
        "compliance.validate",
        "audit.reports.view",
        "entity.review",
        "notes.view_all"
    },
    Role.PATIENT: {
        "notes.view_own",
        "results.view_own"
    }
}

# ── CREATION HIERARCHY ────────────────────────────────────────────────────────
# ADMIN creates STAFF/DOCTOR/AUDITOR
# DOCTOR creates NURSE
# NURSE creates NOTHING
CREATION_HIERARCHY = {
    Role.ADMIN: {Role.STAFF, Role.DOCTOR, Role.AUDITOR, Role.PATIENT},
    Role.DOCTOR: {Role.NURSE},
    Role.NURSE: set(),
    Role.STAFF: set(),
    Role.AUDITOR: set(),
    Role.PATIENT: set()
}

# ── WORKFLOW STATE OWNERSHIP ──────────────────────────────────────────────────
# Mapping of workflow states to the roles that own them
# draft → doctor | submitted → nurse | reviewed → auditor
WORKFLOW_OWNERS = {
    "DRAFT": Role.DOCTOR,
    "SUBMITTED": Role.NURSE,
    "REVIEWED": Role.AUDITOR,
    "AUDITED": Role.STAFF,
    "APPROVED": Role.ADMIN
}

def is_valid_role(role_str: str) -> bool:
    """Validate if role_str is a valid Role enum value or name."""
    if not role_str:
        return False
    normalized = str(role_str).strip()
    if normalized.lower() in [r.value for r in Role]:
        return True
    if normalized.upper() in Role.__members__:
        return True
    return False

def validate_role(role_str: str) -> Role:
    """Validate and return Role enum, raise ValueError if invalid."""
    if not role_str:
        logger.error("Invalid role provided", role=role_str)
        raise ValueError(f"Invalid role: {role_str}. Must be one of {[r.value for r in Role]} or names {[r.name for r in Role]}")
    normalized = str(role_str).strip()
    if normalized.lower() in [r.value for r in Role]:
        return Role(normalized.lower())
    if normalized.upper() in Role.__members__:
        return Role[normalized.upper()]
    logger.error("Invalid role provided", role=role_str)
    raise ValueError(f"Invalid role: {role_str}. Must be one of {[r.value for r in Role]} or names {[r.name for r in Role]}")

def has_permission(role: str, permission: str) -> bool:
    """Check if a role has a specific permission."""
    try:
        r = Role(role.lower())
        # Admin bypasses all specific permission checks
        if r == Role.ADMIN:
            return True
        return permission in PERMISSIONS.get(r, set())
    except (ValueError, AttributeError):
        return False

def can_create_role(creator_role: str, target_role: str) -> bool:
    """Check if a creator can create a user with target_role."""
    try:
        c = Role(creator_role.lower())
        t = Role(target_role.lower())
        return t in CREATION_HIERARCHY.get(c, set())
    except (ValueError, AttributeError):
        return False
