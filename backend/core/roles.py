from enum import Enum
import structlog

logger = structlog.get_logger(__name__)

class Role(str, Enum):
    ADMIN = "admin"
    CLINICIAN = "clinician"
    AUDITOR = "auditor"
    USER = "user"

def is_valid_role(role_str: str) -> bool:
    """Validate if role_str is a valid Role enum value."""
    return role_str in [r.value for r in Role]

def validate_role(role_str: str) -> Role:
    """Validate and return Role enum, raise ValueError if invalid."""
    if not is_valid_role(role_str):
        logger.error("Invalid role provided", role=role_str)
        raise ValueError(f"Invalid role: {role_str}. Must be one of {[r.value for r in Role]}")
    return Role(role_str)
