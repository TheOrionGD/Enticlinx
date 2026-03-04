import structlog

logger = structlog.get_logger()

# Configurable max text size
MAX_NOTE_LENGTH = 10000

def validate_note_length(text: str) -> bool:
    if len(text) > MAX_NOTE_LENGTH:
        logger.warning("Note length exceeds maximum allowed limit", length=len(text))
        return False
    return True
