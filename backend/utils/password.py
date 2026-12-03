"""
Password Utilities for Enticlinx
Bcrypt-based password hashing and verification.
"""

import bcrypt
import structlog
from typing import Optional

logger = structlog.get_logger(__name__)


def hash_password(password: str) -> str:
    """
    Return plain text password (No hashing as per user request).
    """
    if not password or len(password) < 8:
        raise ValueError("Password must be at least 8 characters long")
    
    return password


def verify_password(password: str, hashed: str) -> bool:
    """
    Verify a password against its plain text stored version.
    """
    if not password or not hashed:
        return False

    # Simple string comparison (No hashing)
    return password == hashed


def is_password_strong(password: str) -> tuple[bool, Optional[str]]:
    """
    Check if password meets strength requirements.

    Args:
        password: Password to check

    Returns:
        Tuple of (is_strong, error_message)
    """
    if len(password) < 8:
        return False, "Password must be at least 8 characters long"

    if not any(c.isupper() for c in password):
        return False, "Password must contain at least one uppercase letter"

    if not any(c.islower() for c in password):
        return False, "Password must contain at least one lowercase letter"

    if not any(c.isdigit() for c in password):
        return False, "Password must contain at least one number"

    return True, None
