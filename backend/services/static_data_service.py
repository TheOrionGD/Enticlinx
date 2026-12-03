from typing import Dict, List, Optional
from database.mongodb import get_async_db
from models.schemas import Constant, Department, ICDCode
from bson import ObjectId

async def get_constants(db) -> List[Dict]:
    """Fetch all system constants (roles, entity colors, etc.)"""
    cursor = db.constants.find({}, {"_id": 0})
    return await cursor.to_list(length=None)

async def get_constant_by_key(db, key: str) -> Optional[Dict]:
    """Get single constant by key"""
    return await db.constants.find_one({"key": key}, {"_id": 0})

async def get_active_departments(db) -> List[Dict]:
    """Get active departments for dashboards/charts"""
    cursor = db.departments.find({"is_active": True}, {"_id": 0}).sort("name", 1)
    return await cursor.to_list(length=None)

async def get_department_by_code(db, code: str) -> Optional[Dict]:
    """Get department by code"""
    return await db.departments.find_one({"code": code}, {"_id": 0})

async def search_icd_codes(db, query: str, limit: int = 50) -> List[Dict]:
    """Full-text search ICD codes"""
    pipeline = [
        {"$match": {
            "$text": {"$search": query},
            "code": {"$not": {"$regex": "^\\."}}  # Exclude subcodes for main results
        }},
        {"$project": {"score": {"$meta": "textScore"}, "_id": 0, "code": 1, "title": 1, "level": 1}},
        {"$sort": {"score": {"$meta": "textScore"}}},
        {"$limit": limit}
    ]
    return await db.icd_codes.aggregate(pipeline).to_list(length=None)

async def get_icd_code_by_code(db, code: str) -> Optional[Dict]:
    """Get exact ICD code"""
    return await db.icd_codes.find_one({"code": code}, {"_id": 0})

async def get_icd_children(db, parent_code: str) -> List[Dict]:
    """Get child codes for hierarchy"""
    cursor = db.icd_codes.find({"parent_code": parent_code}, {"_id": 0}).sort("code", 1)
    return await cursor.to_list(length=None)
