import datetime as dt
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.resume import ResumeOut, clean_string_list


def _clean_optional_str(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = str(value).strip()
    return cleaned or None


class ProfileUpdate(BaseModel):
    """Input payload for creating or updating the user's career profile (legacy-compatible)."""

    skills: list[str] = Field(default_factory=list)
    experience_years: float | None = Field(default=None, ge=0, le=60)
    preferred_location: str | None = Field(default=None, max_length=255)
    preferred_roles: list[str] = Field(default_factory=list)

    @field_validator("skills", "preferred_roles")
    @classmethod
    def _validate_lists(cls, values: list[str]) -> list[str]:
        return clean_string_list(values)

    @field_validator("preferred_location", mode="before")
    @classmethod
    def _clean_location(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)


class ProfileOut(BaseModel):
    """Serialized user career profile (legacy-compatible)."""

    id: int | None = None
    user_id: int
    skills: list[str] = Field(default_factory=list)
    experience_years: float | None = None
    preferred_location: str | None = None
    preferred_roles: list[str] = Field(default_factory=list)
    headline: str | None = None
    profile_summary: str | None = None
    visibility: str = "public"
    employment_status: str | None = None
    profile_photo_url: str | None = None
    updated_at: dt.datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class ProfileMeUpdate(BaseModel):
    """Payload for updating core profile fields on /api/profile/me."""

    headline: str | None = Field(default=None, max_length=250)
    profile_summary: str | None = Field(default=None, max_length=1000)
    visibility: Literal["public", "private"] | None = None
    employment_status: Literal["employed", "unemployed", "fresher"] | None = None
    experience_years: float | None = Field(default=None, ge=0, le=60)
    preferred_location: str | None = Field(default=None, max_length=255)
    preferred_roles: list[str] | None = None
    skills: list[str] | None = None

    @field_validator("headline", "profile_summary", "preferred_location", mode="before")
    @classmethod
    def _clean_strings(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)

    @field_validator("visibility", "employment_status", mode="before")
    @classmethod
    def _normalize_enums(cls, value: str | None) -> str | None:
        cleaned = _clean_optional_str(value)
        return cleaned.lower() if cleaned else None

    @field_validator("skills", "preferred_roles")
    @classmethod
    def _clean_lists(cls, values: list[str] | None) -> list[str] | None:
        if values is None:
            return None
        return clean_string_list(values)


class CompletionSectionOut(BaseModel):
    """Status and weight of a single profile completion section."""

    key: str
    label: str
    weight: int
    earned: int
    completed: bool
    suggestion: str | None = None


class ProfileCompletionOut(BaseModel):
    """Dynamic profile completion breakdown."""

    percentage: int
    completed_sections: list[str]
    pending_sections: list[str]
    suggestions: list[str]
    sections: list[CompletionSectionOut]
    last_updated: dt.datetime | None = None


class SkillCreate(BaseModel):
    """Add one or more key skills."""

    name: str | None = Field(default=None, max_length=100)
    skills: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _ensure_at_least_one(self) -> "SkillCreate":
        items = list(self.skills)
        if self.name and self.name.strip():
            items.insert(0, self.name.strip())
        cleaned = clean_string_list(items)
        if not cleaned:
            raise ValueError("Provide at least one skill name.")
        self.skills = cleaned
        return self


class SkillUpdate(BaseModel):
    """Rename an existing key skill."""

    name: str = Field(..., min_length=1, max_length=100)

    @field_validator("name")
    @classmethod
    def _strip_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Skill name cannot be blank.")
        return cleaned


class SkillOut(BaseModel):
    """Serialized profile key skill."""

    id: int
    user_id: int
    name: str
    normalized_name: str
    created_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class EmploymentBase(BaseModel):
    company_name: str = Field(..., min_length=1, max_length=255)
    job_title: str = Field(..., min_length=1, max_length=255)
    employment_type: Literal["Full-time", "Part-time", "Internship", "Contract"] = "Full-time"
    joining_date: dt.date | None = None
    leaving_date: dt.date | None = None
    is_current: bool = False
    location: str | None = Field(default=None, max_length=255)
    description: str | None = Field(default=None, max_length=3000)
    skills_used: list[str] = Field(default_factory=list)

    @field_validator("company_name", "job_title")
    @classmethod
    def _req_str(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("location", "description", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)

    @field_validator("skills_used")
    @classmethod
    def _clean_skills(cls, values: list[str]) -> list[str]:
        return clean_string_list(values)

    @model_validator(mode="after")
    def _validate_dates(self) -> "EmploymentBase":
        if self.is_current:
            self.leaving_date = None
        if self.joining_date and self.leaving_date and self.leaving_date < self.joining_date:
            raise ValueError("Leaving dt.date cannot be earlier than joining dt.date.")
        return self


class EmploymentCreate(EmploymentBase):
    pass


class EmploymentUpdate(EmploymentBase):
    pass


class EmploymentOut(EmploymentBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class EducationBase(BaseModel):
    education_level: str = Field(..., min_length=1, max_length=100)
    degree: str = Field(..., min_length=1, max_length=255)
    specialization: str | None = Field(default=None, max_length=255)
    institution: str = Field(..., min_length=1, max_length=255)
    location: str | None = Field(default=None, max_length=255)
    start_year: int | None = Field(default=None, ge=1950, le=2100)
    end_year: int | None = Field(default=None, ge=1950, le=2100)
    grading_system: str | None = Field(default=None, max_length=50)
    score: str | None = Field(default=None, max_length=50)
    is_pursuing: bool = False

    @field_validator("education_level", "degree", "institution")
    @classmethod
    def _req_str(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("specialization", "location", "grading_system", "score", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)

    @model_validator(mode="after")
    def _validate_years(self) -> "EducationBase":
        if self.start_year and self.end_year and self.end_year < self.start_year:
            raise ValueError("Completion year cannot be earlier than start year.")
        return self


class EducationCreate(EducationBase):
    pass


class EducationUpdate(EducationBase):
    pass


class EducationOut(EducationBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class ITSkillBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    version: str | None = Field(default=None, max_length=50)
    last_used_year: int | None = Field(default=None, ge=1980, le=2100)
    experience_years: int = Field(default=0, ge=0, le=60)
    experience_months: int = Field(default=0, ge=0, le=11)
    proficiency: Literal["Beginner", "Intermediate", "Advanced"] = "Intermediate"

    @field_validator("name")
    @classmethod
    def _req_str(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Technology name cannot be blank.")
        return cleaned

    @field_validator("version", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)


class ITSkillCreate(ITSkillBase):
    pass


class ITSkillUpdate(ITSkillBase):
    pass


class ITSkillOut(ITSkillBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class ProjectBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    description: str | None = Field(default=None, max_length=3000)
    role: str | None = Field(default=None, max_length=150)
    technologies: list[str] = Field(default_factory=list)
    start_date: dt.date | None = None
    end_date: dt.date | None = None
    is_current: bool = False
    project_url: str | None = Field(default=None, max_length=512)
    project_type: Literal["Academic", "Personal", "Professional"] = "Personal"

    @field_validator("title")
    @classmethod
    def _req_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Project title cannot be blank.")
        return cleaned

    @field_validator("description", "role", "project_url", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)

    @field_validator("technologies")
    @classmethod
    def _clean_tech(cls, values: list[str]) -> list[str]:
        return clean_string_list(values)

    @model_validator(mode="after")
    def _validate_dates(self) -> "ProjectBase":
        if self.is_current:
            self.end_date = None
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("Project end dt.date cannot be earlier than start dt.date.")
        return self


class ProjectCreate(ProjectBase):
    pass


class ProjectUpdate(ProjectBase):
    pass


class ProjectOut(ProjectBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class CertificationBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    issuing_organization: str = Field(..., min_length=1, max_length=255)
    issue_date: dt.date | None = None
    expiration_date: dt.date | None = None
    credential_id: str | None = Field(default=None, max_length=150)
    credential_url: str | None = Field(default=None, max_length=512)

    @field_validator("name", "issuing_organization")
    @classmethod
    def _req_str(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("credential_id", "credential_url", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)

    @model_validator(mode="after")
    def _validate_dates(self) -> "CertificationBase":
        if self.issue_date and self.expiration_date and self.expiration_date < self.issue_date:
            raise ValueError("Expiration dt.date cannot be earlier than issue dt.date.")
        return self


class CertificationCreate(CertificationBase):
    pass


class CertificationUpdate(CertificationBase):
    pass


class CertificationOut(CertificationBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class AchievementBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    issuing_organization: str | None = Field(default=None, max_length=255)
    date: dt.date | None = None
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("title")
    @classmethod
    def _req_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Achievement title cannot be blank.")
        return cleaned

    @field_validator("issuing_organization", "description", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)


class AchievementCreate(AchievementBase):
    pass


class AchievementUpdate(AchievementBase):
    pass


class AchievementOut(AchievementBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class PublicationBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    publisher: str | None = Field(default=None, max_length=255)
    publication_date: dt.date | None = None
    publication_url: str | None = Field(default=None, max_length=512)
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("title")
    @classmethod
    def _req_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Publication title cannot be blank.")
        return cleaned

    @field_validator("publisher", "publication_url", "description", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)


class PublicationCreate(PublicationBase):
    pass


class PublicationUpdate(PublicationBase):
    pass


class PublicationOut(PublicationBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class PatentBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    patent_office: str | None = Field(default=None, max_length=150)
    application_number: str | None = Field(default=None, max_length=150)
    status: str | None = Field(default=None, max_length=50)
    date: dt.date | None = None

    @field_validator("title")
    @classmethod
    def _req_title(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Patent title cannot be blank.")
        return cleaned

    @field_validator("patent_office", "application_number", "status", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)


class PatentCreate(PatentBase):
    pass


class PatentUpdate(PatentBase):
    pass


class PatentOut(PatentBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class TrainingBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=255)
    organization: str | None = Field(default=None, max_length=255)
    duration: str | None = Field(default=None, max_length=100)
    completion_date: dt.date | None = None

    @field_validator("name")
    @classmethod
    def _req_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Training name cannot be blank.")
        return cleaned

    @field_validator("organization", "duration", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)


class TrainingCreate(TrainingBase):
    pass


class TrainingUpdate(TrainingBase):
    pass


class TrainingOut(TrainingBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class AccomplishmentsOut(BaseModel):
    certifications: list[CertificationOut] = Field(default_factory=list)
    achievements: list[AchievementOut] = Field(default_factory=list)
    publications: list[PublicationOut] = Field(default_factory=list)
    patents: list[PatentOut] = Field(default_factory=list)
    trainings: list[TrainingOut] = Field(default_factory=list)


DesiredJobType = Literal[
    "Full-time",
    "Part-time",
    "Internship",
    "Contract",
    "Freelance",
    "Temporary",
]

DesiredEmploymentType = Literal[
    "Permanent",
    "Contractual",
    "Temporary",
    "Internship",
    "Freelance / Self-employed",
]

PreferredShiftType = Literal[
    "Day Shift",
    "Night Shift",
    "Rotational Shift",
    "Flexible Shift",
    "General Shift",
    "Any Shift",
]


class CareerPreferenceUpsert(BaseModel):
    current_industry: str = Field(..., min_length=1, max_length=255)
    department: str = Field(..., min_length=1, max_length=255)
    role_category: str = Field(..., min_length=1, max_length=255)
    job_role: str = Field(..., min_length=1, max_length=255)
    desired_job_type: DesiredJobType
    desired_employment_type: DesiredEmploymentType
    preferred_job_roles: list[str]
    preferred_work_locations: list[str]
    preferred_salary_min: float = Field(..., ge=0, le=500)
    preferred_salary_max: float = Field(..., ge=0, le=500)
    preferred_shift: PreferredShiftType
    work_mode: Literal["Work from Office", "Hybrid", "Remote"] | None = None
    notice_period: str | None = Field(default=None, max_length=100)
    willing_to_relocate: bool = False
    career_level: Literal["Fresher", "Entry Level", "Mid Level", "Senior"] | None = None

    @field_validator(
        "current_industry",
        "department",
        "role_category",
        "job_role",
        mode="before",
    )
    @classmethod
    def _req_str(cls, value: str) -> str:
        if value is None:
            raise ValueError("This field is required.")
        cleaned = str(value).strip()
        if not cleaned:
            raise ValueError("This field cannot be blank.")
        return cleaned

    @field_validator(
        "work_mode",
        "notice_period",
        "career_level",
        mode="before",
    )
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)

    @field_validator("preferred_job_roles")
    @classmethod
    def _validate_preferred_roles(cls, values: list[str]) -> list[str]:
        cleaned = clean_string_list(values)
        if not cleaned:
            raise ValueError("Select at least 1 preferred job role.")
        if len(cleaned) > 3:
            raise ValueError("You can select at most 3 preferred job roles.")
        return cleaned

    @field_validator("preferred_work_locations")
    @classmethod
    def _validate_preferred_locations(cls, values: list[str]) -> list[str]:
        cleaned = clean_string_list(values)
        if not cleaned:
            raise ValueError("Select at least 1 preferred work location.")
        if len(cleaned) > 10:
            raise ValueError("You can select at most 10 preferred work locations.")
        return cleaned

    @model_validator(mode="after")
    def _validate_salary_range(self) -> "CareerPreferenceUpsert":
        if self.preferred_salary_min > self.preferred_salary_max:
            raise ValueError(
                "Minimum preferred salary cannot exceed maximum preferred salary."
            )
        return self


class CareerPreferenceOut(BaseModel):
    id: int | None = None
    user_id: int
    current_industry: str | None = None
    department: str | None = None
    role_category: str | None = None
    job_role: str | None = None
    desired_job_type: str | None = None
    desired_employment_type: str | None = None
    preferred_job_roles: list[str] = Field(default_factory=list)
    preferred_work_locations: list[str] = Field(default_factory=list)
    preferred_salary_min: float | None = None
    preferred_salary_max: float | None = None
    preferred_shift: str | None = None
    desired_job_role: str | None = None
    preferred_industry: str | None = None
    preferred_employment_type: str | None = None
    preferred_work_location: str | None = None
    work_mode: str | None = None
    expected_ctc: str | None = None
    notice_period: str | None = None
    willing_to_relocate: bool = False
    career_level: str | None = None
    updated_at: dt.datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class PersonalDetailUpsert(BaseModel):
    full_name: str | None = Field(default=None, max_length=150)
    email: str | None = Field(default=None, max_length=255)
    mobile: str | None = Field(default=None, max_length=30)
    date_of_birth: dt.date | None = None
    gender: str | None = Field(default=None, max_length=30)
    current_city: str | None = Field(default=None, max_length=120)
    state: str | None = Field(default=None, max_length=120)
    country: str | None = Field(default=None, max_length=120)
    pincode: str | None = Field(default=None, max_length=20)
    linkedin_url: str | None = Field(default=None, max_length=512)
    github_url: str | None = Field(default=None, max_length=512)
    portfolio_url: str | None = Field(default=None, max_length=512)
    show_contact_to_recruiters: bool = False
    show_dob_gender: bool = False

    @field_validator(
        "full_name",
        "email",
        "mobile",
        "gender",
        "current_city",
        "state",
        "country",
        "pincode",
        "linkedin_url",
        "github_url",
        "portfolio_url",
        mode="before",
    )
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)


class PersonalDetailOut(PersonalDetailUpsert):
    id: int | None = None
    user_id: int
    updated_at: dt.datetime | None = None

    model_config = ConfigDict(from_attributes=True)


class LanguageBase(BaseModel):
    language: str = Field(..., min_length=1, max_length=100)
    proficiency: str | None = Field(default=None, max_length=50)
    can_read: bool = True
    can_write: bool = True
    can_speak: bool = True

    @field_validator("language")
    @classmethod
    def _req_lang(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Language cannot be blank.")
        return cleaned

    @field_validator("proficiency", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)


class LanguageCreate(LanguageBase):
    pass


class LanguageUpdate(LanguageBase):
    pass


class LanguageOut(LanguageBase):
    id: int
    user_id: int
    created_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class InternshipBase(BaseModel):
    company_name: str = Field(..., min_length=1, max_length=255)
    role: str = Field(..., min_length=1, max_length=255)
    start_date: dt.date | None = None
    end_date: dt.date | None = None
    is_current: bool = False
    location: str | None = Field(default=None, max_length=255)
    description: str | None = Field(default=None, max_length=3000)
    skills_used: list[str] = Field(default_factory=list)

    @field_validator("company_name", "role")
    @classmethod
    def _req_str(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("location", "description", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)

    @field_validator("skills_used")
    @classmethod
    def _clean_skills(cls, values: list[str]) -> list[str]:
        return clean_string_list(values)

    @model_validator(mode="after")
    def _validate_dates(self) -> "InternshipBase":
        if self.is_current:
            self.end_date = None
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("End dt.date cannot be earlier than start dt.date.")
        return self


class InternshipCreate(InternshipBase):
    pass


class InternshipUpdate(InternshipBase):
    pass


class InternshipOut(InternshipBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class FreelanceBase(BaseModel):
    client_name: str = Field(..., min_length=1, max_length=255)
    role: str = Field(..., min_length=1, max_length=255)
    project_title: str | None = Field(default=None, max_length=255)
    start_date: dt.date | None = None
    end_date: dt.date | None = None
    is_current: bool = False
    description: str | None = Field(default=None, max_length=3000)
    skills_used: list[str] = Field(default_factory=list)

    @field_validator("client_name", "role")
    @classmethod
    def _req_str(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("project_title", "description", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)

    @field_validator("skills_used")
    @classmethod
    def _clean_skills(cls, values: list[str]) -> list[str]:
        return clean_string_list(values)

    @model_validator(mode="after")
    def _validate_dates(self) -> "FreelanceBase":
        if self.is_current:
            self.end_date = None
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("End dt.date cannot be earlier than start dt.date.")
        return self


class FreelanceCreate(FreelanceBase):
    pass


class FreelanceUpdate(FreelanceBase):
    pass


class FreelanceOut(FreelanceBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class VolunteerBase(BaseModel):
    organization: str = Field(..., min_length=1, max_length=255)
    role: str = Field(..., min_length=1, max_length=255)
    cause: str | None = Field(default=None, max_length=255)
    start_date: dt.date | None = None
    end_date: dt.date | None = None
    is_current: bool = False
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("organization", "role")
    @classmethod
    def _req_str(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("cause", "description", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)

    @model_validator(mode="after")
    def _validate_dates(self) -> "VolunteerBase":
        if self.is_current:
            self.end_date = None
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("End dt.date cannot be earlier than start dt.date.")
        return self


class VolunteerCreate(VolunteerBase):
    pass


class VolunteerUpdate(VolunteerBase):
    pass


class VolunteerOut(VolunteerBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class MembershipBase(BaseModel):
    organization: str = Field(..., min_length=1, max_length=255)
    role_or_grade: str | None = Field(default=None, max_length=150)
    membership_id: str | None = Field(default=None, max_length=150)
    start_date: dt.date | None = None
    end_date: dt.date | None = None
    is_active: bool = True
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("organization")
    @classmethod
    def _req_org(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Organization cannot be blank.")
        return cleaned

    @field_validator("role_or_grade", "membership_id", "description", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)

    @model_validator(mode="after")
    def _validate_dates(self) -> "MembershipBase":
        if self.is_active:
            self.end_date = None
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("End dt.date cannot be earlier than start dt.date.")
        return self


class MembershipCreate(MembershipBase):
    pass


class MembershipUpdate(MembershipBase):
    pass


class MembershipOut(MembershipBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class ReferenceBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    designation: str | None = Field(default=None, max_length=150)
    organization: str | None = Field(default=None, max_length=255)
    email: str | None = Field(default=None, max_length=255)
    phone: str | None = Field(default=None, max_length=30)
    relationship_type: str | None = Field(default=None, max_length=120)

    @field_validator("name")
    @classmethod
    def _req_name(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Reference name cannot be blank.")
        return cleaned

    @field_validator(
        "designation", "organization", "email", "phone", "relationship_type", mode="before"
    )
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)


class ReferenceCreate(ReferenceBase):
    pass


class ReferenceUpdate(ReferenceBase):
    pass


class ReferenceOut(ReferenceBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class CareerBreakBase(BaseModel):
    reason: str = Field(..., min_length=1, max_length=255)
    start_date: dt.date | None = None
    end_date: dt.date | None = None
    is_ongoing: bool = False
    description: str | None = Field(default=None, max_length=2000)

    @field_validator("reason")
    @classmethod
    def _req_reason(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Reason cannot be blank.")
        return cleaned

    @field_validator("description", mode="before")
    @classmethod
    def _opt_str(cls, value: str | None) -> str | None:
        return _clean_optional_str(value)

    @model_validator(mode="after")
    def _validate_dates(self) -> "CareerBreakBase":
        if self.is_ongoing:
            self.end_date = None
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("End dt.date cannot be earlier than start dt.date.")
        return self


class CareerBreakCreate(CareerBreakBase):
    pass


class CareerBreakUpdate(CareerBreakBase):
    pass


class CareerBreakOut(CareerBreakBase):
    id: int
    user_id: int
    created_at: dt.datetime
    updated_at: dt.datetime

    model_config = ConfigDict(from_attributes=True)


class SummaryGenerateOut(BaseModel):
    """Generated profile summary response."""

    summary: str
    source: Literal["ai", "template"]


class ProfilePhotoOut(BaseModel):
    """Response returned after uploading or updating a profile photo."""

    profile_photo_url: str | None = None
    detail: str


class RecruiterProfileOut(BaseModel):
    """Recruiter-facing candidate profile filtered by visibility controls."""

    user_id: int
    display_name: str
    headline: str | None = None
    profile_summary: str | None = None
    visibility: str
    profile_photo_url: str | None = None
    location: str | None = None
    email: str | None = None
    mobile: str | None = None
    skills: list[str] = Field(default_factory=list)
    employments: list[EmploymentOut] = Field(default_factory=list)
    educations: list[EducationOut] = Field(default_factory=list)
    projects: list[ProjectOut] = Field(default_factory=list)
    career_preferences: CareerPreferenceOut | None = None


class ProfileMeOut(BaseModel):
    """Complete aggregated Job Seeker Profile response."""

    user_id: int
    account_name: str
    account_email: str
    profile: ProfileOut
    completion: ProfileCompletionOut
    active_resume: ResumeOut | None = None
    resumes: list[ResumeOut] = Field(default_factory=list)
    skills: list[SkillOut] = Field(default_factory=list)
    employments: list[EmploymentOut] = Field(default_factory=list)
    educations: list[EducationOut] = Field(default_factory=list)
    it_skills: list[ITSkillOut] = Field(default_factory=list)
    projects: list[ProjectOut] = Field(default_factory=list)
    accomplishments: AccomplishmentsOut
    career_preferences: CareerPreferenceOut
    personal_details: PersonalDetailOut
    languages: list[LanguageOut] = Field(default_factory=list)
    internships: list[InternshipOut] = Field(default_factory=list)
    freelance_experiences: list[FreelanceOut] = Field(default_factory=list)
    volunteer_experiences: list[VolunteerOut] = Field(default_factory=list)
    memberships: list[MembershipOut] = Field(default_factory=list)
    references: list[ReferenceOut] = Field(default_factory=list)
    career_breaks: list[CareerBreakOut] = Field(default_factory=list)
