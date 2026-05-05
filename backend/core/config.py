"""
Centralized application settings for EntityEase (Production Ready)

- Works seamlessly with Docker + Local
- Validates critical environment variables
- Prevents silent misconfigurations
"""

import os
from pydantic import computed_field, model_validator, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
import structlog

logger = structlog.get_logger()


class Settings(BaseSettings):
    # ── MongoDB ────────────────────────────────────────────────────────────────
    MONGODB_URI: str = "mongodb://localhost:27017"
    DATABASE_NAME: str = "entityease"
    HF_TOKEN: str = ""

    # ── Gemini AI ──────────────────────────────────────────────────────────────
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-1.5-flash-latest"
    GEMINI_FALLBACK_MODEL: str = "gemini-1.5-flash-latest"

    # ── Groq AI ───────────────────────────────────────────────────────────────
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.3-70b-versatile"

    # ── Redis ──────────────────────────────────────────────────────────────────
    REDIS_HOST: str = "localhost"
    REDIS_PORT: int = 6379
    REDIS_PASSWORD: str = ""
    REDIS_URI: str = ""

    # ── Backend Config ─────────────────────────────────────────────────────────
    PORT: int = 6789
    NODE_ENV: str = "development"
    ALLOWED_ORIGINS: str = "http://localhost:4567,http://127.0.0.1:4567"

    # ──────────────────────────────────────────────────────────────────────────
    # Field Validators - Fail fast for critical configs
    # ──────────────────────────────────────────────────────────────────────────


    @field_validator("GEMINI_API_KEY", mode="before")
    @classmethod
    def validate_gemini_api_key(cls, v: str) -> str:
        """GEMINI_API_KEY is required only in production."""
        if v is None or (isinstance(v, str) and not v.strip()):
            if os.getenv("VITE_NODE_ENV", "development") == "production":
                raise ValueError("GEMINI_API_KEY cannot be empty. Set VITE_GEMINI_API_KEY environment variable.")
            return ""
        return v

    @field_validator("GROQ_API_KEY", mode="before")
    @classmethod
    def validate_groq_api_key(cls, v: str) -> str:
        """GROQ_API_KEY is required only in production."""
        if v is None or (isinstance(v, str) and not v.strip()):
            if os.getenv("VITE_NODE_ENV", "development") == "production":
                raise ValueError("GROQ_API_KEY cannot be empty. Set VITE_GROQ_API_KEY environment variable.")
            return ""
        return v

    @field_validator("GROQ_MODEL", mode="before")
    @classmethod
    def normalize_groq_model(cls, v: str) -> str:
        """Normalize deprecated or aliased Groq model names to the canonical current model."""
        if v is None:
            return "llama-3.3-70b-versatile"
        if not isinstance(v, str):
            return v

        normalized = v.strip().lower()
        
        # Mapping decommissioned models to the new versatile standard
        replacements = {
            "llama3-70b-8192": "llama-3.3-70b-versatile",
            "llama3-8b-8192": "llama-3.3-70b-versatile",
            "llama-3.3-70b-8192": "llama-3.3-70b-versatile",
            "llama3-70b": "llama-3.3-70b-versatile",
        }

        if normalized in replacements:
            return replacements[normalized]

        return v

    # ── ML Service ─────────────────────────────────────────────────────────────
    ML_SERVICE_URL: str = ""
    ML_SERVICE_API_KEY: str = ""

    # ── Frontend ───────────────────────────────────────────────────────────────
    API_URL: str = "http://localhost:6789/api/v1"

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
            if not self.GROQ_API_KEY:
                raise RuntimeError("Missing required environment variable: GROQ_API_KEY")
            if not self.REDIS_PASSWORD:
                raise RuntimeError("Missing required environment variable: REDIS_PASSWORD")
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

    # Manual override for non-prefixed variables if needed
    @model_validator(mode="before")
    @classmethod
    def load_non_prefixed(cls, data: dict) -> dict:
        if "DATABASE_NAME" in data:
            data["DATABASE_NAME"] = data["DATABASE_NAME"]
        # Also check os.environ directly for critical non-VITE variables
        if not data.get("HF_TOKEN") and os.getenv("HF_TOKEN"):
            data["HF_TOKEN"] = os.getenv("HF_TOKEN")
        return data


# ── Singleton instance ─────────────────────────────────────────────────────────
settings = Settings()


# ── Groq Service Initialization ────────────────────────────────────────────────
# Initialized lazily via services.groq_service.get_groq_client_async()
