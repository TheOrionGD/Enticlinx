"""
Production Health Check and Readiness Probe System

Provides comprehensive health checks, dependency validation, and service readiness status.
Used by Kubernetes probes, Docker healthchecks, and monitoring systems.
"""

import asyncio
import structlog
from datetime import datetime, timezone
from typing import Dict, Any, Optional
from enum import Enum

from core.config import settings
from database.mongodb import get_async_db

logger = structlog.get_logger()


class ServiceStatus(Enum):
    """Service health status"""
    HEALTHY = "healthy"
    DEGRADED = "degraded"
    UNHEALTHY = "unhealthy"
    UNKNOWN = "unknown"


class HealthCheckResult:
    """Result of a health check"""
    
    def __init__(self, name: str, status: ServiceStatus, details: str = "", latency_ms: float = 0.0):
        self.name = name
        self.status = status
        self.details = details
        self.latency_ms = latency_ms
        self.timestamp = datetime.now(timezone.utc).isoformat()
    
    def to_dict(self) -> Dict[str, Any]:
        return {
            "service": self.name,
            "status": self.status.value,
            "details": self.details,
            "latency_ms": self.latency_ms,
            "timestamp": self.timestamp,
        }


class ProductionHealthCheck:
    """Production-grade health check system"""
    
    def __init__(self):
        self.checks: Dict[str, HealthCheckResult] = {}
        self.last_check_time: Optional[datetime] = None
    
    async def check_mongodb(self) -> HealthCheckResult:
        """Check MongoDB connection and responsiveness"""
        start_time = datetime.now(timezone.utc)
        
        try:
            db = await get_async_db()
            if db is None:
                return HealthCheckResult(
                    "mongodb",
                    ServiceStatus.UNHEALTHY,
                    "Database connection unavailable"
                )
            
            # Test with a ping
            result = await db.command("ping")
            
            latency = (datetime.now(timezone.utc) - start_time).total_seconds() * 1000
            
            if result.get("ok") == 1:
                return HealthCheckResult(
                    "mongodb",
                    ServiceStatus.HEALTHY,
                    f"OK, {await db.list_collection_names()} collections",
                    latency
                )
            else:
                return HealthCheckResult(
                    "mongodb",
                    ServiceStatus.UNHEALTHY,
                    "Ping failed"
                )
        except Exception as e:
            latency = (datetime.now(timezone.utc) - start_time).total_seconds() * 1000
            return HealthCheckResult(
                "mongodb",
                ServiceStatus.UNHEALTHY,
                f"Error: {str(e)}",
                latency
            )
    
    async def check_redis(self) -> HealthCheckResult:
        """Check Redis connection"""
        start_time = datetime.now(timezone.utc)
        
        try:
            from core.security_hardening import redis_circuit_breaker
            import redis.asyncio as redis
            
            # Try to connect to Redis
            redis_url = settings.REDIS_URI or f"redis://:{settings.REDIS_PASSWORD}@{settings.REDIS_HOST}:{settings.REDIS_PORT}/0"
            
            try:
                r = redis.from_url(redis_url)
                ping = await r.ping()
                await r.close()
                
                latency = (datetime.now(timezone.utc) - start_time).total_seconds() * 1000
                
                if ping:
                    return HealthCheckResult(
                        "redis",
                        ServiceStatus.HEALTHY,
                        "OK",
                        latency
                    )
            except Exception as e:
                raise e
        
        except Exception as e:
            latency = (datetime.now(timezone.utc) - start_time).total_seconds() * 1000
            return HealthCheckResult(
                "redis",
                ServiceStatus.DEGRADED,
                f"Connection failed (optional service): {str(e)}",
                latency
            )
    
    
    async def check_gemini_api_key(self) -> HealthCheckResult:
        """Check if Gemini API key is configured"""
        if settings.GEMINI_API_KEY:
            return HealthCheckResult(
                "gemini_api_key",
                ServiceStatus.HEALTHY,
                "API key configured"
            )
        else:
            return HealthCheckResult(
                "gemini_api_key",
                ServiceStatus.DEGRADED,
                "API key not configured (AI features disabled)"
            )
    
    async def run_all_checks(self) -> Dict[str, Any]:
        """Run all health checks in parallel"""
        self.last_check_time = datetime.now(timezone.utc)
        
        results = await asyncio.gather(
            self.check_mongodb(),
            self.check_redis(),
            self.check_gemini_api_key(),
            return_exceptions=True
        )
        
        checks_data = {}
        overall_status = ServiceStatus.HEALTHY
        
        for result in results:
            if isinstance(result, Exception):
                logger.error("Health check error", error=str(result))
                continue
            
            checks_data[result.name] = result.to_dict()
            
            # Downgrade overall status if any critical check fails
            if result.status == ServiceStatus.UNHEALTHY:
                if result.name in ["mongodb"]:  # Critical services
                    overall_status = ServiceStatus.UNHEALTHY
                elif overall_status != ServiceStatus.UNHEALTHY:
                    overall_status = ServiceStatus.DEGRADED
            elif result.status == ServiceStatus.DEGRADED:
                if overall_status == ServiceStatus.HEALTHY:
                    overall_status = ServiceStatus.DEGRADED
        
        return {
            "status": overall_status.value,
            "timestamp": self.last_check_time.isoformat(),
            "checks": checks_data,
        }
    
    async def is_ready(self) -> bool:
        """Check if service is ready to serve traffic"""
        try:
            # Run quick checks
            db = await get_async_db()
            if db is None:
                logger.warning("Readiness check: Database not available")
                return False
            
            # Try a simple database operation
            await db.command("ping")
            return True
        except Exception as e:
            logger.error("Readiness check failed", error=str(e))
            return False
    
    async def is_live(self) -> bool:
        """Check if service is alive (very basic check)"""
        # This should be very fast and only check if the application is running
        try:
            # If we get here, the app is running
            return True
        except Exception:
            return False


# Global instance
_health_check = ProductionHealthCheck()


async def get_health_status() -> Dict[str, Any]:
    """Get current health status for all services"""
    return await _health_check.run_all_checks()


async def get_readiness_status() -> bool:
    """Get readiness status (for Kubernetes readinessProbe)"""
    return await _health_check.is_ready()


async def get_liveness_status() -> bool:
    """Get liveness status (for Kubernetes livenessProbe)"""
    return await _health_check.is_live()
