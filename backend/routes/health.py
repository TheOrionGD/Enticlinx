from fastapi import APIRouter
from core.response import SuccessResponse

router = APIRouter()

@router.get("/health", response_model=SuccessResponse[dict])
async def health_check():
    return SuccessResponse(data={"status": "ok"}, message="System is healthy")
