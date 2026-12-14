from datetime import datetime, timedelta, timezone
import hashlib
import json
import threading
import time
from typing import Any

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.job import Job
from app.models.saved_job import SavedJob
from app.models.user import User
from app.providers.base import ProviderError
from app.providers.factory import get_provider
from app.schemas.job import JobResult, JobSearchRequest, JobSearchResponse, NormalizedJob
from app.services import match_service, resume_service

_cache_lock = threading.Lock()
_search_cache: dict[str, tuple[float, list[int]]] = {}


def clear_search_cache() -> None:
    """Clear the in-memory job search TTL cache."""
    with _cache_lock:
        _search_cache.clear()


def _build_cache_key(request: JobSearchRequest) -> str:
    """Create a stable hash key from provider, role, location, and optional filters."""
    payload = {
        "provider": settings.JOB_API_PROVIDER,
        "role": request.role.strip().lower(),
        "location": (request.location or "").strip().lower(),
        "remote": bool(request.remote),
        "experience": (request.experience or "").strip().lower(),
    }
    raw = json.dumps(payload, sort_keys=True)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _get_cached_job_ids(cache_key: str) -> list[int] | None:
    """Return cached job IDs if present and younger than JOB_SEARCH_CACHE_MINUTES."""
    now = time.monotonic()
    with _cache_lock:
        entry = _search_cache.get(cache_key)
        if entry is None:
            return None
        expires_at, job_ids = entry
        if now >= expires_at:
            del _search_cache[cache_key]
            return None
        return list(job_ids)


def _set_cached_job_ids(cache_key: str, job_ids: list[int]) -> None:
    """Store job IDs in the TTL cache for JOB_SEARCH_CACHE_MINUTES."""
    ttl_seconds = settings.JOB_SEARCH_CACHE_MINUTES * 60.0
    expires_at = time.monotonic() + ttl_seconds
    with _cache_lock:
        _search_cache[cache_key] = (expires_at, list(job_ids))


def upsert_jobs(db: Session, normalized_jobs: list[NormalizedJob]) -> list[Job]:
    """Insert or update jobs keyed by (source, external_id) and refresh fetched_at."""
    now = datetime.now(timezone.utc)
    saved: list[Job] = []

    for item in normalized_jobs:
        existing = (
            db.query(Job)
            .filter(Job.source == item.source, Job.external_id == item.external_id)
            .first()
        )
        if existing is not None:
            existing.title = item.title
            existing.company = item.company
            existing.location = item.location
            existing.description = item.description
            existing.salary_text = item.salary_text
            existing.apply_url = item.apply_url
            existing.posted_at = item.posted_at
            existing.fetched_at = now
            saved.append(existing)
        else:
            job = Job(
                external_id=item.external_id,
                source=item.source,
                title=item.title,
                company=item.company,
                location=item.location,
                description=item.description,
                salary_text=item.salary_text,
                apply_url=item.apply_url,
                posted_at=item.posted_at,
                fetched_at=now,
            )
            db.add(job)
            saved.append(job)

    db.commit()
    for job in saved:
        db.refresh(job)
    return saved


def _to_job_result(
    job: Job,
    *,
    is_saved: bool,
    match_data: dict[str, Any] | None = None,
) -> JobResult:
    """Build a JobResult schema from a Job ORM model and optional match info."""
    return JobResult(
        id=job.id,
        external_id=job.external_id,
        source=job.source,
        title=job.title,
        company=job.company,
        location=job.location,
        description=job.description,
        salary_text=job.salary_text,
        apply_url=job.apply_url,
        posted_at=job.posted_at,
        match_score=match_data.get("match_score") if match_data else None,
        matched_skills=match_data.get("matched_skills", []) if match_data else [],
        missing_skills=match_data.get("missing_skills", []) if match_data else [],
        note=(
            match_data.get("note")
            if match_data
            else "Upload and activate a resume to see your match score."
        ),
        is_saved=is_saved,
    )


def search(db: Session, user: User, request: JobSearchRequest) -> JobSearchResponse:
    """Search live or cached jobs, upsert them, and score against the user's active resume."""
    cache_key = _build_cache_key(request)
    cached_ids = _get_cached_job_ids(cache_key)
    from_cache = False
    jobs: list[Job] = []

    if cached_ids is not None:
        if cached_ids:
            rows = db.query(Job).filter(Job.id.in_(cached_ids)).all()
            by_id = {row.id: row for row in rows}
            jobs = [by_id[jid] for jid in cached_ids if jid in by_id]
        from_cache = True
    else:
        filters: dict[str, Any] = {
            "remote": request.remote,
            "experience": request.experience,
        }
        try:
            provider = get_provider()
            normalized = provider.search(
                role=request.role,
                location=request.location,
                filters=filters,
            )
        except ProviderError as exc:
            return JobSearchResponse(
                jobs=[],
                total=0,
                cached=False,
                message=str(exc),
            )

        if not normalized:
            return JobSearchResponse(
                jobs=[],
                total=0,
                cached=False,
                message=f"No jobs found for '{request.role}'. Try broadening your search.",
            )

        jobs = upsert_jobs(db, normalized)
        _set_cached_job_ids(cache_key, [job.id for job in jobs])

    if not jobs:
        return JobSearchResponse(
            jobs=[],
            total=0,
            cached=from_cache,
            message=f"No jobs found for '{request.role}'.",
        )

    saved_job_ids = {
        row[0]
        for row in db.query(SavedJob.job_id).filter(SavedJob.user_id == user.id).all()
    }
    active_resume = resume_service.get_active_resume(db, user)

    if active_resume is not None:
        matched_pairs = match_service.match_many(db, user, active_resume, jobs)
        results = [
            _to_job_result(job, is_saved=(job.id in saved_job_ids), match_data=match_data)
            for job, match_data in matched_pairs
        ]
    else:
        results = [
            _to_job_result(job, is_saved=(job.id in saved_job_ids), match_data=None)
            for job in jobs
        ]

    return JobSearchResponse(
        jobs=results,
        total=len(results),
        cached=from_cache,
        message=None,
    )


def search_raw(db: Session, role: str, location: str | None = None) -> list[Job]:
    """Fetch live jobs from the active provider, upsert them into DB, and return Job rows."""
    provider = get_provider()
    normalized = provider.search(role=role, location=location)
    if not normalized:
        return []
    return upsert_jobs(db, normalized)


def list_jobs(db: Session, page: int = 1, size: int = 20) -> list[Job]:
    """List recently fetched jobs (within 30 days), paged and ordered newest first."""
    safe_page = max(1, page)
    safe_size = max(1, min(size, 100))
    cutoff = datetime.now(timezone.utc) - timedelta(days=30)

    return (
        db.query(Job)
        .filter(Job.fetched_at >= cutoff)
        .order_by(Job.fetched_at.desc(), Job.id.desc())
        .offset((safe_page - 1) * safe_size)
        .limit(safe_size)
        .all()
    )
