import structlog
import re
from typing import Tuple

logger = structlog.get_logger()

# Configurable max text size
MAX_NOTE_LENGTH = 10000
MAX_TITLE_LENGTH = 255


def validate_note_length(text: str) -> bool:
    if len(text) > MAX_NOTE_LENGTH:
        logger.warning("Note length exceeds maximum allowed limit", length=len(text))
        return False
    return True


def validate_and_sanitize_note_text(text: str, max_length: int = MAX_NOTE_LENGTH) -> Tuple[bool, str, str]:
    """
    Validate and sanitize note text
    
    Returns:
        (is_valid: bool, sanitized_text: str, error_message: str)
    """
    if not isinstance(text, str):
        return False, "", "Note text must be a string"
    
    # Check length before processing
    if len(text) > max_length:
        return False, "", f"Note text exceeds maximum length of {max_length} characters"
    
    if len(text.strip()) == 0:
        return False, "", "Note text cannot be empty"
    
    # Remove HTML tags
    sanitized = re.sub('<[^<]+?>', '', text)
    
    # Remove control characters except newline, tab, carriage return
    sanitized = ''.join(char for char in sanitized if ord(char) >= 32 or char in '\n\r\t')
    
    # Remove multiple consecutive newlines
    sanitized = re.sub('\n{3,}', '\n\n', sanitized)
    
    # Normalize whitespace (collapse multiple spaces)
    lines = [' '.join(line.split()) for line in sanitized.split('\n')]
    sanitized = '\n'.join(lines).strip()
    
    if not sanitized:
        return False, "", "Note text is empty after sanitization"
    
    return True, sanitized, ""


def validate_title(title: str, max_length: int = MAX_TITLE_LENGTH) -> Tuple[bool, str, str]:
    """Validate note title"""
    if not isinstance(title, str):
        return False, "", "Title must be a string"
    
    title = title.strip()
    
    if len(title) == 0:
        return False, "", "Title cannot be empty"
    
    if len(title) > max_length:
        return False, "", f"Title exceeds maximum length of {max_length} characters"
    
    # Remove HTML tags
    sanitized = re.sub('<[^<]+?>', '', title)
    
    if not sanitized:
        return False, "", "Title is empty after sanitization"
    
    return True, sanitized.strip(), ""


def validate_email(email: str) -> Tuple[bool, str]:
    """Validate email format"""
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    if re.match(pattern, email):
        return True, email.lower()
    return False, ""


def prevent_mongo_injection(value: str) -> str:
    """Prevent MongoDB injection attacks"""
    # Remove $ and . from start of keys
    if isinstance(value, str):
        if value.startswith('$') or value.startswith('.'):
            return value.lstrip('$.')
    return value
