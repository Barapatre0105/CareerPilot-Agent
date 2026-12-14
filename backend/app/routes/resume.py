from fastapi import APIRouter, Depends, File, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database.session import get_db
from app.models.resume import Resume
from app.models.user import User
from app.schemas.resume import ResumeOut, SkillsUpdate
from app.services import resume_service

router = APIRouter(prefix="/api/resume", tags=["Resume"])


@router.post("/upload", response_model=ResumeOut, status_code=status.HTTP_201_CREATED)
def upload_resume(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Resume:
    """Upload and parse a PDF or DOCX resume for the authenticated user."""
    return resume_service.upload(db, current_user, file)


@router.get("", response_model=list[ResumeOut])
def list_resumes(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Resume]:
    """List all resumes uploaded by the authenticated user."""
    return resume_service.list_resumes(db, current_user)


@router.patch("/{resume_id}/activate", response_model=ResumeOut)
def activate_resume(
    resume_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Resume:
    """Mark one of the user's resumes as active."""
    return resume_service.activate(db, current_user, resume_id)


@router.patch("/{resume_id}/skills", response_model=ResumeOut)
def update_resume_skills(
    resume_id: int,
    payload: SkillsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Resume:
    """Update extracted skills on a user-owned resume."""
    return resume_service.update_skills(db, current_user, resume_id, payload.skills)


@router.get("/{resume_id}/download")
def download_resume(
    resume_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> FileResponse:
    """Securely download a user-owned resume file."""
    resume, file_path = resume_service.get_resume_file_for_download(
        db, current_user, resume_id=resume_id
    )
    return FileResponse(
        path=file_path,
        filename=resume.filename,
        media_type=resume.content_type or "application/octet-stream",
    )


@router.delete("/{resume_id}")
def delete_resume(
    resume_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Delete a user-owned resume file and extracted data."""
    resume_service.delete(db, current_user, resume_id)
    return {"detail": "Resume deleted"}
