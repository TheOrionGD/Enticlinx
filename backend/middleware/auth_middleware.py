from fastapi import Request, Depends
from core.security import verify_token
from core.exceptions import UnauthorizedException, ForbiddenException
from core.roles import Role
from database.mongodb import get_db

async def get_current_user(request: Request):
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise UnauthorizedException("Missing or invalid authorization header")
        
    token = auth_header.split(" ")[1]
    decoded_token = await verify_token(token)
    
    if not decoded_token:
        raise UnauthorizedException("Invalid Firebase token")
        
    uid = decoded_token.get("uid")
    if not uid:
        raise UnauthorizedException("Token does not contain uid")
        
    db = get_db()
    if db is None:
        from core.exceptions import HTTPException
        raise HTTPException(status_code=503, detail="Database unavailable")
        
    user = await db.users.find_one({"uid": uid})
    if not user:
        raise UnauthorizedException("User not found in database")
        
    from core.roles import validate_role
    try:
        validate_role(user["role"])
    except ValueError:
        raise UnauthorizedException("Invalid user role")
    
    from utils.logger import logger
    logger.info(f"User authenticated", uid=uid, role=user["role"])
    
    request.state.user = user
    return user

def require_role(required_role: Role):
    async def role_checker(user: dict = Depends(get_current_user)):
        if user.get("role") != required_role.value and user.get("role") != Role.ADMIN.value:
            raise ForbiddenException(f"Require role: {required_role.value}")
        return user
    return role_checker
