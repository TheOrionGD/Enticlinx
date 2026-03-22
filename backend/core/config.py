"""
Centralized application settings for EntityEase (Production Ready)

- Supports Docker + Local seamlessly
- Validates critical environment variables
- Prevents silent misconfigurations
"""

from pydantic import computed_field, model_validator, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # ── MongoDB ────────────────────────────────────────────────────────────────
    MONGODB_URI: str
    DATABASE_NAME: str = "entityease"

    # ── Gemini AI ──────────────────────────────────────────────────────────────
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-flash-latest"
    GEMINI_FALLBACK_MODEL: str = "gemini-2.5-flash"

    # ── Redis ──────────────────────────────────────────────────────────────────
    REDIS_HOST: str = "redis"  # ✅ Docker-friendly default
    REDIS_PORT: int = 6379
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
    PORT: int = 8000  # ✅ aligned with Docker
    NODE_ENV: str = "development"
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://localhost:3000"

    # ── JWT ────────────────────────────────────────────────────────────────────
    JWT_SECRET: str

    # ── ML Service ─────────────────────────────────────────────────────────────
    ML_SERVICE_URL: str = ""
    ML_SERVICE_API_KEY: str = ""

    # ── Frontend ───────────────────────────────────────────────────────────────
    API_URL: str = "http://localhost:8000/api"

    # ── Internal ───────────────────────────────────────────────────────────────
    API_PREFIX: str = "/api/v1"

    # ──────────────────────────────────────────────────────────────────────────
    # Validators
    # ──────────────────────────────────────────────────────────────────────────

    @model_validator(mode="after")
    def validate_and_build(self) -> "Settings":
        """Build missing URIs and validate critical configs"""

        # ✅ MongoDB must exist
        if not self.MONGODB_URI:
            raise ValueError("❌ MONGODB_URI is required")

        # ✅ JWT must exist
        if not self.JWT_SECRET:
            raise ValueError("❌ JWT_SECRET is required for authentication")

        # ✅ Build Redis URI if missing
        if not self.REDIS_URI:
            self.REDIS_URI = f"redis://{self.REDIS_HOST}:{self.REDIS_PORT}/0"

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

    # ──────────────────────────────────────────────────────────────────────────
    # Pydantic Config
    # ──────────────────────────────────────────────────────────────────────────

    model_config = SettingsConfigDict(
        env_file=(".env", "../.env"),
        env_file_encoding="utf-8",
        env_prefix="VITE_",
        extra="ignore",
    )


# Singleton instance
settings = Settings()