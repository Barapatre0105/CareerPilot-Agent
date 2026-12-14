from fastapi import APIRouter, Depends, File, Query, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy import desc
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database.session import get_db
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
    AchievementCreate,
    AchievementOut,
    AchievementUpdate,
    CareerBreakCreate,
    CareerBreakOut,
    CareerBreakUpdate,
    CareerPreferenceOut,
    CareerPreferenceUpsert,
    CertificationCreate,
    CertificationOut,
    CertificationUpdate,
    EducationCreate,
    EducationOut,
    EducationUpdate,
    EmploymentCreate,
    EmploymentOut,
    EmploymentUpdate,
    FreelanceCreate,
    FreelanceOut,
    FreelanceUpdate,
    InternshipCreate,
    InternshipOut,
    InternshipUpdate,
    ITSkillCreate,
    ITSkillOut,
    ITSkillUpdate,
    LanguageCreate,
    LanguageOut,
    LanguageUpdate,
    MembershipCreate,
    MembershipOut,
    MembershipUpdate,
    PatentCreate,
    PatentOut,
    PatentUpdate,
    PersonalDetailOut,
    PersonalDetailUpsert,
    ProfileCompletionOut,
    ProfileMeOut,
    ProfileMeUpdate,
    ProfileOut,
    ProfilePhotoOut,
    ProfileUpdate,
    ProjectCreate,
    ProjectOut,
    ProjectUpdate,
    PublicationCreate,
    PublicationOut,
    PublicationUpdate,
    RecruiterProfileOut,
    ReferenceCreate,
    ReferenceOut,
    ReferenceUpdate,
    SkillCreate,
    SkillOut,
    SkillUpdate,
    SummaryGenerateOut,
    TrainingCreate,
    TrainingOut,
    TrainingUpdate,
    VolunteerCreate,
    VolunteerOut,
    VolunteerUpdate,
)
from app.schemas.resume import ApplyParsedResumeRequest, ResumeOut
from app.services import profile_service, resume_service

router = APIRouter(prefix="/api/profile", tags=["Profile"])


# ---------------------------------------------------------------------------
# Legacy-compatible & Core Profile Endpoints
# ---------------------------------------------------------------------------

@router.get("", response_model=ProfileOut)
def get_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileOut:
    """Return the authenticated user's career profile."""
    return profile_service.get_profile(db, current_user)


@router.put("", response_model=ProfileOut)
def upsert_profile(
    payload: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserProfile:
    """Create or update the authenticated user's career profile."""
    return profile_service.upsert_profile(db, current_user, payload)


@router.get("/me", response_model=ProfileMeOut)
def get_my_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileMeOut:
    """Return the complete aggregated job seeker profile."""
    return profile_service.get_full_profile(db, current_user)


@router.put("/me", response_model=ProfileOut)
def update_my_profile(
    payload: ProfileMeUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> UserProfile:
    """Update headline, summary, visibility, employment status, and core profile fields."""
    return profile_service.update_profile_me(db, current_user, payload)


@router.get("/completion", response_model=ProfileCompletionOut)
def get_profile_completion(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileCompletionOut:
    """Return dynamic profile completion percentage, section statuses, and suggestions."""
    return profile_service.compute_completion(db, current_user)


@router.post("/summary/generate", response_model=SummaryGenerateOut)
def generate_summary(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SummaryGenerateOut:
    """Generate a grounded professional summary from the user's saved profile."""
    return profile_service.generate_profile_summary(db, current_user)


# ---------------------------------------------------------------------------
# Profile Photo Upload, Retrieval, Delete & Recruiter Visibility View
# ---------------------------------------------------------------------------

@router.post("/photo", response_model=ProfilePhotoOut, status_code=status.HTTP_201_CREATED)
def upload_profile_photo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfilePhotoOut:
    """Upload or replace the authenticated user's profile photo."""
    profile = profile_service.upload_profile_photo(db, current_user, file)
    return ProfilePhotoOut(
        profile_photo_url=profile.profile_photo_url,
        detail="Profile photo uploaded.",
    )


@router.put("/photo", response_model=ProfilePhotoOut)
def replace_profile_photo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfilePhotoOut:
    """Replace the authenticated user's profile photo."""
    profile = profile_service.upload_profile_photo(db, current_user, file)
    return ProfilePhotoOut(
        profile_photo_url=profile.profile_photo_url,
        detail="Profile photo updated.",
    )


@router.get("/photo")
def get_my_profile_photo(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FileResponse:
    """Return the authenticated user's own profile photo."""
    file_path, media_type = profile_service.get_profile_photo_file(db, current_user)
    return FileResponse(
        path=file_path,
        media_type=media_type,
        headers={"Cache-Control": "private, no-cache"},
    )


@router.delete("/photo")
def delete_my_profile_photo(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Delete the authenticated user's profile photo."""
    profile_service.delete_profile_photo(db, current_user)
    return {"detail": "Profile photo removed"}


@router.get("/recruiter/{user_id}", response_model=RecruiterProfileOut)
def get_recruiter_candidate_profile(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> RecruiterProfileOut:
    """Return a recruiter-facing candidate profile when visibility is public."""
    return profile_service.get_recruiter_profile(db, user_id)


@router.get("/recruiter/{user_id}/photo")
def get_recruiter_candidate_photo(
    user_id: int,
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> FileResponse:
    """Return a candidate's profile photo for recruiter view when visibility is public."""
    file_path, media_type = profile_service.get_recruiter_profile_photo_file(db, user_id)
    return FileResponse(
        path=file_path,
        media_type=media_type,
        headers={"Cache-Control": "private, no-cache"},
    )


# ---------------------------------------------------------------------------
# Profile Resume Upload, Download, Parse Review & Delete
# ---------------------------------------------------------------------------

@router.post("/resume", response_model=ResumeOut, status_code=status.HTTP_201_CREATED)
def upload_profile_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Resume:
    """Upload or replace the active resume from the profile dashboard."""
    resume = resume_service.upload(db, current_user, file, activate_new=True)
    profile_service.touch_profile(db, current_user)
    db.commit()
    db.refresh(resume)
    return resume


@router.get("/resume", response_model=list[ResumeOut])
def list_profile_resumes(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Resume]:
    """List resumes uploaded by the authenticated user."""
    return resume_service.list_resumes(db, current_user)


@router.get("/resume/download")
def download_active_resume(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FileResponse:
    """Securely download the authenticated user's active resume."""
    resume, file_path = resume_service.get_resume_file_for_download(db, current_user)
    return FileResponse(
        path=file_path,
        filename=resume.filename,
        media_type=resume.content_type or "application/octet-stream",
    )


@router.get("/resume/{resume_id}/download")
def download_resume_by_id(
    resume_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FileResponse:
    """Securely download a specific resume owned by the authenticated user."""
    resume, file_path = resume_service.get_resume_file_for_download(
        db, current_user, resume_id=resume_id
    )
    return FileResponse(
        path=file_path,
        filename=resume.filename,
        media_type=resume.content_type or "application/octet-stream",
    )


@router.post("/resume/{resume_id}/apply-parsed")
def apply_parsed_resume(
    resume_id: int,
    payload: ApplyParsedResumeRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, int | str]:
    """Save user-reviewed parsed resume fields into the profile."""
    counts = resume_service.apply_parsed_data(db, current_user, resume_id, payload)
    profile_service.touch_profile(db, current_user)
    db.commit()
    return {"detail": "Parsed resume data saved to profile", **counts}


@router.delete("/resume")
def delete_active_profile_resume(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Delete the active resume for the authenticated user."""
    active = resume_service.get_active_resume(db, current_user)
    if active is None:
        return {"detail": "No active resume to delete"}
    resume_service.delete(db, current_user, active.id)
    profile_service.touch_profile(db, current_user)
    db.commit()
    return {"detail": "Resume deleted"}


@router.delete("/resume/{resume_id}")
def delete_profile_resume_by_id(
    resume_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Delete a specific user-owned resume."""
    resume_service.delete(db, current_user, resume_id)
    profile_service.touch_profile(db, current_user)
    db.commit()
    return {"detail": "Resume deleted"}


# ---------------------------------------------------------------------------
# Key Skills
# ---------------------------------------------------------------------------

@router.get("/skills/suggestions", response_model=list[str])
def get_skill_suggestions(
    q: str = Query(default="", max_length=100),
    _: User = Depends(get_current_user),
) -> list[str]:
    """Return searchable skill suggestions."""
    return profile_service.suggest_skills(q)


@router.get("/skills", response_model=list[SkillOut])
def list_skills(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ProfileSkill]:
    return profile_service.list_owned(
        db, current_user, ProfileSkill, (ProfileSkill.id.asc(),)
    )


@router.post("/skills", response_model=list[SkillOut], status_code=status.HTTP_201_CREATED)
def add_skills(
    payload: SkillCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ProfileSkill]:
    return profile_service.add_skills(db, current_user, payload)


@router.put("/skills/{skill_id}", response_model=SkillOut)
def update_skill(
    skill_id: int,
    payload: SkillUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileSkill:
    return profile_service.update_skill(db, current_user, skill_id, payload)


@router.delete("/skills/{skill_id}")
def delete_skill(
    skill_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_skill(db, current_user, skill_id)
    return {"detail": "Skill deleted"}


# ---------------------------------------------------------------------------
# Employment
# ---------------------------------------------------------------------------

@router.get("/employment", response_model=list[EmploymentOut])
def list_employment(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ProfileEmployment]:
    return profile_service.list_owned(
        db,
        current_user,
        ProfileEmployment,
        (
            desc(ProfileEmployment.is_current),
            desc(ProfileEmployment.leaving_date),
            desc(ProfileEmployment.joining_date),
            desc(ProfileEmployment.id),
        ),
    )


@router.post("/employment", response_model=EmploymentOut, status_code=status.HTTP_201_CREATED)
def create_employment(
    payload: EmploymentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileEmployment:
    return profile_service.create_owned(db, current_user, ProfileEmployment, payload)


@router.put("/employment/{item_id}", response_model=EmploymentOut)
def update_employment(
    item_id: int,
    payload: EmploymentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileEmployment:
    return profile_service.update_owned(
        db, current_user, ProfileEmployment, item_id, payload, "Employment"
    )


@router.delete("/employment/{item_id}")
def delete_employment(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(
        db, current_user, ProfileEmployment, item_id, "Employment"
    )
    return {"detail": "Employment record deleted"}


# ---------------------------------------------------------------------------
# Education
# ---------------------------------------------------------------------------

@router.get("/education", response_model=list[EducationOut])
def list_education(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ProfileEducation]:
    return profile_service.list_owned(
        db,
        current_user,
        ProfileEducation,
        (
            desc(ProfileEducation.is_pursuing),
            desc(ProfileEducation.end_year),
            desc(ProfileEducation.start_year),
            desc(ProfileEducation.id),
        ),
    )


@router.post("/education", response_model=EducationOut, status_code=status.HTTP_201_CREATED)
def create_education(
    payload: EducationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileEducation:
    return profile_service.create_owned(db, current_user, ProfileEducation, payload)


@router.put("/education/{item_id}", response_model=EducationOut)
def update_education(
    item_id: int,
    payload: EducationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileEducation:
    return profile_service.update_owned(
        db, current_user, ProfileEducation, item_id, payload, "Education"
    )


@router.delete("/education/{item_id}")
def delete_education(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(
        db, current_user, ProfileEducation, item_id, "Education"
    )
    return {"detail": "Education record deleted"}


# ---------------------------------------------------------------------------
# IT Skills
# ---------------------------------------------------------------------------

@router.get("/it-skills", response_model=list[ITSkillOut])
def list_it_skills(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ProfileITSkill]:
    return profile_service.list_owned(
        db, current_user, ProfileITSkill, (desc(ProfileITSkill.id),)
    )


@router.post("/it-skills", response_model=ITSkillOut, status_code=status.HTTP_201_CREATED)
def create_it_skill(
    payload: ITSkillCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileITSkill:
    return profile_service.create_owned(db, current_user, ProfileITSkill, payload)


@router.put("/it-skills/{item_id}", response_model=ITSkillOut)
def update_it_skill(
    item_id: int,
    payload: ITSkillUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileITSkill:
    return profile_service.update_owned(
        db, current_user, ProfileITSkill, item_id, payload, "IT skill"
    )


@router.delete("/it-skills/{item_id}")
def delete_it_skill(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(
        db, current_user, ProfileITSkill, item_id, "IT skill"
    )
    return {"detail": "IT skill deleted"}


# ---------------------------------------------------------------------------
# Projects
# ---------------------------------------------------------------------------

@router.get("/projects", response_model=list[ProjectOut])
def list_projects(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[ProfileProject]:
    return profile_service.list_owned(
        db,
        current_user,
        ProfileProject,
        (
            desc(ProfileProject.is_current),
            desc(ProfileProject.end_date),
            desc(ProfileProject.start_date),
            desc(ProfileProject.id),
        ),
    )


@router.post("/projects", response_model=ProjectOut, status_code=status.HTTP_201_CREATED)
def create_project(
    payload: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileProject:
    return profile_service.create_owned(db, current_user, ProfileProject, payload)


@router.put("/projects/{item_id}", response_model=ProjectOut)
def update_project(
    item_id: int,
    payload: ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileProject:
    return profile_service.update_owned(
        db, current_user, ProfileProject, item_id, payload, "Project"
    )


@router.delete("/projects/{item_id}")
def delete_project(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(db, current_user, ProfileProject, item_id, "Project")
    return {"detail": "Project deleted"}


# ---------------------------------------------------------------------------
# Accomplishments (Certifications, Achievements, Publications, Patents, Trainings)
# ---------------------------------------------------------------------------

@router.get("/accomplishments", response_model=AccomplishmentsOut)
def list_all_accomplishments(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AccomplishmentsOut:
    return profile_service.get_full_profile(db, current_user).accomplishments


@router.get("/accomplishments/certifications", response_model=list[CertificationOut])
def list_certifications(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
) -> list[ProfileCertification]:
    return profile_service.list_owned(
        db, current_user, ProfileCertification, (desc(ProfileCertification.issue_date), desc(ProfileCertification.id))
    )


@router.post(
    "/accomplishments/certifications",
    response_model=CertificationOut,
    status_code=status.HTTP_201_CREATED,
)
def create_certification(
    payload: CertificationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileCertification:
    return profile_service.create_owned(db, current_user, ProfileCertification, payload)


@router.put("/accomplishments/certifications/{item_id}", response_model=CertificationOut)
def update_certification(
    item_id: int,
    payload: CertificationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileCertification:
    return profile_service.update_owned(
        db, current_user, ProfileCertification, item_id, payload, "Certification"
    )


@router.delete("/accomplishments/certifications/{item_id}")
def delete_certification(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(
        db, current_user, ProfileCertification, item_id, "Certification"
    )
    return {"detail": "Certification deleted"}


@router.get("/accomplishments/achievements", response_model=list[AchievementOut])
def list_achievements(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
) -> list[ProfileAchievement]:
    return profile_service.list_owned(
        db, current_user, ProfileAchievement, (desc(ProfileAchievement.date), desc(ProfileAchievement.id))
    )


@router.post(
    "/accomplishments/achievements",
    response_model=AchievementOut,
    status_code=status.HTTP_201_CREATED,
)
def create_achievement(
    payload: AchievementCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileAchievement:
    return profile_service.create_owned(db, current_user, ProfileAchievement, payload)


@router.put("/accomplishments/achievements/{item_id}", response_model=AchievementOut)
def update_achievement(
    item_id: int,
    payload: AchievementUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileAchievement:
    return profile_service.update_owned(
        db, current_user, ProfileAchievement, item_id, payload, "Achievement"
    )


@router.delete("/accomplishments/achievements/{item_id}")
def delete_achievement(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(
        db, current_user, ProfileAchievement, item_id, "Achievement"
    )
    return {"detail": "Achievement deleted"}


@router.get("/accomplishments/publications", response_model=list[PublicationOut])
def list_publications(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
) -> list[ProfilePublication]:
    return profile_service.list_owned(
        db, current_user, ProfilePublication, (desc(ProfilePublication.publication_date), desc(ProfilePublication.id))
    )


@router.post(
    "/accomplishments/publications",
    response_model=PublicationOut,
    status_code=status.HTTP_201_CREATED,
)
def create_publication(
    payload: PublicationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfilePublication:
    return profile_service.create_owned(db, current_user, ProfilePublication, payload)


@router.put("/accomplishments/publications/{item_id}", response_model=PublicationOut)
def update_publication(
    item_id: int,
    payload: PublicationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfilePublication:
    return profile_service.update_owned(
        db, current_user, ProfilePublication, item_id, payload, "Publication"
    )


@router.delete("/accomplishments/publications/{item_id}")
def delete_publication(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(
        db, current_user, ProfilePublication, item_id, "Publication"
    )
    return {"detail": "Publication deleted"}


@router.get("/accomplishments/patents", response_model=list[PatentOut])
def list_patents(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
) -> list[ProfilePatent]:
    return profile_service.list_owned(
        db, current_user, ProfilePatent, (desc(ProfilePatent.date), desc(ProfilePatent.id))
    )


@router.post(
    "/accomplishments/patents",
    response_model=PatentOut,
    status_code=status.HTTP_201_CREATED,
)
def create_patent(
    payload: PatentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfilePatent:
    return profile_service.create_owned(db, current_user, ProfilePatent, payload)


@router.put("/accomplishments/patents/{item_id}", response_model=PatentOut)
def update_patent(
    item_id: int,
    payload: PatentUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfilePatent:
    return profile_service.update_owned(
        db, current_user, ProfilePatent, item_id, payload, "Patent"
    )


@router.delete("/accomplishments/patents/{item_id}")
def delete_patent(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(db, current_user, ProfilePatent, item_id, "Patent")
    return {"detail": "Patent deleted"}


@router.get("/accomplishments/trainings", response_model=list[TrainingOut])
def list_trainings(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
) -> list[ProfileTraining]:
    return profile_service.list_owned(
        db, current_user, ProfileTraining, (desc(ProfileTraining.completion_date), desc(ProfileTraining.id))
    )


@router.post(
    "/accomplishments/trainings",
    response_model=TrainingOut,
    status_code=status.HTTP_201_CREATED,
)
def create_training(
    payload: TrainingCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileTraining:
    return profile_service.create_owned(db, current_user, ProfileTraining, payload)


@router.put("/accomplishments/trainings/{item_id}", response_model=TrainingOut)
def update_training(
    item_id: int,
    payload: TrainingUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileTraining:
    return profile_service.update_owned(
        db, current_user, ProfileTraining, item_id, payload, "Training"
    )


@router.delete("/accomplishments/trainings/{item_id}")
def delete_training(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(
        db, current_user, ProfileTraining, item_id, "Training"
    )
    return {"detail": "Training deleted"}


# ---------------------------------------------------------------------------
# Career Preferences & Personal Details (One-to-One)
# ---------------------------------------------------------------------------

@router.get("/career-preferences", response_model=CareerPreferenceOut)
def get_career_preferences(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CareerPreferenceOut:
    return profile_service.get_career_preferences(db, current_user)


@router.put("/career-preferences", response_model=CareerPreferenceOut)
@router.post("/career-preferences", response_model=CareerPreferenceOut)
def upsert_career_preferences(
    payload: CareerPreferenceUpsert,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> CareerPreference:
    return profile_service.upsert_career_preferences(db, current_user, payload)


@router.delete("/career-preferences")
def delete_career_preferences(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_career_preferences(db, current_user)
    return {"detail": "Career preferences cleared"}


@router.get("/personal-details", response_model=PersonalDetailOut)
def get_personal_details(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PersonalDetailOut:
    return profile_service.get_personal_details(db, current_user)


@router.put("/personal-details", response_model=PersonalDetailOut)
@router.post("/personal-details", response_model=PersonalDetailOut)
def upsert_personal_details(
    payload: PersonalDetailUpsert,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PersonalDetail:
    return profile_service.upsert_personal_details(db, current_user, payload)


# ---------------------------------------------------------------------------
# Languages & Additional Profile Sections
# ---------------------------------------------------------------------------

@router.get("/languages", response_model=list[LanguageOut])
def list_languages(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
) -> list[ProfileLanguage]:
    return profile_service.list_owned(
        db, current_user, ProfileLanguage, (ProfileLanguage.id.asc(),)
    )


@router.post("/languages", response_model=LanguageOut, status_code=status.HTTP_201_CREATED)
def create_language(
    payload: LanguageCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileLanguage:
    return profile_service.create_owned(db, current_user, ProfileLanguage, payload)


@router.put("/languages/{item_id}", response_model=LanguageOut)
def update_language(
    item_id: int,
    payload: LanguageUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileLanguage:
    return profile_service.update_owned(
        db, current_user, ProfileLanguage, item_id, payload, "Language"
    )


@router.delete("/languages/{item_id}")
def delete_language(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(db, current_user, ProfileLanguage, item_id, "Language")
    return {"detail": "Language deleted"}


@router.get("/internships", response_model=list[InternshipOut])
def list_internships(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
) -> list[ProfileInternship]:
    return profile_service.list_owned(
        db, current_user, ProfileInternship, (desc(ProfileInternship.start_date), desc(ProfileInternship.id))
    )


@router.post("/internships", response_model=InternshipOut, status_code=status.HTTP_201_CREATED)
def create_internship(
    payload: InternshipCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileInternship:
    return profile_service.create_owned(db, current_user, ProfileInternship, payload)


@router.put("/internships/{item_id}", response_model=InternshipOut)
def update_internship(
    item_id: int,
    payload: InternshipUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileInternship:
    return profile_service.update_owned(
        db, current_user, ProfileInternship, item_id, payload, "Internship"
    )


@router.delete("/internships/{item_id}")
def delete_internship(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(
        db, current_user, ProfileInternship, item_id, "Internship"
    )
    return {"detail": "Internship deleted"}


@router.get("/freelance", response_model=list[FreelanceOut])
def list_freelance(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
) -> list[ProfileFreelance]:
    return profile_service.list_owned(
        db, current_user, ProfileFreelance, (desc(ProfileFreelance.start_date), desc(ProfileFreelance.id))
    )


@router.post("/freelance", response_model=FreelanceOut, status_code=status.HTTP_201_CREATED)
def create_freelance(
    payload: FreelanceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileFreelance:
    return profile_service.create_owned(db, current_user, ProfileFreelance, payload)


@router.put("/freelance/{item_id}", response_model=FreelanceOut)
def update_freelance(
    item_id: int,
    payload: FreelanceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileFreelance:
    return profile_service.update_owned(
        db, current_user, ProfileFreelance, item_id, payload, "Freelance experience"
    )


@router.delete("/freelance/{item_id}")
def delete_freelance(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(
        db, current_user, ProfileFreelance, item_id, "Freelance experience"
    )
    return {"detail": "Freelance experience deleted"}


@router.get("/volunteer", response_model=list[VolunteerOut])
def list_volunteer(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
) -> list[ProfileVolunteer]:
    return profile_service.list_owned(
        db, current_user, ProfileVolunteer, (desc(ProfileVolunteer.start_date), desc(ProfileVolunteer.id))
    )


@router.post("/volunteer", response_model=VolunteerOut, status_code=status.HTTP_201_CREATED)
def create_volunteer(
    payload: VolunteerCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileVolunteer:
    return profile_service.create_owned(db, current_user, ProfileVolunteer, payload)


@router.put("/volunteer/{item_id}", response_model=VolunteerOut)
def update_volunteer(
    item_id: int,
    payload: VolunteerUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileVolunteer:
    return profile_service.update_owned(
        db, current_user, ProfileVolunteer, item_id, payload, "Volunteer experience"
    )


@router.delete("/volunteer/{item_id}")
def delete_volunteer(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(
        db, current_user, ProfileVolunteer, item_id, "Volunteer experience"
    )
    return {"detail": "Volunteer experience deleted"}


@router.get("/memberships", response_model=list[MembershipOut])
def list_memberships(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
) -> list[ProfileMembership]:
    return profile_service.list_owned(
        db, current_user, ProfileMembership, (desc(ProfileMembership.id),)
    )


@router.post("/memberships", response_model=MembershipOut, status_code=status.HTTP_201_CREATED)
def create_membership(
    payload: MembershipCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileMembership:
    return profile_service.create_owned(db, current_user, ProfileMembership, payload)


@router.put("/memberships/{item_id}", response_model=MembershipOut)
def update_membership(
    item_id: int,
    payload: MembershipUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileMembership:
    return profile_service.update_owned(
        db, current_user, ProfileMembership, item_id, payload, "Membership"
    )


@router.delete("/memberships/{item_id}")
def delete_membership(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(
        db, current_user, ProfileMembership, item_id, "Membership"
    )
    return {"detail": "Membership deleted"}


@router.get("/references", response_model=list[ReferenceOut])
def list_references(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
) -> list[ProfileReference]:
    return profile_service.list_owned(
        db, current_user, ProfileReference, (desc(ProfileReference.id),)
    )


@router.post("/references", response_model=ReferenceOut, status_code=status.HTTP_201_CREATED)
def create_reference(
    payload: ReferenceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileReference:
    return profile_service.create_owned(db, current_user, ProfileReference, payload)


@router.put("/references/{item_id}", response_model=ReferenceOut)
def update_reference(
    item_id: int,
    payload: ReferenceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileReference:
    return profile_service.update_owned(
        db, current_user, ProfileReference, item_id, payload, "Reference"
    )


@router.delete("/references/{item_id}")
def delete_reference(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(
        db, current_user, ProfileReference, item_id, "Reference"
    )
    return {"detail": "Reference deleted"}


@router.get("/career-breaks", response_model=list[CareerBreakOut])
def list_career_breaks(
    db: Session = Depends(get_db), current_user: User = Depends(get_current_user)
) -> list[ProfileCareerBreak]:
    return profile_service.list_owned(
        db, current_user, ProfileCareerBreak, (desc(ProfileCareerBreak.start_date), desc(ProfileCareerBreak.id))
    )


@router.post("/career-breaks", response_model=CareerBreakOut, status_code=status.HTTP_201_CREATED)
def create_career_break(
    payload: CareerBreakCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileCareerBreak:
    return profile_service.create_owned(db, current_user, ProfileCareerBreak, payload)


@router.put("/career-breaks/{item_id}", response_model=CareerBreakOut)
def update_career_break(
    item_id: int,
    payload: CareerBreakUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProfileCareerBreak:
    return profile_service.update_owned(
        db, current_user, ProfileCareerBreak, item_id, payload, "Career break"
    )


@router.delete("/career-breaks/{item_id}")
def delete_career_break(
    item_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    profile_service.delete_owned(
        db, current_user, ProfileCareerBreak, item_id, "Career break"
    )
    return {"detail": "Career break deleted"}
