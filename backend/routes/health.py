from fastapi import APIRouter
from core.response import SuccessResponse
from database.mongodb import get_db
from core.config import settings
import redis.asyncio as redis
from worker.celery_app import celery_app
import google.generativeai as genai

router = APIRouter()

@router.get("/health", response_model=SuccessResponse[dict])
async def health_check():
    health_status = {
        "status": "unhealthy",
        "services": {
            "mongo": "unhealthy",
            "redis": "unhealthy",
            "gemini": "unhealthy",
            "celery": "unhealthy"
        }
    }
    
    # Check Mongo
    try:
        db = get_db()
        if db is not None:
            await db.command("ping")
            health_status["services"]["mongo"] = "healthy"
    except Exception:
        pass
        
    # Check Redis
    try:
        redis_client = redis.from_url(settings.REDIS_URI)
        await redis_client.ping()
        health_status["services"]["redis"] = "healthy"
        await redis_client.aclose()
    except Exception:
        pass
        
    # Check Gemini
    try:
        genai.configure(api_key=settings.GEMINI_API_KEY)
        # Getting a model info is a lightweight API call to verify auth
        genai.get_model('models/gemini-1.5-pro')
        health_status["services"]["gemini"] = "healthy"
    except Exception:
        pass
        
    # Check Celery
    try:
        ping_res = celery_app.control.ping(timeout=0.5)
        if ping_res:
             health_status["services"]["celery"] = "healthy"
    except Exception:
        pass
        
    if all(v == "healthy" for v in health_status["services"].values()):
        health_status["status"] = "healthy"
        
    return SuccessResponse(data=health_status, message="System health checked")
