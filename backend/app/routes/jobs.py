from fastapi import APIRouter, Body, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.core.rate_limit import limit_job_search_requests
from app.database.session import get_db
from app.models.job import Job
from app.models.saved_job import SavedJob
from app.models.user import User
from app.schemas.job import (
    JobMatchOut,
    JobMatchRequest,
    JobOut,
    JobSearchRequest,
    JobSearchResponse,
    SavedJobOut,
    SaveJobRequest,
)
from app.services import application_service, job_service, match_service

router = APIRouter(prefix="/api/jobs", tags=["Jobs"])


@router.post("/search", response_model=JobSearchResponse)
def search_jobs(
    payload: JobSearchRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    _: None = Depends(limit_job_search_requests),
) -> JobSearchResponse:
    """Search live jobs and score them against the user's active resume."""
    return job_service.search(db, current_user, payload)


@router.get("", response_model=list[JobOut])
def list_jobs(
    page: int = Query(default=1, ge=1),
    size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
) -> list[Job]:
    """List recently fetched jobs (paged, newest first)."""
    return job_service.list_jobs(db, page=page, size=size)


@router.post("/match", response_model=list[JobMatchOut])
def match_jobs(
    payload: JobMatchRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[dict]:
    """Calculate match scores and skill gaps for one or more jobs."""
    return match_service.match_by_ids(
        db, current_user, payload.job_ids, resume_id=payload.resume_id
    )


@router.post("/save", response_model=SavedJobOut, status_code=status.HTTP_201_CREATED)
def save_job(
    payload: SaveJobRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> SavedJob:
    """Bookmark a job for the authenticated user."""
    return application_service.save_job(db, current_user, payload.job_id)


@router.delete("/save")
def unsave_job(
    job_id: int | None = Query(default=None, ge=1),
    payload: SaveJobRequest | None = Body(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Remove a saved job for the authenticated user."""
    target_id = job_id if job_id is not None else (payload.job_id if payload else None)
    if target_id is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="job_id is required",
        )
    application_service.unsave_job(db, current_user, target_id)
    return {"detail": "Saved job removed"}


@router.get("/saved", response_model=list[SavedJobOut])
def list_saved_jobs(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[SavedJob]:
    """List all jobs saved by the authenticated user."""
    return application_service.list_saved_jobs(db, current_user)
