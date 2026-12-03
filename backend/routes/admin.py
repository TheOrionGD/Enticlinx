from fastapi import APIRouter, Depends, HTTPException
from typing import List
from core.response import SuccessResponse
from core.roles import Role
from middleware.auth_middleware import require_permission
from models.user import UserCreateRequest
from models.workflow import WorkflowStatus
from services.user_service import get_all_users, create_user, update_user_role
from services.audit_service import get_audit_logs
from database.mongodb import get_async_db
from pydantic import BaseModel

router = APIRouter(tags=["Admin"])


class UpdateRoleRequest(BaseModel):
    email: str
    role: str


@router.get("/users", response_model=SuccessResponse[List[dict]])
async def list_users(user: dict = Depends(require_permission("roles.administer"))):
    users = await get_all_users()
    return SuccessResponse(data=users, message="Users retrieved")


@router.post("/users", response_model=SuccessResponse[dict])
async def add_user(request: UserCreateRequest, user: dict = Depends(require_permission("users.create"))):
    user_data = await create_user(request.model_dump())
    return SuccessResponse(data=user_data, message="User created")


@router.put("/users/role", response_model=SuccessResponse[dict])
async def assign_role(request: UpdateRoleRequest, user: dict = Depends(require_permission("roles.administer"))):
    if request.role not in [r.value for r in Role]:
        raise HTTPException(status_code=400, detail=f"Invalid role: {request.role}")
    success = await update_user_role(request.email, request.role, user.get("email", "admin"))
    if not success:
        raise HTTPException(status_code=404, detail="User not found or role unchanged")
    return SuccessResponse(data={"email": request.email, "role": request.role}, message="Role updated")


@router.delete("/users/{email}", response_model=SuccessResponse[dict])
async def delete_user(email: str, user: dict = Depends(require_permission("users.delete"))):
    db = await get_async_db()
    result = await db.users.delete_one({"email": email})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return SuccessResponse(data={"email": email}, message="User deleted")


@router.get("/logs", response_model=SuccessResponse[List[dict]])
async def get_logs(
    limit: int = 50,
    skip: int = 0,
    role_filter: str = "all",
    user: dict = Depends(require_permission("audit.view_all"))
):
    logs = await get_audit_logs(limit=limit, skip=skip, role_filter=role_filter)
    return SuccessResponse(data=logs, message="Audit logs retrieved")


@router.get("/health", response_model=SuccessResponse[dict])
async def system_health(user: dict = Depends(require_permission("system.manage"))):
    db = await get_async_db()
    try:
        await db.command("ping")
        db_status = "healthy"
    except Exception:
        db_status = "degraded"

    total_users = await db.users.count_documents({})
    total_notes = await db.notes.count_documents({})
    total_extractions = await db.extractions.count_documents({})
    # Pending reviews are those in SUBMITTED or REVIEWED state
    pending_reviews = await db.extractions.count_documents({
        "audit_status": {"$in": [WorkflowStatus.DOCTOR_REVIEW, WorkflowStatus.AI_PROCESSED]}
    })

    return SuccessResponse(data={
        "database": db_status,
        "api": "healthy",
        "ml_engine": "active",
        "total_users": total_users,
        "total_notes": total_notes,
        "total_extractions": total_extractions,
        "pending_reviews": pending_reviews,
    }, message="System health retrieved")
