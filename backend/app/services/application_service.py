from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models.application import Application, ApplicationStatus
from app.models.job import Job
from app.models.saved_job import SavedJob
from app.models.user import User


def _ensure_job_exists(db: Session, job_id: int) -> Job:
    """Verify a job exists or raise HTTP 404."""
    job = db.query(Job).filter(Job.id == job_id).first()
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job not found",
        )
    return job


def save_job(db: Session, user: User, job_id: int) -> SavedJob:
    """Bookmark a job for the user, raising 409 if it is already saved."""
    _ensure_job_exists(db, job_id)
    saved = SavedJob(user_id=user.id, job_id=job_id)
    db.add(saved)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Job is already saved",
        ) from exc

    db.refresh(saved)
    return (
        db.query(SavedJob)
        .options(joinedload(SavedJob.job))
        .filter(SavedJob.id == saved.id)
        .first()
        or saved
    )


def unsave_job(db: Session, user: User, job_id: int) -> None:
    """Remove a saved job for the user."""
    saved = (
        db.query(SavedJob)
        .filter(SavedJob.user_id == user.id, SavedJob.job_id == job_id)
        .first()
    )
    if saved is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Saved job not found",
        )
    db.delete(saved)
    db.commit()


def list_saved_jobs(db: Session, user: User) -> list[SavedJob]:
    """List all jobs saved by the user, newest first."""
    return (
        db.query(SavedJob)
        .options(joinedload(SavedJob.job))
        .filter(SavedJob.user_id == user.id)
        .order_by(SavedJob.saved_at.desc(), SavedJob.id.desc())
        .all()
    )


def create(
    db: Session,
    user: User,
    job_id: int,
    app_status: ApplicationStatus = ApplicationStatus.SAVED,
    notes: str | None = None,
    applied_at: datetime | None = None,
) -> Application:
    """Create a tracked application record for an existing job."""
    _ensure_job_exists(db, job_id)

    effective_applied_at = applied_at
    if app_status == ApplicationStatus.APPLIED and effective_applied_at is None:
        effective_applied_at = datetime.now(timezone.utc)

    application = Application(
        user_id=user.id,
        job_id=job_id,
        status=app_status,
        notes=notes,
        applied_at=effective_applied_at,
    )
    db.add(application)
    db.commit()
    db.refresh(application)
    return (
        db.query(Application)
        .options(joinedload(Application.job))
        .filter(Application.id == application.id)
        .first()
        or application
    )


def update(
    db: Session,
    user: User,
    app_id: int,
    app_status: ApplicationStatus | None = None,
    notes: str | None = None,
    applied_at: datetime | None = None,
) -> Application:
    """Update status, notes, or applied_at on a user-owned application."""
    application = (
        db.query(Application)
        .options(joinedload(Application.job))
        .filter(Application.id == app_id, Application.user_id == user.id)
        .first()
    )
    if application is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )

    if app_status is not None:
        application.status = app_status
        if (
            app_status == ApplicationStatus.APPLIED
            and application.applied_at is None
            and applied_at is None
        ):
            application.applied_at = datetime.now(timezone.utc)

    if notes is not None:
        application.notes = notes

    if applied_at is not None:
        application.applied_at = applied_at

    application.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(application)
    return application


def list_applications(
    db: Session,
    user: User,
    app_status: ApplicationStatus | None = None,
) -> list[Application]:
    """List user applications, optionally filtered by ApplicationStatus."""
    query = (
        db.query(Application)
        .options(joinedload(Application.job))
        .filter(Application.user_id == user.id)
    )
    if app_status is not None:
        query = query.filter(Application.status == app_status)
    return query.order_by(Application.updated_at.desc(), Application.id.desc()).all()
