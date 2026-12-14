from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.application import ApplicationStatus
from app.schemas.job import JobOut


class ApplicationCreate(BaseModel):
    """Input payload for creating a job application record."""

    job_id: int = Field(..., ge=1)
    status: ApplicationStatus = ApplicationStatus.SAVED
    notes: str | None = Field(default=None, max_length=4000)
    applied_at: datetime | None = None

    @field_validator("status", mode="before")
    @classmethod
    def _normalize_status(cls, value: ApplicationStatus | str) -> ApplicationStatus | str:
        if isinstance(value, str):
            return value.strip().lower()
        return value


class ApplicationUpdate(BaseModel):
    """Input payload for updating application status, notes, or applied date."""

    status: ApplicationStatus | None = None
    notes: str | None = Field(default=None, max_length=4000)
    applied_at: datetime | None = None

    @field_validator("status", mode="before")
    @classmethod
    def _normalize_status(cls, value: ApplicationStatus | str | None) -> ApplicationStatus | str | None:
        if isinstance(value, str):
            return value.strip().lower()
        return value


class ApplicationOut(BaseModel):
    """Serialized tracked application record."""

    id: int
    job_id: int
    status: ApplicationStatus
    notes: str | None = None
    applied_at: datetime | None = None
    updated_at: datetime
    job: JobOut | None = None

    model_config = ConfigDict(from_attributes=True)
