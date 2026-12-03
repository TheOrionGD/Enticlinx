from typing import Dict, Any, Optional
from database.mongodb import get_async_db

async def get_system_settings() -> Dict[str, Any]:
    """Get global platform settings from MongoDB."""
    db = await get_async_db()
    settings = await db.settings.find_one({"key": "global_config"}, {"_id": 0})
    
    if not settings:
        # Default settings if none found
        return {
            "key": "global_config",
            "platform_name": "Enticlinx",
            "support_email": "support@enticlinx.com",
            "enable_icd_suggestions": True,
            "auto_approval_threshold": 98,
            "escalate_icd_conflicts": True,
            "escalate_low_frequency": True,
            "require_double_signoff": False
        }
    return settings

async def update_system_settings(settings: Dict[str, Any]) -> bool:
    """Update global platform settings in MongoDB."""
    db = await get_async_db()
    # Ensure mandatory fields are present
    settings["key"] = "global_config"
    
    result = await db.settings.update_one(
        {"key": "global_config"},
        {"$set": settings},
        upsert=True
    )
    return result.acknowledged
