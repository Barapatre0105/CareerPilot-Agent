from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class JobAlertCreate(BaseModel):
    """Input payload for creating a job alert subscription."""

    role: str = Field(..., min_length=1, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    min_score: int = Field(default=70, ge=0, le=100)
    is_active: bool = True

    @field_validator("role")
    @classmethod
    def _validate_role(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("role must not be empty")
        return cleaned

    @field_validator("location", mode="before")
    @classmethod
    def _clean_location(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = str(value).strip()
        return cleaned or None


class JobAlertUpdate(BaseModel):
    """Input payload for updating an existing job alert."""

    role: str | None = Field(default=None, min_length=1, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    min_score: int | None = Field(default=None, ge=0, le=100)
    is_active: bool | None = None

    @field_validator("role")
    @classmethod
    def _validate_role(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("role must not be empty")
        return cleaned

    @field_validator("location", mode="before")
    @classmethod
    def _clean_location(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = str(value).strip()
        return cleaned or None


class JobAlertOut(BaseModel):
    """Serialized job alert subscription."""

    id: int
    role: str
    location: str | None = None
    min_score: int = Field(..., ge=0, le=100)
    is_active: bool
    last_checked_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)
