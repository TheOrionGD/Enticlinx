from datetime import datetime, timezone
import structlog
from database.mongodb import get_db

logger = structlog.get_logger()

async def log_audit_event(event_type: str, user_email: str, details: dict = None):
    db = get_db()
    if details is None:
        details = {}
        
    audit_record = {
        "event_type": event_type,
        "user_email": user_email,
        "details": details,
        "timestamp": datetime.now(timezone.utc)
    }
    
    try:
        await db.audit_logs.insert_one(audit_record)
    except Exception as e:
        logger.error("Failed to log audit event", error=str(e), event_type=event_type)
