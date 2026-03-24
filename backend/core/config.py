"""
Centralized application settings for EntityEase (Production Ready)

- Works seamlessly with Docker + Local
- Validates critical environment variables
- Prevents silent misconfigurations
"""

from pydantic import computed_field, model_validator, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
import structlog

logger = structlog.get_logger()


class Settings(BaseSettings):
    # ── MongoDB ────────────────────────────────────────────────────────────────
    MONGODB_URI: str = "mongodb://localhost:27017"
    DATABASE_NAME: str = "entityease"

    # ── Gemini AI ──────────────────────────────────────────────────────────────
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-flash-lite-latest"
    GEMINI_FALLBACK_MODEL: str = "gemini-flash-lite-latest"

    # ── Redis ──────────────────────────────────────────────────────────────────
    REDIS_HOST: str = "redis"
    REDIS_PORT: int = 6379
    REDIS_PASSWORD: str = ""
    REDIS_URI: str = ""

    # ── Firebase Admin ─────────────────────────────────────────────────────────
    FIREBASE_CLIENT_EMAIL: str = ""
    FIREBASE_PRIVATE_KEY: str = ""
    GOOGLE_APPLICATION_CREDENTIALS: str = "./serviceAccountKey.json"

    # ── Firebase Config ────────────────────────────────────────────────────────
    FIREBASE_PROJECT_ID: str = ""
    FIREBASE_API_KEY: str = ""
    FIREBASE_AUTH_DOMAIN: str = ""
    FIREBASE_STORAGE_BUCKET: str = ""
    FIREBASE_MESSAGING_SENDER_ID: str = ""
    FIREBASE_APP_ID: str = ""

    # ── Backend Config ─────────────────────────────────────────────────────────
    PORT: int = 8000
    NODE_ENV: str = "development"
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    # ── JWT ────────────────────────────────────────────────────────────────────
    JWT_SECRET: str = ""

    # ──────────────────────────────────────────────────────────────────────────
    # Field Validators - Fail fast for critical configs
    # ──────────────────────────────────────────────────────────────────────────

    @field_validator("JWT_SECRET", mode="before")
    @classmethod
    def validate_jwt_secret(cls, v: str) -> str:
        """JWT_SECRET cannot be empty - fail fast at startup."""
        if v is None or (isinstance(v, str) and not v.strip()):
            raise ValueError("JWT_SECRET cannot be empty. Set VITE_JWT_SECRET environment variable.")
        return v

    @field_validator("GEMINI_API_KEY", mode="before")
    @classmethod
    def validate_gemini_api_key(cls, v: str) -> str:
        """GEMINI_API_KEY cannot be empty - fail fast at startup."""
        if v is None or (isinstance(v, str) and not v.strip()):
            raise ValueError("GEMINI_API_KEY cannot be empty. Set VITE_GEMINI_API_KEY environment variable.")
        return v

    # ── ML Service ─────────────────────────────────────────────────────────────
    ML_SERVICE_URL: str = ""
    ML_SERVICE_API_KEY: str = ""

    # ── Frontend ───────────────────────────────────────────────────────────────
    API_URL: str = "http://localhost:8000/api"

    # ── Internal ───────────────────────────────────────────────────────────────
    API_PREFIX: str = "/api/v1"
    
    # ── Extraction Settings ────────────────────────────────────────────────────
    CONFIDENCE_THRESHOLD: float = 0.75
    EXTRACTION_MAX_INPUT_LENGTH: int = 10000

    # ──────────────────────────────────────────────────────────────────────────
    # Validators
    # ──────────────────────────────────────────────────────────────────────────

    @model_validator(mode="after")
    def validate_and_build(self) -> "Settings":
        """Validate critical configs and build missing URIs"""

        # Validate critical configs
        if not self.MONGODB_URI:
            raise ValueError("MONGODB_URI is required")

        if not self.JWT_SECRET:
            raise ValueError("JWT_SECRET is required")

        # Build Redis URI with password
        if not self.REDIS_URI:
            if self.REDIS_PASSWORD:
                self.REDIS_URI = f"redis://:{self.REDIS_PASSWORD}@{self.REDIS_HOST}:{self.REDIS_PORT}/0"
            else:
                self.REDIS_URI = f"redis://{self.REDIS_HOST}:{self.REDIS_PORT}/0"

        # Validate environment - HARD FAILURES in production
        if self.NODE_ENV == "production":
            if not self.GEMINI_API_KEY:
                raise RuntimeError("Missing required environment variable: GEMINI_API_KEY")
            if not self.REDIS_PASSWORD:
                raise RuntimeError("Missing required environment variable: REDIS_PASSWORD")
            if not self.FIREBASE_PROJECT_ID:
                raise RuntimeError("Missing required environment variable: FIREBASE_PROJECT_ID")
            if not self.JWT_SECRET:
                raise RuntimeError("Missing required environment variable: JWT_SECRET")
            # Grafana password validation for consistency with other secrets
            if not getattr(self, 'GRAFANA_PASSWORD', None):
                raise RuntimeError("Missing required environment variable: GRAFANA_PASSWORD")

        return self

    @field_validator("NODE_ENV")
    @classmethod
    def validate_env(cls, v: str) -> str:
        allowed = {"development", "production", "test"}
        if v not in allowed:
            raise ValueError(f"NODE_ENV must be one of {allowed}")
        return v

    # ──────────────────────────────────────────────────────────────────────────
    # Computed Fields
    # ──────────────────────────────────────────────────────────────────────────

    @computed_field  # type: ignore
    @property
    def CORS_ORIGINS(self) -> list[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]

    @computed_field  # type: ignore
    @property
    def FIREBASE_PRIVATE_KEY_PARSED(self) -> str:
        return self.FIREBASE_PRIVATE_KEY.replace("\\n", "\n")

    @computed_field  # type: ignore
    @property
    def IS_PRODUCTION(self) -> bool:
        return self.NODE_ENV == "production"

    @computed_field  # type: ignore
    @property
    def IS_DEVELOPMENT(self) -> bool:
        return self.NODE_ENV == "development"

    # ──────────────────────────────────────────────────────────────────────────
    # Pydantic Config
    # ──────────────────────────────────────────────────────────────────────────

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        env_prefix="VITE_",
        extra="ignore",
    )


# ── Singleton instance ─────────────────────────────────────────────────────────
settings = Settings()


# ── Gemini Service Initialization ──────────────────────────────────────────────

def initialize_gemini():
    """
    Initialize Gemini service at startup.
    
    This is called during app startup to pre-initialize the service.
    In production, missing GEMINI_API_KEY is a hard failure.
    """
    if not settings.GEMINI_API_KEY:
        if settings.IS_PRODUCTION:
            raise RuntimeError("Missing required environment variable: GEMINI_API_KEY")
        logger.warning("Gemini API key not configured, AI features will be limited")
        return None
    
    try:
        from services.gemini_service import GeminiClient
        client = GeminiClient(settings.GEMINI_API_KEY)
        if client.is_available:
            logger.info(
                "Gemini service initialized",
                primary_model=settings.GEMINI_MODEL
            )
            return client
        else:
            if settings.IS_PRODUCTION:
                raise RuntimeError("Gemini client initialization failed - service unavailable")
            logger.warning("Gemini client not available")
            return None
    except Exception as e:
        if settings.IS_PRODUCTION:
            raise RuntimeError(f"Failed to initialize Gemini service: {e}")
        logger.warning(f"Failed to initialize Gemini service: {e}")
        return None


# Initialize Gemini lazily on first access
_gemini_client = None

def get_gemini():
    """Get or create Gemini client."""
    global _gemini_client
    if _gemini_client is None and settings.GEMINI_API_KEY:
        _gemini_client = initialize_gemini()
    return _gemini_client
