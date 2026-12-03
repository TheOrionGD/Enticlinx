from enum import Enum
import structlog

logger = structlog.get_logger(__name__)

class Role(str, Enum):
    ADMIN = "admin"
    DOCTOR = "doctor"
    NURSE = "nurse"
    AUDITOR = "auditor"
    CODER = "coder"
    STAFF = "staff"
    PATIENT = "patient"

SYSTEM_ACTOR_AI = "SYSTEM_AI"

# ── PERMISSION MATRIX ──────────────────────────────────────────────────────────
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
        "notes.view_all",
        "icd.validate"
    },
    Role.DOCTOR: {
        "notes.view",
        "results.view",
        "chat.use",
        "entity.review",
        "notes.approve",
        "notes.reject",
        "notes.submit",
        "icd.validate"
    },
    Role.NURSE: {
        "notes.submit",
        "notes.view",
        "patient.metadata.edit",
        "chat.use"
    },
    Role.AUDITOR: {
        "audit.view_all",
        "audit.review",
        "notes.view_all",
        "notes.finalize",
        "chat.use",
        "analytics.view"
    },
    Role.CODER: {
        "notes.view_all",
        "icd.assign"
    },
    Role.STAFF: {
        "audit.reports.view",
        "compliance.validate",
        "notes.view_all"
    },
    Role.PATIENT: {
        "notes.view_own",
        "results.view_own"
    }
}

# ── FINITE STATE MACHINE (FSM) ───────────────────────────────────────────────
# Nurse → AI Processing → Doctor Review → Auditor → Finalization
VALID_TRANSITIONS = {
    "CREATED": ["CREATED", "PROCESSING", "AI_PROCESSED"],
    "PROCESSING": ["PROCESSING", "AI_PROCESSED", "ERROR"],
    "AI_PROCESSED": ["AI_PROCESSED", "DOCTOR_REVIEW", "AUDIT"],
    "DOCTOR_REVIEW": ["DOCTOR_REVIEW", "AUDIT", "CREATED", "ERROR"], # AUDIT = Approved, CREATED = Rejected
    "AUDIT": ["AUDIT", "FINALIZED", "DOCTOR_REVIEW"], # Can be sent back for revision
    "ERROR": ["ERROR", "CREATED", "PROCESSING"],
    "FINALIZED": ["FINALIZED"]
}

# Role-based status ownership (who can transition TO this state)
WORKFLOW_OWNERS = {
    "CREATED": [Role.NURSE, Role.DOCTOR], # Nurse creates, Doctor can reject back here
    "PROCESSING": [Role.NURSE, Role.DOCTOR, SYSTEM_ACTOR_AI], 
    "AI_PROCESSED": [SYSTEM_ACTOR_AI],
    "DOCTOR_REVIEW": [Role.DOCTOR, SYSTEM_ACTOR_AI, Role.AUDITOR], # AI moves it here for Doctor, Auditor can reject back
    "AUDIT": [Role.DOCTOR], # Doctor moves it here for Auditor
    "ERROR": [SYSTEM_ACTOR_AI, Role.DOCTOR],
    "FINALIZED": [Role.AUDITOR]
}

# Owner for Error Recovery (Special case)
ERROR_RECOVERY_OWNER = Role.DOCTOR

# ── STATE-BASED EDIT RESTRICTIONS ──────────────────────────────────────────
# Which roles can edit clinical content in which status
EDIT_PERMISSIONS = {
    "CREATED": [Role.NURSE, Role.DOCTOR],
    "AI_PROCESSED": [], 
    "DOCTOR_REVIEW": [Role.DOCTOR],
    "AUDIT": [Role.AUDITOR],
    "FINALIZED": []
}

def can_edit_in_status(role: str, status: str) -> bool:
    """Check if a role can edit a note in its current status."""
    try:
        r = Role(role.lower())
        if r == Role.ADMIN: return False
        allowed_roles = EDIT_PERMISSIONS.get(status.upper(), [])
        return r in allowed_roles
    except Exception:
        return False

def can_transition(role: str, current_status: str, target_status: str, is_system: bool = False) -> bool:
    """Check if a role or system can perform a specific transition."""
    try:
        current_status = current_status.upper()
        target_status = target_status.upper()
        
        # 1. Check FSM validity (Applied to everyone for strictness)
        if target_status not in VALID_TRANSITIONS.get(current_status, []):
            logger.warning("Invalid FSM jump attempted", from_status=current_status, to_status=target_status)
            return False

        # 2. Check System Actor
        if is_system:
            owners = WORKFLOW_OWNERS.get(target_status)
            if isinstance(owners, list):
                return SYSTEM_ACTOR_AI in owners
            return owners == SYSTEM_ACTOR_AI

        # 3. Resolve Role and Admin Bypass
        r = Role(role.lower())
        if r == Role.ADMIN:
            return True

        # 4. Check Role Ownership
        owner_role = WORKFLOW_OWNERS.get(target_status)
        if isinstance(owner_role, list):
            return r in owner_role
        return r == owner_role
    except Exception:
        return False

def validate_role(role_name: str) -> Role:
    """Validate role string and return Role enum."""
    try:
        return Role(role_name.lower().strip())
    except ValueError:
        raise ValueError(f"Invalid role: {role_name}")

def is_valid_role(role_name: str) -> bool:
    """Check if role string is valid."""
    try:
        Role(role_name.lower().strip())
        return True
    except ValueError:
        return False

def has_permission(role_name: str, permission: str) -> bool:
    """Check if a role has a specific permission."""
    try:
        r = Role(role_name.lower().strip())
        return permission in PERMISSIONS.get(r, set())
    except ValueError:
        return False

def can_create_role(creator_role: str, target_role: str) -> bool:
    """Check if one role can create another based on hierarchy."""
    try:
        c = Role(creator_role.lower().strip())
        t = Role(target_role.lower().strip())
        
        # Admin can create anyone
        if c == Role.ADMIN:
            return True
        # Doctor can create anyone except Admin
        if c == Role.DOCTOR:
            return t != Role.ADMIN
        # Others cannot create users
        return False
    except ValueError:
        return False


