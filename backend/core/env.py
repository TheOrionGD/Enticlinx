"""
Centralized environment variable validation for EntityEase backend.

Call validate_env() at application startup (e.g. inside the FastAPI startup
event) to catch missing or empty critical variables early and fail fast.

SECURITY: Sensitive variable values are never logged here.
"""
import structlog

from core.config import settings

logger = structlog.get_logger()

# ── Variable categories ────────────────────────────────────────────────────────

# Application will not start correctly without these.
_CRITICAL: dict[str, str] = {
    "VITE_MONGODB_URI": settings.MONGODB_URI,
}

# Application works in degraded mode without these; warnings are logged.
_RECOMMENDED: dict[str, str] = {
    "VITE_GEMINI_API_KEY": settings.GEMINI_API_KEY,
    "VITE_REDIS_URI": settings.REDIS_URI,
    "VITE_JWT_SECRET": settings.JWT_SECRET,
}

# Values for these variables are NEVER written to logs.
SENSITIVE_VARS: frozenset[str] = frozenset(
    {
        "VITE_GEMINI_API_KEY",
        "VITE_FIREBASE_PRIVATE_KEY",
        "VITE_JWT_SECRET",
        "VITE_ML_SERVICE_API_KEY",
    }
)


# ── Public API ─────────────────────────────────────────────────────────────────


def validate_env() -> None:
    """
    Validate critical and recommended environment variables at startup.

    Raises:
        EnvironmentError: If any critical variable is missing or empty.
    """
    missing_critical = [name for name, value in _CRITICAL.items() if not value]
    if missing_critical:
        raise EnvironmentError(
            f"Missing critical environment variable(s): {', '.join(missing_critical)}. "
            "Ensure your .env file is present and correctly populated."
        )

    missing_recommended = [
        name for name, value in _RECOMMENDED.items() if not value
    ]
    if missing_recommended:
        logger.warning(
            "Missing recommended environment variables — some features may be unavailable",
            variables=missing_recommended,
        )

    logger.info("Environment validation passed.")
