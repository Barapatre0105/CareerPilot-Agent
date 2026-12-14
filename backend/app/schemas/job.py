from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


class NormalizedJob(BaseModel):
    """Canonical job representation normalized across external job API providers."""

    external_id: str = Field(..., min_length=1, max_length=255)
    source: str = Field(..., min_length=1, max_length=64)
    title: str = Field(..., min_length=1, max_length=255)
    company: str = Field(..., min_length=1, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    description: str = ""
    salary_text: str | None = Field(default=None, max_length=255)
    apply_url: str = Field(..., min_length=1, max_length=1024)
    posted_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class JobSearchRequest(BaseModel):
    """Input filters for searching live job listings."""

    role: str = Field(..., min_length=1, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    remote: bool = False
    experience: str | None = Field(default=None, max_length=64)

    @field_validator("role")
    @classmethod
    def _validate_role(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("role must not be empty")
        return cleaned

    @field_validator("location", "experience", mode="before")
    @classmethod
    def _clean_optional_str(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = str(value).strip()
        return cleaned or None


class JobResult(NormalizedJob):
    """Job listing enriched with match score, skill gap details, and optional note."""

    id: int | None = None
    match_score: float | None = Field(default=None, ge=0, le=100)
    matched_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    note: str | None = None
    is_saved: bool = False


class JobOut(NormalizedJob):
    """Persisted job record returned from the database."""

    id: int
    fetched_at: datetime


class JobSearchResponse(BaseModel):
    """Response payload for live job search requests."""

    jobs: list[JobResult] = Field(default_factory=list)
    total: int = 0
    cached: bool = False
    message: str | None = None


class JobMatchRequest(BaseModel):
    """Input payload for matching one or more jobs against a user's resume."""

    job_ids: list[int] = Field(..., min_length=1)
    resume_id: int | None = Field(default=None, ge=1)

    @field_validator("job_ids")
    @classmethod
    def _validate_job_ids(cls, values: list[int]) -> list[int]:
        if any(job_id < 1 for job_id in values):
            raise ValueError("job_ids must contain positive integers")
        # Preserve order while removing duplicates.
        return list(dict.fromkeys(values))


class JobMatchOut(BaseModel):
    """Stored match score and skill gap between a resume and a job."""

    id: int | None = None
    job_id: int
    resume_id: int
    match_score: float | None = Field(default=None, ge=0, le=100)
    matched_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    note: str | None = None
    created_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class SaveJobRequest(BaseModel):
    """Input payload for saving or unsaving a job."""

    job_id: int = Field(..., ge=1)


class SavedJobOut(BaseModel):
    """Serialized saved job record with nested job details."""

    id: int
    job_id: int
    saved_at: datetime
    job: JobOut | None = None

    model_config = ConfigDict(from_attributes=True)
