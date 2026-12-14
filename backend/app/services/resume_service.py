from pathlib import Path
import re
import uuid

from docx import Document as DocxDocument
from fastapi import HTTPException, UploadFile, status
from pypdf import PdfReader
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.job_match import JobMatch
from app.models.profile_sections import (
    PersonalDetail,
    ProfileEducation,
    ProfileEmployment,
    ProfileSkill,
)
from app.models.resume import Resume
from app.models.user import User
from app.models.user_profile import UserProfile
from app.schemas.resume import ApplyParsedResumeRequest
from app.services.resume_parser import parse_resume_text
from app.services.skill_extractor import (
    extract_experience_years,
    extract_skills,
    normalize_skill,
    normalize_skills,
)

ALLOWED_RESUME_EXTENSIONS = {".pdf", ".docx", ".doc"}
RESUME_UPLOAD_ROOT = Path("uploads") / "resumes"
_PRINTABLE_ASCII_RE = re.compile(rb"[A-Za-z0-9@.,:;+/\-() \t\r\n]{4,}")


def _extract_text_from_pdf(file_path: Path) -> str:
    """Extract text from a PDF using PyMuPDF when installed, otherwise pypdf."""
    try:
        import fitz  # type: ignore[import-not-found]

        with fitz.open(file_path) as doc:
            return "\n".join(page.get_text("text") for page in doc).strip()
    except ImportError:
        reader = PdfReader(str(file_path))
        return "\n".join((page.extract_text() or "") for page in reader.pages).strip()


def _extract_text_from_docx(file_path: Path) -> str:
    """Extract paragraph and table text from a DOCX file using python-docx."""
    doc = DocxDocument(str(file_path))
    parts: list[str] = [p.text for p in doc.paragraphs if p.text and p.text.strip()]
    for table in doc.tables:
        for row in table.rows:
            row_text = " ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
            if row_text:
                parts.append(row_text)
    return "\n".join(parts).strip()


def _extract_text_from_doc(file_path: Path) -> str:
    """Extract text from a .doc file (supports OOXML-in-.doc or legacy binary/plain text)."""
    try:
        return _extract_text_from_docx(file_path)
    except Exception:
        raw = file_path.read_bytes()
        chunks = [m.group(0).decode("latin-1", errors="ignore").strip() for m in _PRINTABLE_ASCII_RE.finditer(raw)]
        filtered = [c for c in chunks if len(c) >= 4 and any(ch.isalpha() for ch in c)]
        return "\n".join(filtered).strip()


def _extract_resume_text(file_path: Path, ext: str) -> str:
    """Dispatch text extraction based on validated resume extension."""
    if ext == ".pdf":
        return _extract_text_from_pdf(file_path)
    if ext == ".docx":
        return _extract_text_from_docx(file_path)
    if ext == ".doc":
        return _extract_text_from_doc(file_path)
    return ""


def _get_owned_resume(db: Session, user: User, resume_id: int) -> Resume:
    """Load a resume owned by the user or raise 404."""
    resume = (
        db.query(Resume)
        .filter(Resume.id == resume_id, Resume.user_id == user.id)
        .first()
    )
    if resume is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found",
        )
    return resume


def upload(
    db: Session,
    user: User,
    file: UploadFile,
    *,
    activate_new: bool = False,
) -> Resume:
    """Validate, store, parse, and save a user's uploaded PDF, DOC, or DOCX resume."""
    original_name = Path(file.filename or "").name
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_RESUME_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported resume format. Please upload a PDF, DOC, or DOCX file.",
        )

    max_bytes = settings.MAX_RESUME_MB * 1024 * 1024
    file.file.seek(0)
    content = file.file.read(max_bytes + 1)
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded resume file is empty.",
        )
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Resume exceeds maximum allowed size of {settings.MAX_RESUME_MB} MB.",
        )

    user_dir = RESUME_UPLOAD_ROOT / f"user_{user.id}"
    user_dir.mkdir(parents=True, exist_ok=True)
    safe_filename = f"{uuid.uuid4().hex}{ext}"
    dest_path = user_dir / safe_filename
    dest_path.write_bytes(content)

    try:
        extracted_text = _extract_resume_text(dest_path, ext)
    except Exception as exc:
        dest_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Resume file is unreadable or corrupted.",
        ) from exc

    if not extracted_text or not extracted_text.strip():
        dest_path.unlink(missing_ok=True)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Resume appears to be unreadable or scanned (no text could be extracted).",
        )

    parsed_data = parse_resume_text(extracted_text)
    skills = parsed_data.get("skills") or extract_skills(extracted_text)
    years = parsed_data.get("experience_years")
    if years is None:
        extracted_years = extract_experience_years(extracted_text)
        years = float(extracted_years) if extracted_years is not None else None

    has_existing = (
        db.query(Resume.id).filter(Resume.user_id == user.id).first() is not None
    )
    if activate_new and has_existing:
        db.query(Resume).filter(Resume.user_id == user.id).update(
            {Resume.is_active: False}, synchronize_session=False
        )

    resume = Resume(
        user_id=user.id,
        filename=original_name or safe_filename,
        file_path=str(dest_path),
        file_size=len(content),
        content_type=file.content_type,
        extracted_text=extracted_text,
        skills=skills,
        experience_years=years,
        parsed_data=parsed_data,
        is_active=True if activate_new else (not has_existing),
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)
    return resume


def list_resumes(db: Session, user: User) -> list[Resume]:
    """Return all resumes belonging to the user, newest first."""
    return (
        db.query(Resume)
        .filter(Resume.user_id == user.id)
        .order_by(Resume.created_at.desc(), Resume.id.desc())
        .all()
    )


def get_active_resume(db: Session, user: User) -> Resume | None:
    """Return the user's currently active resume, or fallback to newest if any exists."""
    active = (
        db.query(Resume)
        .filter(Resume.user_id == user.id, Resume.is_active.is_(True))
        .first()
    )
    if active is not None:
        return active
    return (
        db.query(Resume)
        .filter(Resume.user_id == user.id)
        .order_by(Resume.created_at.desc(), Resume.id.desc())
        .first()
    )


def get_resume_file_for_download(
    db: Session, user: User, resume_id: int | None = None
) -> tuple[Resume, Path]:
    """Return an owned resume and its verified on-disk path for download."""
    if resume_id is not None:
        resume = _get_owned_resume(db, user, resume_id)
    else:
        resume = get_active_resume(db, user)
        if resume is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No resume uploaded yet",
            )

    resolved_root = RESUME_UPLOAD_ROOT.resolve()
    resolved_file = Path(resume.file_path).resolve()
    if resolved_root not in resolved_file.parents and resolved_file != resolved_root:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid resume file location",
        )
    if not resolved_file.exists() or not resolved_file.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume file not found on disk",
        )
    return resume, resolved_file


def activate(db: Session, user: User, resume_id: int) -> Resume:
    """Mark the selected resume as the user's sole active resume."""
    target = _get_owned_resume(db, user, resume_id)
    db.query(Resume).filter(
        Resume.user_id == user.id, Resume.id != target.id
    ).update({Resume.is_active: False}, synchronize_session=False)
    target.is_active = True
    db.commit()
    db.refresh(target)
    return target


def update_skills(db: Session, user: User, resume_id: int, skills: list[str]) -> Resume:
    """Normalize and save edited skills, clearing stale cached matches for this resume."""
    resume = _get_owned_resume(db, user, resume_id)
    resume.skills = normalize_skills(skills)
    db.query(JobMatch).filter(JobMatch.resume_id == resume.id).delete(
        synchronize_session=False
    )
    db.commit()
    db.refresh(resume)
    return resume


def apply_parsed_data(
    db: Session,
    user: User,
    resume_id: int,
    payload: ApplyParsedResumeRequest,
) -> dict[str, int]:
    """Persist user-reviewed parsed resume fields into profile, personal details, skills, education, and employment."""
    resume = _get_owned_resume(db, user, resume_id)

    profile = db.query(UserProfile).filter(UserProfile.user_id == user.id).first()
    if profile is None:
        profile = UserProfile(user_id=user.id, skills=[], preferred_roles=[])
        db.add(profile)
        db.flush()

    if payload.experience_years is not None and (
        payload.overwrite_existing or profile.experience_years is None
    ):
        profile.experience_years = payload.experience_years

    # Update PersonalDetail
    personal = db.query(PersonalDetail).filter(PersonalDetail.user_id == user.id).first()
    if personal is None:
        personal = PersonalDetail(user_id=user.id)
        db.add(personal)
        db.flush()

    if payload.name and (payload.overwrite_existing or not personal.full_name):
        personal.full_name = payload.name.strip()
    if payload.email and (payload.overwrite_existing or not personal.email):
        personal.email = payload.email.strip()
    if payload.phone and (payload.overwrite_existing or not personal.mobile):
        personal.mobile = payload.phone.strip()

    # Merge key skills into profile_skills and sync UserProfile.skills
    skills_added = 0
    existing_norm = {
        row.normalized_name: row
        for row in db.query(ProfileSkill).filter(ProfileSkill.user_id == user.id).all()
    }
    for raw_skill in payload.skills:
        norm = normalize_skill(raw_skill)
        if not norm or norm in existing_norm:
            continue
        skill_row = ProfileSkill(
            user_id=user.id,
            name=raw_skill.strip(),
            normalized_name=norm,
        )
        db.add(skill_row)
        existing_norm[norm] = skill_row
        skills_added += 1

    all_skill_names = [row.name for row in existing_norm.values()]
    profile.skills = normalize_skills(all_skill_names)
    resume.skills = normalize_skills(payload.skills or resume.skills or [])

    education_added = 0
    existing_edu_keys = {
        (e.degree.lower(), e.institution.lower())
        for e in db.query(ProfileEducation).filter(ProfileEducation.user_id == user.id).all()
    }
    for edu in payload.education:
        if not edu.degree.strip():
            continue
        key = (edu.degree.strip().lower(), (edu.institution or "").strip().lower())
        if key in existing_edu_keys:
            continue
        db.add(
            ProfileEducation(
                user_id=user.id,
                education_level=edu.education_level or "Graduation",
                degree=edu.degree.strip(),
                specialization=edu.specialization,
                institution=edu.institution.strip() or "Not specified",
                start_year=edu.start_year,
                end_year=edu.end_year,
            )
        )
        existing_edu_keys.add(key)
        education_added += 1

    employment_added = 0
    existing_emp_keys = {
        (e.job_title.lower(), e.company_name.lower())
        for e in db.query(ProfileEmployment).filter(ProfileEmployment.user_id == user.id).all()
    }
    for exp in payload.experience:
        if not exp.job_title.strip():
            continue
        key = (exp.job_title.strip().lower(), (exp.company_name or "").strip().lower())
        if key in existing_emp_keys:
            continue
        db.add(
            ProfileEmployment(
                user_id=user.id,
                company_name=exp.company_name.strip() or "Not specified",
                job_title=exp.job_title.strip(),
                employment_type=exp.employment_type or "Full-time",
                location=exp.location,
                description=exp.description,
                skills_used=[],
            )
        )
        existing_emp_keys.add(key)
        employment_added += 1

    if employment_added > 0 and not profile.employment_status:
        profile.employment_status = "employed"

    resume.parsed_data = {
        "name": payload.name,
        "email": payload.email,
        "phone": payload.phone,
        "skills": payload.skills,
        "experience_years": payload.experience_years,
        "education": [e.model_dump() for e in payload.education],
        "experience": [e.model_dump() for e in payload.experience],
    }

    db.commit()
    return {
        "skills_added": skills_added,
        "education_added": education_added,
        "employment_added": employment_added,
    }


def delete(db: Session, user: User, resume_id: int) -> None:
    """Delete resume file from disk, remove match/resume rows, and promote newest if needed."""
    resume = _get_owned_resume(db, user, resume_id)
    was_active = resume.is_active
    file_path = Path(resume.file_path)

    file_path.unlink(missing_ok=True)
    db.query(JobMatch).filter(JobMatch.resume_id == resume.id).delete(
        synchronize_session=False
    )
    db.delete(resume)
    db.flush()

    if was_active:
        newest = (
            db.query(Resume)
            .filter(Resume.user_id == user.id)
            .order_by(Resume.created_at.desc(), Resume.id.desc())
            .first()
        )
        if newest is not None:
            newest.is_active = True

    db.commit()
