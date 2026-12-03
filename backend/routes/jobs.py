from fastapi import APIRouter, Depends, HTTPException
from core.response import SuccessResponse
from middleware.auth_middleware import get_current_user
from services.job_service import get_job_status

router = APIRouter(tags=["Jobs"])

@router.get("/{job_id}", response_model=SuccessResponse[dict])
async def get_job(job_id: str, user: dict = Depends(get_current_user)):
    job = await get_job_status(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return SuccessResponse(data=job, message="Job status retrieved")
