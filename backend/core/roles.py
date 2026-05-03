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
    CODER = "coder"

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
        "notes.submit",
        "notes.view",
        "results.view",
        "chat.use",
        "case.correct",
        "users.create",
        "icd.validate",
        "entity.review"
    },
    Role.NURSE: {
        "notes.submit",
        "notes.view",
        "results.view",
        "chat.use",
        "patient.metadata.edit"
    },
    Role.CODER: {
        "audit.view_all",
        "audit.review",
        "compliance.validate",
        "audit.reports.view",
        "entity.review",
        "notes.view_all",
        "chat.use",
        "icd.assign"
    },
    Role.AUDITOR: {
        "audit.view_all",
        "audit.review",
        "compliance.validate",
        "audit.reports.view",
        "entity.review",
        "notes.view_all",
        "chat.use"
    },
    Role.STAFF: {
        "audit.view_all",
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
# Strict transitions: current_status -> [list of next_statuses]
VALID_TRANSITIONS = {
    "DRAFT": ["SUBMITTED", "PROCESSING"],
    "SUBMITTED": ["PROCESSING", "ERROR"],
    "PROCESSING": ["REVIEWED", "ERROR"],
    "REVIEWED": ["AUDITED", "DRAFT"],
    "AUDITED": ["APPROVED", "REVIEWED"],
    "APPROVED": ["AUDITED"],
    "ERROR": ["DRAFT"]
}

# Role-based status ownership (who can transition TO this state)
WORKFLOW_OWNERS = {
    "DRAFT": [Role.CODER, Role.AUDITOR, Role.ADMIN], # Rejection paths
    "SUBMITTED": [Role.NURSE, Role.DOCTOR],
    "PROCESSING": [Role.NURSE, Role.DOCTOR, SYSTEM_ACTOR_AI], # Initiated by Human or AI
    "REVIEWED": SYSTEM_ACTOR_AI, # AI finishes and moves it here for the Doctor
    "AUDITED": Role.DOCTOR, # Doctor reviews and moves it here for the Coder
    "APPROVED": [Role.CODER, Role.AUDITOR], # Coder/Auditor finalizes and moves it here
    "ERROR": SYSTEM_ACTOR_AI
}

# Owner for Error Recovery (Special case)
ERROR_RECOVERY_OWNER = Role.DOCTOR

# ── STATE-BASED EDIT RESTRICTIONS ──────────────────────────────────────────
# Which roles can edit clinical content in which status
EDIT_PERMISSIONS = {
    "DRAFT": [Role.DOCTOR, Role.NURSE],
    "PROCESSING": [], 
    "REVIEWED": [Role.DOCTOR], # Doctor can fix AI mistakes before submitting for audit
    "AUDITED": [Role.CODER, Role.AUDITOR], # Coder can fix things during final review
    "APPROVED": [],
    "ERROR": [Role.DOCTOR]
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
        
        # 2. Check System Actor
        if is_system:
            return WORKFLOW_OWNERS.get(target_status) == SYSTEM_ACTOR_AI
            
        # 3. Check Role Ownership (Admin Bypass)
        r = Role(role.lower())
        if r == Role.ADMIN:
            # Admins can force transition to any human-managed state or REVIEWED
            return target_status in ["APPROVED", "REVIEWED", "AUDITED", "DRAFT", "PROCESSING"]

        # 1. Check FSM validity (Human roles must follow FSM)
        if target_status not in VALID_TRANSITIONS.get(current_status, []):
            return False

            
        # Special case: ERROR -> DRAFT is DOCTOR ONLY
        if current_status == "ERROR" and target_status == "DRAFT":
            return r == ERROR_RECOVERY_OWNER
            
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


