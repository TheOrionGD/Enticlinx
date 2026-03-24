from fastapi import Request, Depends
from core.security import verify_token
from core.exceptions import UnauthorizedException, ForbiddenException
from core.roles import Role
from database.mongodb import get_db
from datetime import datetime, timezone
from utils.logger import logger

# Re-export WebSocket auth utilities for backward compatibility
from middleware.websocket_auth import (
    WebSocketAuthError as _WebSocketAuthError,
    WebSocketCloseCode,
    authenticate_websocket,
    check_role_permission,
)

# Keep original WebSocketAuthError for compatibility
class WebSocketAuthError(_WebSocketAuthError):
    """
    Custom exception for WebSocket authentication failures.
    
    DEPRECATED: Use middleware.websocket_auth.WebSocketAuthError instead.
    This class is kept for backward compatibility.
    """
    def __init__(self, code: int, message: str, details: str = None):
        # Convert int to WebSocketCloseCode if possible
        try:
            close_code = WebSocketCloseCode(code)
        except ValueError:
            close_code = WebSocketCloseCode.INTERNAL_ERROR
        super().__init__(code=close_code, message=message, details=details)


async def get_current_user(request: Request):
    """
    Extract and validate the current user from the request's Authorization header.
    
    Expected header format: "Bearer <firebase_id_token>"
    
    Raises:
        UnauthorizedException: If token is missing, invalid, or expired
    """
    auth_header = request.headers.get("Authorization")
    if not auth_header:
        raise UnauthorizedException(
            "Missing authorization header. Please provide 'Authorization: Bearer <token>' header."
        )
    
    if not auth_header.startswith("Bearer "):
        raise UnauthorizedException(
            "Invalid authorization header format. Expected 'Bearer <token>'."
        )
    
    token = auth_header.split(" ")[1]
    
    if not token:
        raise UnauthorizedException("Empty token provided.")
    
    decoded_token = await verify_token(token)
    
    if not decoded_token:
        raise UnauthorizedException(
            "Invalid or expired Firebase token. Please re-authenticate."
        )
    
    # Check token expiration explicitly
    exp_timestamp = decoded_token.get("exp")
    if exp_timestamp:
        current_time = datetime.now(timezone.utc).timestamp()
        if current_time > exp_timestamp:
            raise UnauthorizedException(
                "Token has expired. Please re-authenticate."
            )
    
    uid = decoded_token.get("uid")
    if not uid:
        raise UnauthorizedException(
            "Token does not contain user identifier (uid)."
        )
    
    db = get_db()
    if db is None:
        from fastapi import HTTPException
        raise HTTPException(
            status_code=503, 
            detail="Database unavailable. Please try again later."
        )
    
    user = await db.users.find_one({"uid": uid})
    if not user:
        raise UnauthorizedException(
            "User not found. Please contact support if you believe this is an error."
        )
    
    from core.roles import validate_role
    try:
        validate_role(user["role"])
    except ValueError:
        raise UnauthorizedException(
            f"Invalid user role '{user.get('role')}'. Please contact support."
        )
    
    from utils.logger import logger
    logger.info("User authenticated successfully", uid=uid, role=user["role"])
    
    request.state.user = user
    return user


def require_role(required_role: Role):
    """
    Dependency factory that creates a role-checker for route protection.
    
    Args:
        required_role: The Role enum value required to access the endpoint.
        
    Returns:
        A FastAPI dependency that validates the user's role.
        
    Example:
        @router.get("/admin-only")
        async def admin_endpoint(user: dict = Depends(require_role(Role.ADMIN))):
            return {"message": "Admin access granted"}
    """
    async def role_checker(user: dict = Depends(get_current_user)):
        user_role = user.get("role")
        # Admin role has universal access
        if user_role == Role.ADMIN.value:
            return user
        
        if user_role != required_role.value:
            raise ForbiddenException(
                f"Access denied. Required role: {required_role.value}. "
                f"Current role: {user_role}."
            )
        return user
    return role_checker


def require_any_role(*roles: Role):
    """
    Dependency factory that creates a role-checker allowing any of the specified roles.
    
    Args:
        *roles: Variable number of Role enum values allowed to access the endpoint.
        
    Returns:
        A FastAPI dependency that validates the user has at least one of the required roles.
        
    Example:
        @router.get("/clinician-or-auditor")
        async def restricted_endpoint(
            user: dict = Depends(require_any_role(Role.CLINICIAN, Role.AUDITOR))
        ):
            return {"message": "Access granted"}
    """
    async def role_checker(user: dict = Depends(get_current_user)):
        user_role = user.get("role")
        # Admin role has universal access
        if user_role == Role.ADMIN.value:
            return user
        
        allowed_roles = [r.value for r in roles]
        if user_role not in allowed_roles:
            raise ForbiddenException(
                f"Access denied. Required roles: {allowed_roles}. "
                f"Current role: {user_role}."
            )
        return user
    return role_checker


# ── WebSocket Authentication ──────────────────────────────────────────────────

# DEPRECATED: These functions are kept for backward compatibility.
# Use middleware.websocket_auth instead for new code.

async def get_current_user_websocket(token: str) -> dict:
    """
    Authenticate a user from a WebSocket query parameter token.
    
    DEPRECATED: Use middleware.websocket_auth.authenticate_websocket instead.
    This function is kept for backward compatibility.
    
    Args:
        token: The Firebase ID token passed via ?token= query parameter
        
    Returns:
        The authenticated user document from the database
        
    Raises:
        WebSocketAuthError: If any validation fails (with appropriate close code)
    """
    # Import here to avoid circular imports
    from middleware.websocket_auth import authenticate_websocket, WebSocketCloseCode
    
    # Create a mock websocket object for the new function
    class MockWebSocket:
        def __init__(self, token):
            self.query_params = {"token": token}
            self.client = type('obj', (object,), {'host': 'unknown'})()
            self.url = type('obj', (object,), {'path': '/ws'})()
    
    mock_ws = MockWebSocket(token)
    
    try:
        return await authenticate_websocket(mock_ws, token)
    except WebSocketAuthError:
        raise
    except Exception as e:
        logger.error("Unexpected error in deprecated get_current_user_websocket", error=str(e))
        raise WebSocketAuthError(
            code=4002,
            message="Authentication failed",
            details=str(e)
        )


def check_ws_role_permission(user: dict, required_role: str) -> bool:
    """
    Check if a user has permission to access a specific WebSocket channel.
    
    Admin users have universal access. Other users must match the required role exactly.
    
    Args:
        user: The authenticated user document
        required_role: The role required for the WebSocket channel (e.g., "clinician")
        
    Returns:
        True if user has permission, False otherwise
    """
    user_role = user.get("role")
    
    # Admin has universal access
    if user_role == Role.ADMIN.value:
        return True
    
    # Exact role match required
    return user_role == required_role
