from datetime import datetime, timezone
import json
import logging
from pathlib import Path
from typing import Any, TypeVar
import uuid

from fastapi import HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.models.profile_sections import (
    CareerPreference,
    PersonalDetail,
    ProfileAchievement,
    ProfileCareerBreak,
    ProfileCertification,
    ProfileEducation,
    ProfileEmployment,
    ProfileFreelance,
    ProfileInternship,
    ProfileITSkill,
    ProfileLanguage,
    ProfileMembership,
    ProfilePatent,
    ProfileProject,
    ProfilePublication,
    ProfileReference,
    ProfileSkill,
    ProfileTraining,
    ProfileVolunteer,
)
from app.models.resume import Resume
from app.models.user import User
from app.models.user_profile import UserProfile
from app.schemas.profile import (
    AccomplishmentsOut,
    CareerPreferenceOut,
    CareerPreferenceUpsert,
    CompletionSectionOut,
    PersonalDetailOut,
    PersonalDetailUpsert,
    ProfileCompletionOut,
    ProfileMeOut,
    ProfileMeUpdate,
    ProfileOut,
    ProfileUpdate,
    RecruiterProfileOut,
    SkillCreate,
    SkillOut,
    SkillUpdate,
    SummaryGenerateOut,
)
from app.schemas.resume import ResumeOut
from app.services.skill_extractor import normalize_skill, normalize_skills

logger = logging.getLogger(__name__)
ModelT = TypeVar("ModelT")

_DATA_DIR = Path(__file__).resolve().parents[1] / "data"
PROFILE_PHOTO_UPLOAD_ROOT = Path("uploads") / "profile_photos"
ALLOWED_PHOTO_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_PHOTO_MIME_TYPES = {
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
}
MAX_PROFILE_PHOTO_BYTES = 2 * 1024 * 1024  # 2 MB

_CURATED_SKILL_SUGGESTIONS = [
    "Python",
    "SQL",
    "PostgreSQL",
    "Power BI",
    "Machine Learning",
    "FastAPI",
    "React.js",
    "Excel",
    "Data Analytics",
    "Generative AI",
    "LangGraph",
    "LangChain",
    "TypeScript",
    "JavaScript",
    "Docker",
    "Kubernetes",
    "AWS",
    "Git",
    "Tailwind CSS",
    "Pandas",
    "NumPy",
    "Scikit-learn",
    "Tableau",
    "MongoDB",
    "Redis",
    "REST API",
    "PyTorch",
    "TensorFlow",
    "Django",
    "Node.js",
]


def _ensure_profile(db: Session, user: User) -> UserProfile:
    """Return the user's UserProfile row, creating one if absent."""
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    if profile is None:
        profile = UserProfile(
            user_id=user.id,
            skills=[],
            preferred_roles=[],
            visibility="public",
        )
        db.add(profile)
        db.flush()
    return profile


def touch_profile(db: Session, user: User) -> UserProfile:
    """Ensure UserProfile exists and update its updated_at timestamp."""
    profile = _ensure_profile(db, user)
    profile.updated_at = datetime.now(timezone.utc)
    return profile


def _sync_profile_skills_from_list(
    db: Session, user: User, skills: list[str]
) -> list[ProfileSkill]:
    """Sync ProfileSkill rows to match an explicit skill list."""
    existing = (
        db.query(ProfileSkill).filter(ProfileSkill.user_id == user.id).all()
    )
    by_norm = {row.normalized_name: row for row in existing}
    target_norms: dict[str, str] = {}
    for raw in skills:
        norm = normalize_skill(raw)
        if norm and norm not in target_norms:
            target_norms[norm] = raw.strip()

    for norm, row in list(by_norm.items()):
        if norm not in target_norms:
            db.delete(row)

    result: list[ProfileSkill] = []
    for norm, display_name in target_norms.items():
        if norm in by_norm:
            result.append(by_norm[norm])
        else:
            created = ProfileSkill(
                user_id=user.id,
                name=display_name,
                normalized_name=norm,
            )
            db.add(created)
            result.append(created)
    db.flush()
    return result


def get_profile(db: Session, user: User) -> ProfileOut:
    """Return the user's career profile, or an empty default profile if not created yet."""
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    if profile is None:
        return ProfileOut(
            id=None,
            user_id=user.id,
            skills=[],
            experience_years=None,
            preferred_location=None,
            preferred_roles=[],
            headline=None,
            profile_summary=None,
            visibility="public",
            employment_status=None,
            profile_photo_url=None,
            updated_at=None,
        )
    return ProfileOut.model_validate(profile)


def upsert_profile(db: Session, user: User, payload: ProfileUpdate) -> UserProfile:
    """Create or update the user's career profile (legacy endpoint)."""
    normalized_skills = normalize_skills(payload.skills)
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()

    if profile is None:
        profile = UserProfile(
            user_id=user.id,
            skills=normalized_skills,
            experience_years=payload.experience_years,
            preferred_location=payload.preferred_location,
            preferred_roles=payload.preferred_roles,
            visibility="public",
        )
        db.add(profile)
    else:
        profile.skills = normalized_skills
        profile.experience_years = payload.experience_years
        profile.preferred_location = payload.preferred_location
        profile.preferred_roles = payload.preferred_roles
        profile.updated_at = datetime.now(timezone.utc)

    db.flush()
    _sync_profile_skills_from_list(db, user, payload.skills)
    db.commit()
    db.refresh(profile)
    return profile


def update_profile_me(db: Session, user: User, payload: ProfileMeUpdate) -> UserProfile:
    """Update core profile attributes on /api/profile/me."""
    profile = touch_profile(db, user)
    data = payload.model_dump(exclude_unset=True)

    if "headline" in data:
        profile.headline = data["headline"]
    if "profile_summary" in data:
        profile.profile_summary = data["profile_summary"]
    if "visibility" in data and data["visibility"] is not None:
        profile.visibility = data["visibility"]
    if "employment_status" in data:
        profile.employment_status = data["employment_status"]
    if "experience_years" in data:
        profile.experience_years = data["experience_years"]
    if "preferred_location" in data:
        profile.preferred_location = data["preferred_location"]
    if "preferred_roles" in data and data["preferred_roles"] is not None:
        profile.preferred_roles = data["preferred_roles"]
    if "skills" in data and data["skills"] is not None:
        profile.skills = normalize_skills(data["skills"])
        _sync_profile_skills_from_list(db, user, data["skills"])

    db.commit()
    db.refresh(profile)
    return profile


def _has_meaningful_personal_details(personal: PersonalDetail | None) -> bool:
    if personal is None:
        return False
    has_name = bool(personal.full_name and personal.full_name.strip())
    has_contact_or_loc = any(
        bool(val and str(val).strip())
        for val in (personal.mobile, personal.current_city, personal.country)
    )
    return has_name and has_contact_or_loc


def compute_completion(db: Session, user: User) -> ProfileCompletionOut:
    """Compute dynamic 0-100% profile completion using actual saved data only."""
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    personal = db.query(PersonalDetail).filter(PersonalDetail.user_id == user.id).first()
    has_resume = (
        db.query(Resume.id).filter(Resume.user_id == user.id).first() is not None
    )
    has_skill = (
        db.query(ProfileSkill.id).filter(ProfileSkill.user_id == user.id).first()
        is not None
        or bool(profile and profile.skills)
    )
    has_employment = (
        db.query(ProfileEmployment.id)
        .filter(ProfileEmployment.user_id == user.id)
        .first()
        is not None
    )
    is_fresher = bool(profile and profile.employment_status == "fresher")
    has_education = (
        db.query(ProfileEducation.id)
        .filter(ProfileEducation.user_id == user.id)
        .first()
        is not None
    )
    has_it_skill = (
        db.query(ProfileITSkill.id)
        .filter(ProfileITSkill.user_id == user.id)
        .first()
        is not None
    )
    has_project = (
        db.query(ProfileProject.id)
        .filter(ProfileProject.user_id == user.id)
        .first()
        is not None
    )
    has_accomplishment = any(
        db.query(model.id).filter(model.user_id == user.id).first() is not None
        for model in (
            ProfileCertification,
            ProfileAchievement,
            ProfilePublication,
            ProfilePatent,
            ProfileTraining,
        )
    )

    has_headline = bool(profile and profile.headline and len(profile.headline.strip()) >= 5)
    has_summary = bool(
        profile and profile.profile_summary and len(profile.profile_summary.strip()) >= 20
    )

    checks: list[tuple[str, str, int, bool, str]] = [
        (
            "personal_details",
            "Personal Details",
            10,
            _has_meaningful_personal_details(personal),
            "Add your full name along with mobile number or current city (+10%).",
        ),
        (
            "resume",
            "Resume Upload",
            15,
            has_resume,
            "Upload your latest PDF, DOC, or DOCX resume (+15%).",
        ),
        (
            "headline",
            "Resume Headline",
            10,
            has_headline,
            "Add a crisp Resume Headline summarizing your role and strengths (+10%).",
        ),
        (
            "skills",
            "Key Skills",
            10,
            has_skill,
            "Add your core technical and domain skills (+10%).",
        ),
        (
            "employment",
            "Employment / Fresher Status",
            10,
            has_employment or is_fresher,
            "Add your work experience or set your status to Fresher (+10%).",
        ),
        (
            "education",
            "Education",
            10,
            has_education,
            "Add your degree, college, and graduation details (+10%).",
        ),
        (
            "it_skills",
            "IT Skills",
            10,
            has_it_skill,
            "Add structured IT skills with experience and proficiency (+10%).",
        ),
        (
            "projects",
            "Projects",
            10,
            has_project,
            "Showcase at least one academic, personal, or professional project (+10%).",
        ),
        (
            "summary",
            "Profile Summary",
            10,
            has_summary,
            "Write a compelling Profile Summary (at least 20 characters) (+10%).",
        ),
        (
            "accomplishments",
            "Accomplishments",
            5,
            has_accomplishment,
            "Add a certification, award, publication, patent, or training (+5%).",
        ),
    ]

    sections: list[CompletionSectionOut] = []
    completed_sections: list[str] = []
    pending_sections: list[str] = []
    suggestions: list[str] = []
    total_percentage = 0

    for key, label, weight, done, suggestion in checks:
        earned = weight if done else 0
        total_percentage += earned
        if done:
            completed_sections.append(label)
        else:
            pending_sections.append(label)
            suggestions.append(suggestion)
        sections.append(
            CompletionSectionOut(
                key=key,
                label=label,
                weight=weight,
                earned=earned,
                completed=done,
                suggestion=None if done else suggestion,
            )
        )

    return ProfileCompletionOut(
        percentage=total_percentage,
        completed_sections=completed_sections,
        pending_sections=pending_sections,
        suggestions=suggestions,
        sections=sections,
        last_updated=profile.updated_at if profile else None,
    )


def get_full_profile(db: Session, user: User) -> ProfileMeOut:
    """Aggregate the complete job seeker profile for the authenticated user."""
    profile_row = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    profile_out = get_profile(db, user)
    completion = compute_completion(db, user)

    resumes = (
        db.query(Resume)
        .filter(Resume.user_id == user.id)
        .order_by(Resume.created_at.desc(), Resume.id.desc())
        .all()
    )
    active_resume = next((r for r in resumes if r.is_active), resumes[0] if resumes else None)

    skills = (
        db.query(ProfileSkill)
        .filter(ProfileSkill.user_id == user.id)
        .order_by(ProfileSkill.id.asc())
        .all()
    )

    # Backfill ProfileSkill rows if legacy UserProfile.skills exists without ProfileSkill rows
    if not skills and profile_row and profile_row.skills:
        skills = _sync_profile_skills_from_list(db, user, list(profile_row.skills))
        db.commit()

    employments = (
        db.query(ProfileEmployment)
        .filter(ProfileEmployment.user_id == user.id)
        .order_by(
            desc(ProfileEmployment.is_current),
            desc(ProfileEmployment.leaving_date),
            desc(ProfileEmployment.joining_date),
            desc(ProfileEmployment.id),
        )
        .all()
    )
    educations = (
        db.query(ProfileEducation)
        .filter(ProfileEducation.user_id == user.id)
        .order_by(
            desc(ProfileEducation.is_pursuing),
            desc(ProfileEducation.end_year),
            desc(ProfileEducation.start_year),
            desc(ProfileEducation.id),
        )
        .all()
    )
    it_skills = (
        db.query(ProfileITSkill)
        .filter(ProfileITSkill.user_id == user.id)
        .order_by(desc(ProfileITSkill.id))
        .all()
    )
    projects = (
        db.query(ProfileProject)
        .filter(ProfileProject.user_id == user.id)
        .order_by(
            desc(ProfileProject.is_current),
            desc(ProfileProject.end_date),
            desc(ProfileProject.start_date),
            desc(ProfileProject.id),
        )
        .all()
    )

    accomplishments = AccomplishmentsOut(
        certifications=db.query(ProfileCertification)
        .filter(ProfileCertification.user_id == user.id)
        .order_by(desc(ProfileCertification.issue_date), desc(ProfileCertification.id))
        .all(),
        achievements=db.query(ProfileAchievement)
        .filter(ProfileAchievement.user_id == user.id)
        .order_by(desc(ProfileAchievement.date), desc(ProfileAchievement.id))
        .all(),
        publications=db.query(ProfilePublication)
        .filter(ProfilePublication.user_id == user.id)
        .order_by(desc(ProfilePublication.publication_date), desc(ProfilePublication.id))
        .all(),
        patents=db.query(ProfilePatent)
        .filter(ProfilePatent.user_id == user.id)
        .order_by(desc(ProfilePatent.date), desc(ProfilePatent.id))
        .all(),
        trainings=db.query(ProfileTraining)
        .filter(ProfileTraining.user_id == user.id)
        .order_by(desc(ProfileTraining.completion_date), desc(ProfileTraining.id))
        .all(),
    )

    career_pref = (
        db.query(CareerPreference).filter(CareerPreference.user_id == user.id).first()
    )
    career_pref_out = _build_career_preference_out(
        user, career_pref, profile_row
    )

    personal = db.query(PersonalDetail).filter(PersonalDetail.user_id == user.id).first()
    personal_out = (
        PersonalDetailOut.model_validate(personal)
        if personal
        else PersonalDetailOut(
            id=None,
            user_id=user.id,
            full_name=user.name,
            email=user.email,
            show_contact_to_recruiters=False,
            show_dob_gender=False,
        )
    )

    return ProfileMeOut(
        user_id=user.id,
        account_name=user.name,
        account_email=user.email,
        profile=profile_out,
        completion=completion,
        active_resume=ResumeOut.model_validate(active_resume) if active_resume else None,
        resumes=[ResumeOut.model_validate(r) for r in resumes],
        skills=[SkillOut.model_validate(s) for s in skills],
        employments=employments,
        educations=educations,
        it_skills=it_skills,
        projects=projects,
        accomplishments=accomplishments,
        career_preferences=career_pref_out,
        personal_details=personal_out,
        languages=db.query(ProfileLanguage)
        .filter(ProfileLanguage.user_id == user.id)
        .order_by(ProfileLanguage.id.asc())
        .all(),
        internships=db.query(ProfileInternship)
        .filter(ProfileInternship.user_id == user.id)
        .order_by(desc(ProfileInternship.start_date), desc(ProfileInternship.id))
        .all(),
        freelance_experiences=db.query(ProfileFreelance)
        .filter(ProfileFreelance.user_id == user.id)
        .order_by(desc(ProfileFreelance.start_date), desc(ProfileFreelance.id))
        .all(),
        volunteer_experiences=db.query(ProfileVolunteer)
        .filter(ProfileVolunteer.user_id == user.id)
        .order_by(desc(ProfileVolunteer.start_date), desc(ProfileVolunteer.id))
        .all(),
        memberships=db.query(ProfileMembership)
        .filter(ProfileMembership.user_id == user.id)
        .order_by(desc(ProfileMembership.id))
        .all(),
        references=db.query(ProfileReference)
        .filter(ProfileReference.user_id == user.id)
        .order_by(desc(ProfileReference.id))
        .all(),
        career_breaks=db.query(ProfileCareerBreak)
        .filter(ProfileCareerBreak.user_id == user.id)
        .order_by(desc(ProfileCareerBreak.start_date), desc(ProfileCareerBreak.id))
        .all(),
    )


# ---------------------------------------------------------------------------
# Key Skills CRUD & Suggestions
# ---------------------------------------------------------------------------

def suggest_skills(query: str = "", limit: int = 15) -> list[str]:
    """Return matching skill suggestions from known_skills.json + curated list."""
    known_path = _DATA_DIR / "known_skills.json"
    known_raw: list[str] = []
    if known_path.exists():
        known_raw = json.loads(known_path.read_text(encoding="utf-8"))

    seen: set[str] = set()
    catalog: list[str] = []
    for item in [*_CURATED_SKILL_SUGGESTIONS, *[s.title() if s.islower() and len(s) > 3 else s.upper() if len(s) <= 3 else s for s in known_raw]]:
        cleaned = item.strip()
        if not cleaned:
            continue
        key = cleaned.lower()
        if key not in seen:
            seen.add(key)
            catalog.append(cleaned)

    q = query.strip().lower()
    if not q:
        return catalog[:limit]
    starts = [s for s in catalog if s.lower().startswith(q)]
    contains = [s for s in catalog if q in s.lower() and not s.lower().startswith(q)]
    return [*starts, *contains][:limit]


def add_skills(db: Session, user: User, payload: SkillCreate) -> list[ProfileSkill]:
    """Add one or more key skills for the user and sync UserProfile.skills."""
    existing = db.query(ProfileSkill).filter(ProfileSkill.user_id == user.id).all()
    by_norm = {row.normalized_name: row for row in existing}
    added: list[ProfileSkill] = []

    for raw in payload.skills:
        norm = normalize_skill(raw)
        if not norm or norm in by_norm:
            continue
        row = ProfileSkill(user_id=user.id, name=raw.strip(), normalized_name=norm)
        db.add(row)
        by_norm[norm] = row
        added.append(row)

    profile = touch_profile(db, user)
    profile.skills = normalize_skills([row.name for row in by_norm.values()])
    db.commit()
    for row in added:
        db.refresh(row)
    return (
        db.query(ProfileSkill)
        .filter(ProfileSkill.user_id == user.id)
        .order_by(ProfileSkill.id.asc())
        .all()
    )


def update_skill(
    db: Session, user: User, skill_id: int, payload: SkillUpdate
) -> ProfileSkill:
    """Rename a user-owned skill."""
    row = (
        db.query(ProfileSkill)
        .filter(ProfileSkill.id == skill_id, ProfileSkill.user_id == user.id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Skill not found")

    new_norm = normalize_skill(payload.name)
    duplicate = (
        db.query(ProfileSkill)
        .filter(
            ProfileSkill.user_id == user.id,
            ProfileSkill.normalized_name == new_norm,
            ProfileSkill.id != skill_id,
        )
        .first()
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Skill already exists on your profile",
        )

    row.name = payload.name.strip()
    row.normalized_name = new_norm
    profile = touch_profile(db, user)
    all_rows = db.query(ProfileSkill).filter(ProfileSkill.user_id == user.id).all()
    profile.skills = normalize_skills([r.name for r in all_rows])
    db.commit()
    db.refresh(row)
    return row


def delete_skill(db: Session, user: User, skill_id: int) -> None:
    """Delete a user-owned key skill."""
    row = (
        db.query(ProfileSkill)
        .filter(ProfileSkill.id == skill_id, ProfileSkill.user_id == user.id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Skill not found")
    db.delete(row)
    db.flush()
    profile = touch_profile(db, user)
    remaining = db.query(ProfileSkill).filter(ProfileSkill.user_id == user.id).all()
    profile.skills = normalize_skills([r.name for r in remaining])
    db.commit()


# ---------------------------------------------------------------------------
# Generic Ownership-Enforced CRUD Helpers for One-to-Many Profile Sections
# ---------------------------------------------------------------------------

def list_owned(
    db: Session, user: User, model: type[ModelT], order_by: tuple[Any, ...] = ()
) -> list[ModelT]:
    query = db.query(model).filter(model.user_id == user.id)
    if order_by:
        query = query.order_by(*order_by)
    return query.all()


def create_owned(
    db: Session, user: User, model: type[ModelT], payload: BaseModel
) -> ModelT:
    item = model(user_id=user.id, **payload.model_dump())
    db.add(item)
    touch_profile(db, user)
    db.commit()
    db.refresh(item)
    return item


def update_owned(
    db: Session,
    user: User,
    model: type[ModelT],
    item_id: int,
    payload: BaseModel,
    label: str = "Item",
) -> ModelT:
    item = (
        db.query(model)
        .filter(model.id == item_id, model.user_id == user.id)
        .first()
    )
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=f"{label} not found"
        )
    for field, val in payload.model_dump().items():
        setattr(item, field, val)
    touch_profile(db, user)
    db.commit()
    db.refresh(item)
    return item


def delete_owned(
    db: Session,
    user: User,
    model: type[ModelT],
    item_id: int,
    label: str = "Item",
) -> None:
    item = (
        db.query(model)
        .filter(model.id == item_id, model.user_id == user.id)
        .first()
    )
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail=f"{label} not found"
        )
    db.delete(item)
    touch_profile(db, user)
    db.commit()


# ---------------------------------------------------------------------------
# One-to-One Sections: Career Preferences & Personal Details
# ---------------------------------------------------------------------------

def _format_lpa_value(amount: float) -> str:
    return f"{amount:g}"


def _build_career_preference_out(
    user: User,
    pref: CareerPreference | None,
    profile: UserProfile | None,
) -> CareerPreferenceOut:
    """Serialize CareerPreference row or construct defaults from legacy UserProfile."""
    if pref is not None:
        return CareerPreferenceOut.model_validate(pref)

    legacy_locations = (
        [loc.strip() for loc in profile.preferred_location.split(",") if loc.strip()][:10]
        if profile and profile.preferred_location
        else []
    )
    legacy_roles = (
        list(profile.preferred_roles[:3])
        if profile and profile.preferred_roles
        else []
    )
    return CareerPreferenceOut(
        id=None,
        user_id=user.id,
        job_role=legacy_roles[0] if legacy_roles else None,
        preferred_job_roles=legacy_roles,
        preferred_work_locations=legacy_locations,
        preferred_work_location=profile.preferred_location if profile else None,
        desired_job_role=legacy_roles[0] if legacy_roles else None,
        willing_to_relocate=False,
    )


def get_career_preferences(db: Session, user: User) -> CareerPreferenceOut:
    pref = db.query(CareerPreference).filter(CareerPreference.user_id == user.id).first()
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    return _build_career_preference_out(user, pref, profile)


def upsert_career_preferences(
    db: Session, user: User, payload: CareerPreferenceUpsert
) -> CareerPreference:
    pref = db.query(CareerPreference).filter(CareerPreference.user_id == user.id).first()
    data = payload.model_dump()
    formatted_locations = ", ".join(payload.preferred_work_locations)[:255]
    formatted_ctc = (
        f"{_format_lpa_value(payload.preferred_salary_min)} LPA - "
        f"{_format_lpa_value(payload.preferred_salary_max)} LPA"
    )
    data.update(
        {
            "desired_job_role": payload.job_role,
            "preferred_industry": payload.current_industry,
            "preferred_employment_type": payload.desired_employment_type,
            "preferred_work_location": formatted_locations,
            "expected_ctc": formatted_ctc,
        }
    )

    if pref is None:
        pref = CareerPreference(user_id=user.id, **data)
        db.add(pref)
    else:
        for field, val in data.items():
            setattr(pref, field, val)

    profile = touch_profile(db, user)
    if formatted_locations:
        profile.preferred_location = formatted_locations
    synced_roles: list[str] = []
    seen_roles: set[str] = set()
    for role in [payload.job_role, *payload.preferred_job_roles]:
        key = role.lower()
        if key not in seen_roles:
            seen_roles.add(key)
            synced_roles.append(role)
    profile.preferred_roles = synced_roles

    db.commit()
    db.refresh(pref)
    return pref


def delete_career_preferences(db: Session, user: User) -> None:
    pref = db.query(CareerPreference).filter(CareerPreference.user_id == user.id).first()
    if pref is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Career preferences not found"
        )
    db.delete(pref)
    touch_profile(db, user)
    db.commit()


def get_personal_details(db: Session, user: User) -> PersonalDetailOut:
    detail = db.query(PersonalDetail).filter(PersonalDetail.user_id == user.id).first()
    if detail is None:
        return PersonalDetailOut(
            id=None,
            user_id=user.id,
            full_name=user.name,
            email=user.email,
            show_contact_to_recruiters=False,
            show_dob_gender=False,
        )
    return PersonalDetailOut.model_validate(detail)


def upsert_personal_details(
    db: Session, user: User, payload: PersonalDetailUpsert
) -> PersonalDetail:
    detail = db.query(PersonalDetail).filter(PersonalDetail.user_id == user.id).first()
    data = payload.model_dump()
    if detail is None:
        detail = PersonalDetail(user_id=user.id, **data)
        db.add(detail)
    else:
        for field, val in data.items():
            setattr(detail, field, val)
    touch_profile(db, user)
    db.commit()
    db.refresh(detail)
    return detail


# ---------------------------------------------------------------------------
# AI Profile Summary Generator (Strictly Grounded in User Data)
# ---------------------------------------------------------------------------

def _build_grounding_facts(full: ProfileMeOut) -> dict[str, Any]:
    return {
        "name": full.personal_details.full_name or full.account_name,
        "headline": full.profile.headline,
        "employment_status": full.profile.employment_status,
        "experience_years": full.profile.experience_years,
        "skills": [s.name for s in full.skills][:20],
        "employments": [
            {
                "job_title": e.job_title,
                "company_name": e.company_name,
                "employment_type": e.employment_type,
                "is_current": e.is_current,
            }
            for e in full.employments[:4]
        ],
        "educations": [
            {
                "degree": ed.degree,
                "specialization": ed.specialization,
                "institution": ed.institution,
                "end_year": ed.end_year,
            }
            for ed in full.educations[:3]
        ],
        "projects": [
            {
                "title": p.title,
                "role": p.role,
                "technologies": p.technologies[:6],
            }
            for p in full.projects[:4]
        ],
        "certifications": [c.name for c in full.accomplishments.certifications[:4]],
        "career_goal": (
            full.career_preferences.job_role
            or full.career_preferences.desired_job_role
            or (
                full.career_preferences.preferred_job_roles[0]
                if full.career_preferences.preferred_job_roles
                else None
            )
        ),
    }


def _fallback_summary(facts: dict[str, Any]) -> str:
    parts: list[str] = []
    name = facts.get("name")
    headline = facts.get("headline")
    edu = facts.get("educations") or []
    emps = facts.get("employments") or []
    skills = facts.get("skills") or []
    projects = facts.get("projects") or []
    goal = facts.get("career_goal")

    if emps:
        latest = emps[0]
        parts.append(
            f"{latest['job_title']} with hands-on experience at {latest['company_name']}."
        )
    elif edu:
        top_edu = edu[0]
        spec = f" in {top_edu['specialization']}" if top_edu.get("specialization") else ""
        inst = f" from {top_edu['institution']}" if top_edu.get("institution") else ""
        parts.append(f"{top_edu['degree']}{spec} graduate{inst}.")
    elif headline:
        parts.append(f"{headline}.")
    elif name:
        parts.append(f"Motivated professional ({name}) building a career in technology.")

    if skills:
        parts.append(f"Proficient in {', '.join(skills[:8])}.")
    if projects:
        proj_titles = ", ".join(p["title"] for p in projects[:2])
        parts.append(f"Key project work includes {proj_titles}.")
    if goal:
        parts.append(f"Seeking opportunities as a {goal}.")

    summary = " ".join(parts).strip()
    if not summary:
        summary = "Add your skills, education, projects, or work experience to generate a personalized summary."
    return summary[:1000]


def generate_profile_summary(db: Session, user: User) -> SummaryGenerateOut:
    """Generate a concise professional summary strictly from saved user profile data."""
    full = get_full_profile(db, user)
    facts = _build_grounding_facts(full)

    has_any_facts = any(
        [
            facts["headline"],
            facts["skills"],
            facts["employments"],
            facts["educations"],
            facts["projects"],
            facts["certifications"],
            facts["career_goal"],
        ]
    )
    if not has_any_facts:
        return SummaryGenerateOut(
            summary=_fallback_summary(facts),
            source="template",
        )

    try:
        from app.agents.llm_factory import get_llm

        llm = get_llm()
        prompt = (
            "Write a concise, recruiter-ready professional profile summary (3 to 4 sentences, "
            "maximum 900 characters, plain text without bullet points or markdown) using ONLY "
            "the verified candidate facts in the JSON below. "
            "STRICT RULE: Do NOT invent, exaggerate, or add any skill, degree, company, job title, "
            "years of experience, certification, or achievement not explicitly present in the JSON.\n\n"
            f"Candidate facts:\n{json.dumps(facts)}"
        )
        response = llm.invoke(prompt)
        text = str(response.content).strip()
        if text and len(text) >= 20:
            return SummaryGenerateOut(summary=text[:1000], source="ai")
    except Exception:
        logger.debug("Falling back to deterministic profile summary for user_id=%s", user.id)

    return SummaryGenerateOut(summary=_fallback_summary(facts), source="template")


# ---------------------------------------------------------------------------
# Profile Photo Upload, Retrieval, Deletion & Recruiter Visibility View
# ---------------------------------------------------------------------------

def _detect_image_mime(content: bytes) -> str | None:
    """Detect image MIME type from magic bytes for JPG, PNG, and WEBP."""
    if content.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if content.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(content) >= 12 and content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        return "image/webp"
    return None


def _media_type_for_path(file_path: Path) -> str:
    ext = file_path.suffix.lower()
    if ext in {".jpg", ".jpeg"}:
        return "image/jpeg"
    if ext == ".png":
        return "image/png"
    if ext == ".webp":
        return "image/webp"
    return "application/octet-stream"


def _resolve_owned_photo_path(user_id: int, stored_path: str | None) -> Path:
    if not stored_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile photo not found",
        )
    user_root = (PROFILE_PHOTO_UPLOAD_ROOT / f"user_{user_id}").resolve()
    candidate = Path(stored_path).resolve()
    if not candidate.is_relative_to(user_root) or not candidate.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile photo not found",
        )
    return candidate


def _remove_photo_file(user_id: int, stored_path: str | None) -> None:
    if not stored_path:
        return
    try:
        user_root = (PROFILE_PHOTO_UPLOAD_ROOT / f"user_{user_id}").resolve()
        candidate = Path(stored_path).resolve()
        if candidate.is_relative_to(user_root):
            candidate.unlink(missing_ok=True)
    except OSError:
        logger.warning("Failed to remove previous profile photo file for user_id=%s", user_id)


def upload_profile_photo(db: Session, user: User, file: UploadFile) -> UserProfile:
    """Validate, store, and persist a user's profile photo (JPG, JPEG, PNG, WEBP <= 2 MB)."""
    original_name = Path(file.filename or "").name
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_PHOTO_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Please upload a JPG, JPEG, PNG, or WEBP file.",
        )

    if file.content_type and file.content_type.lower() not in (
        ALLOWED_PHOTO_MIME_TYPES | {"application/octet-stream"}
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image MIME type. Please upload a JPG, JPEG, PNG, or WEBP image.",
        )

    file.file.seek(0)
    content = file.file.read(MAX_PROFILE_PHOTO_BYTES + 1)
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )
    if len(content) > MAX_PROFILE_PHOTO_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Profile photo exceeds maximum allowed size of 2 MB.",
        )

    detected_mime = _detect_image_mime(content)
    expected_mimes = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".webp": "image/webp",
    }
    if detected_mime is None or detected_mime != expected_mimes.get(ext):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or corrupted image file. Please upload a valid JPG, PNG, or WEBP image.",
        )

    user_dir = PROFILE_PHOTO_UPLOAD_ROOT / f"user_{user.id}"
    user_dir.mkdir(parents=True, exist_ok=True)
    dest_path = user_dir / f"{uuid.uuid4().hex}{ext}"
    dest_path.write_bytes(content)

    profile = touch_profile(db, user)
    old_path = profile.profile_photo_path
    profile.profile_photo_path = str(dest_path)
    profile.profile_photo_url = f"/api/profile/photo?v={uuid.uuid4().hex[:10]}"

    try:
        db.commit()
    except Exception:
        db.rollback()
        dest_path.unlink(missing_ok=True)
        raise

    db.refresh(profile)
    if old_path and old_path != str(dest_path):
        _remove_photo_file(user.id, old_path)
    return profile


def get_profile_photo_file(db: Session, user: User) -> tuple[Path, str]:
    """Return the authenticated user's own profile photo file path and media type."""
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile photo not found",
        )
    file_path = _resolve_owned_photo_path(user.id, profile.profile_photo_path)
    return file_path, _media_type_for_path(file_path)


def delete_profile_photo(db: Session, user: User) -> None:
    """Remove the authenticated user's profile photo from DB and storage."""
    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    if profile is None or not profile.profile_photo_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile photo not found",
        )
    old_path = profile.profile_photo_path
    profile.profile_photo_path = None
    profile.profile_photo_url = None
    profile.updated_at = datetime.now(timezone.utc)
    db.commit()
    _remove_photo_file(user.id, old_path)


def get_recruiter_profile(db: Session, target_user_id: int) -> RecruiterProfileOut:
    """Return a recruiter-facing candidate profile, enforcing public visibility."""
    target_user = db.query(User).filter(User.id == target_user_id).first()
    if target_user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Candidate profile not found",
        )

    profile = db.query(UserProfile).filter(UserProfile.user_id == target_user_id).first()
    visibility = profile.visibility if profile else "public"
    if visibility != "public":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This candidate profile is private",
        )

    personal = db.query(PersonalDetail).filter(PersonalDetail.user_id == target_user_id).first()
    display_name = (personal.full_name if personal and personal.full_name else target_user.name)
    location_parts = (
        [p for p in (personal.current_city, personal.state, personal.country) if p]
        if personal
        else []
    )

    skills_rows = (
        db.query(ProfileSkill)
        .filter(ProfileSkill.user_id == target_user_id)
        .order_by(ProfileSkill.id.asc())
        .all()
    )
    skills = [s.name for s in skills_rows] or (list(profile.skills) if profile and profile.skills else [])

    employments = (
        db.query(ProfileEmployment)
        .filter(ProfileEmployment.user_id == target_user_id)
        .order_by(desc(ProfileEmployment.is_current), desc(ProfileEmployment.id))
        .all()
    )
    educations = (
        db.query(ProfileEducation)
        .filter(ProfileEducation.user_id == target_user_id)
        .order_by(desc(ProfileEducation.is_pursuing), desc(ProfileEducation.end_year), desc(ProfileEducation.id))
        .all()
    )
    projects = (
        db.query(ProfileProject)
        .filter(ProfileProject.user_id == target_user_id)
        .order_by(desc(ProfileProject.is_current), desc(ProfileProject.id))
        .all()
    )
    career_pref = db.query(CareerPreference).filter(CareerPreference.user_id == target_user_id).first()
    career_pref_out = _build_career_preference_out(target_user, career_pref, profile)

    photo_url = None
    if profile and profile.profile_photo_path:
        photo_url = f"/api/profile/recruiter/{target_user_id}/photo"

    show_contact = bool(personal and personal.show_contact_to_recruiters)
    return RecruiterProfileOut(
        user_id=target_user_id,
        display_name=display_name,
        headline=profile.headline if profile else None,
        profile_summary=profile.profile_summary if profile else None,
        visibility=visibility,
        profile_photo_url=photo_url,
        location=", ".join(location_parts) if location_parts else None,
        email=(personal.email or target_user.email) if show_contact else None,
        mobile=personal.mobile if (show_contact and personal) else None,
        skills=skills,
        employments=employments,
        educations=educations,
        projects=projects,
        career_preferences=career_pref_out,
    )


def get_recruiter_profile_photo_file(db: Session, target_user_id: int) -> tuple[Path, str]:
    """Return a candidate's profile photo for recruiter view only when profile is public."""
    profile = db.query(UserProfile).filter(UserProfile.user_id == target_user_id).first()
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Profile photo not found",
        )
    if profile.visibility != "public":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This candidate profile is private",
        )
    file_path = _resolve_owned_photo_path(target_user_id, profile.profile_photo_path)
    return file_path, _media_type_for_path(file_path)
