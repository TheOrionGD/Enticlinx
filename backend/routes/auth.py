from fastapi import APIRouter, Depends, HTTPException, Request
from datetime import datetime, timezone
import structlog
from core.response import SuccessResponse
from core.roles import Role
from core.security import verify_token
from database.mongodb import get_db
from models.user import UserResponse, SyncUserRequest
from middleware.auth_middleware import get_current_user

logger = structlog.get_logger(__name__)

router = APIRouter(tags=["Auth"])

@router.get("/me", response_model=SuccessResponse[UserResponse])
async def get_me(current_user: dict = Depends(get_current_user)):
    if not current_user:
        raise HTTPException(status_code=401, detail="User not found")
    
    from core.roles import validate_role
    logger.info("Fetching /auth/me", user_id=str(current_user.get("_id", "unknown")), email=current_user.get("email"), uid=current_user.get("uid"))
    
    # Strict role validation - no fallback
    if "role" not in current_user or not current_user["role"]:
        logger.error("User role missing in database", user_id=str(current_user.get("_id", "unknown")))
        raise HTTPException(status_code=400, detail="User role missing")
    
    user_role = validate_role(current_user["role"])
    
    # Safe field mapping
    user_id = str(current_user.get("_id") or current_user.get("id", "unknown"))
    user_uid = current_user.get("uid", "")
    user_email = current_user.get("email", "")
    created_at_str = current_user.get("created_at")
    if created_at_str:
        created_at = datetime.fromisoformat(created_at_str.replace('Z', '+00:00'))
    else:
        created_at = datetime.now(timezone.utc)

    user_resp = UserResponse(
        id=user_id,
        uid=user_uid,
        email=user_email,
        role=user_role,
        created_at=created_at
    )
    logger.info("User profile returned", email=user_email, role=str(user_role))
    return SuccessResponse(data=user_resp, message="Current user fetched successfully")

@router.post("/seed-demo-users", response_model=SuccessResponse[dict])
async def verify_and_seed_endpoint():
    import sys
    import os
    # Add root folder so seed_and_verify can be imported
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    from seed_and_verify import verify_and_seed
    try:
        results = await verify_and_seed()
        return SuccessResponse(data=results, message="Database verified and demo users seeded successfully")
    except Exception as e:
        logger.error("Verify and seed failed", error=str(e))
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/sync-user", response_model=SuccessResponse[dict])
async def sync_user(request: Request, sync_data: SyncUserRequest):
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing or invalid authorization header")
    
    token = auth_header.split(" ")[1]
    decoded_token = await verify_token(token)
    
    if not decoded_token:
        raise HTTPException(status_code=401, detail="Invalid Firebase token")
        
    if decoded_token.get("uid") != sync_data.uid:
        raise HTTPException(status_code=403, detail="UID mismatch between token and request body")
        
    db = get_db()
    if db is None:
        raise HTTPException(status_code=500, detail="Database connection not available")
        
    from core.roles import validate_role
    
    # Validate role before storing
    try:
        validated_role = validate_role(sync_data.role)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Invalid role: {sync_data.role}")
    
    now = datetime.now(timezone.utc)
    
    update_doc = {
        "$set": {
            "email": sync_data.email,
            "uid": sync_data.uid,
            "role": str(validated_role),
            "name": sync_data.name,
            "last_login": now
        },
        "$setOnInsert": {
            "created_at": now
        }
    }
    
    try:
        result = await db.users.update_one(
            {"uid": sync_data.uid},
            update_doc,
            upsert=True
        )
        
        if result.upserted_id:
            logger.info("New user created in MongoDB via sync", email=sync_data.email, uid=sync_data.uid)
            message = "User created successfully"
        else:
            logger.info("Existing user updated in MongoDB via sync", email=sync_data.email, uid=sync_data.uid)
            message = "User updated successfully"
            
        return SuccessResponse(data={"email": sync_data.email, "uid": sync_data.uid}, message=message)
    except Exception as e:
        logger.error("Failed to sync user to MongoDB", error=str(e))
        raise HTTPException(status_code=500, detail="Database operation failed")

