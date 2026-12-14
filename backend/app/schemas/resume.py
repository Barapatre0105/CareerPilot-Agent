from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator


def clean_string_list(values: list[str]) -> list[str]:
    """Strip whitespace, drop blanks, and deduplicate preserving order."""
    seen: set[str] = set()
    cleaned: list[str] = []
    for item in values:
        text = str(item).strip()
        if not text:
            continue
        key = text.lower()
        if key not in seen:
            seen.add(key)
            cleaned.append(text)
    return cleaned


class ParsedEducationItem(BaseModel):
    """Parsed education item extracted from a resume for user review."""

    education_level: str = "Graduation"
    degree: str = ""
    specialization: str | None = None
    institution: str = ""
    start_year: int | None = None
    end_year: int | None = None


class ParsedExperienceItem(BaseModel):
    """Parsed employment item extracted from a resume for user review."""

    company_name: str = ""
    job_title: str = ""
    employment_type: str = "Full-time"
    location: str | None = None
    description: str | None = None


class ParsedResumeData(BaseModel):
    """Structured information extracted from an uploaded resume."""

    name: str | None = None
    email: str | None = None
    phone: str | None = None
    skills: list[str] = Field(default_factory=list)
    experience_years: float | None = None
    education: list[ParsedEducationItem] = Field(default_factory=list)
    experience: list[ParsedExperienceItem] = Field(default_factory=list)


class ApplyParsedResumeRequest(BaseModel):
    """User-reviewed and edited resume parsed fields to save into the profile."""

    name: str | None = Field(default=None, max_length=150)
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=30)
    skills: list[str] = Field(default_factory=list)
    experience_years: float | None = Field(default=None, ge=0, le=60)
    education: list[ParsedEducationItem] = Field(default_factory=list)
    experience: list[ParsedExperienceItem] = Field(default_factory=list)
    overwrite_existing: bool = False

    @field_validator("skills")
    @classmethod
    def _clean_skills(cls, values: list[str]) -> list[str]:
        return clean_string_list(values)


class SkillsUpdate(BaseModel):
    """Payload for updating extracted resume skills."""

    skills: list[str] = Field(default_factory=list)

    @field_validator("skills")
    @classmethod
    def _validate_skills(cls, values: list[str]) -> list[str]:
        return clean_string_list(values)


class ResumeOut(BaseModel):
    """Public serialized representation of a user's uploaded resume."""

    id: int
    filename: str
    file_size: int | None = None
    content_type: str | None = None
    extracted_text: str = ""
    skills: list[str] = Field(default_factory=list)
    experience_years: float | None = None
    parsed_data: dict[str, Any] | None = None
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
