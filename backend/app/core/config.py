from pathlib import Path
from typing import Literal

from pydantic import AliasChoices, Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Resolve backend/.env so settings load consistently regardless of working directory.
_BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Application settings loaded from environment variables and the .env file."""

    # Required core credentials (accept both CareerPilot and legacy env var names).
    DATABASE_URL: str = Field(
        ...,
        validation_alias=AliasChoices("DB_URL", "DATABASE_URL"),
    )
    SECRET_KEY: str = Field(
        ...,
        validation_alias=AliasChoices("JWT_SECRET", "SECRET_KEY"),
    )
    GOOGLE_API_KEY: str = Field(
        ...,
        validation_alias=AliasChoices("GEMINI_API_KEY", "GOOGLE_API_KEY"),
    )

    # Auth & LLM configuration.
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    GEMINI_MODEL: str = "gemini-2.5-flash"
    EMBEDDING_MODEL: str = "text-embedding-004"
    TAVILY_API_KEY: str = ""
    CHROMA_PATH: str = "./chroma_data"
    MAX_AGENT_STEPS: int = 6
    MAX_UPLOAD_MB: int = 10

    # CareerPilot job search, resume, and alert configuration.
    JOB_API_PROVIDER: Literal["adzuna", "jsearch"] = "adzuna"
    ADZUNA_APP_ID: str = ""
    ADZUNA_APP_KEY: str = ""
    ADZUNA_COUNTRY: str = "in"
    JSEARCH_API_KEY: str = ""
    JOB_SEARCH_CACHE_MINUTES: int = Field(default=30, ge=1)
    ALERT_CHECK_INTERVAL_HOURS: int = Field(default=6, ge=1)
    MATCH_NOTIFY_THRESHOLD: int = Field(default=70, ge=0, le=100)
    MAX_RESUME_MB: int = Field(default=5, ge=1)

    FRONTEND_URL: str = "http://localhost:5173"

    model_config = SettingsConfigDict(
        env_file=(str(_BACKEND_DIR / ".env"), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        populate_by_name=True,
    )

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def _normalize_database_url(cls, value: str) -> str:
        """Ensure bare Postgres URLs use psycopg2 rather than SQLAlchemy 2.1's psycopg3 default."""
        if not isinstance(value, str):
            return value
        url = value.strip()
        if url.startswith("postgres://"):
            return "postgresql+psycopg2://" + url[len("postgres://") :]
        if url.startswith("postgresql://"):
            return "postgresql+psycopg2://" + url[len("postgresql://") :]
        return url

    @field_validator("JOB_API_PROVIDER", mode="before")
    @classmethod
    def _normalize_job_provider(cls, value: str) -> str:
        if isinstance(value, str):
            return value.strip().lower()
        return value

    @model_validator(mode="after")
    def _validate_required_keys(self) -> "Settings":
        required = {
            "DB_URL / DATABASE_URL": self.DATABASE_URL,
            "JWT_SECRET / SECRET_KEY": self.SECRET_KEY,
            "GEMINI_API_KEY / GOOGLE_API_KEY": self.GOOGLE_API_KEY,
            "GEMINI_MODEL": self.GEMINI_MODEL,
            "EMBEDDING_MODEL": self.EMBEDDING_MODEL,
        }
        missing = [name for name, val in required.items() if not val or not val.strip()]
        if missing:
            raise ValueError(
                f"Missing required environment variable(s): {', '.join(missing)}"
            )
        return self

    @property
    def DB_URL(self) -> str:
        """Expose DATABASE_URL under the CareerPilot DB_URL name."""
        return self.DATABASE_URL

    @property
    def JWT_SECRET(self) -> str:
        """Expose SECRET_KEY under the CareerPilot JWT_SECRET name."""
        return self.SECRET_KEY

    @property
    def GEMINI_API_KEY(self) -> str:
        """Expose GOOGLE_API_KEY under the CareerPilot GEMINI_API_KEY name."""
        return self.GOOGLE_API_KEY


settings = Settings()
