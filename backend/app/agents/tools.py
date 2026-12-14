import json
import logging
from typing import Any

from fastapi import HTTPException
from langchain_core.runnables import RunnableConfig
from langchain_core.tools import tool
from sqlalchemy.orm import Session

from app.database.session import SessionLocal
from app.models.application import ApplicationStatus
from app.models.job import Job
from app.models.user import User
from app.schemas.job import JobSearchRequest
from app.services import (
    application_service,
    job_service,
    match_service,
    resume_service,
)

logger = logging.getLogger(__name__)

_MAX_JOBS_RETURNED = 10


def _resolve_user(db: Session, config: RunnableConfig | None) -> User:
    """Resolve the authenticated User from runtime config, never from LLM arguments."""
    cfg = config or {}
    configurable = cfg.get("configurable") or {}
    raw_user_id = configurable.get("user_id")
    if raw_user_id is None:
        raw_user_id = cfg.get("user_id")
    if raw_user_id is None:
        raise ValueError("User context is missing from runtime configuration.")

    user = db.query(User).filter(User.id == int(raw_user_id)).first()
    if user is None:
        raise ValueError("Authenticated user not found.")
    return user


def _format_error(action: str, exc: Exception) -> str:
    """Return a clean, human-readable error message without any stack trace."""
    if isinstance(exc, HTTPException):
        return f"Unable to {action}: {exc.detail}"
    logger.warning("Agent tool error during %s: %s", action, exc)
    return f"Unable to {action}: {exc}"


@tool
def search_jobs(
    role: str,
    location: str | None = None,
    filters: dict[str, Any] | None = None,
    config: RunnableConfig = None,
) -> str:
    """Search live jobs by role, optional location, and optional filters (remote, experience)."""
    db = SessionLocal()
    try:
        user = _resolve_user(db, config)
        filter_dict = filters if isinstance(filters, dict) else {}
        request = JobSearchRequest(
            role=role,
            location=location,
            remote=bool(filter_dict.get("remote", False)),
            experience=(
                str(filter_dict["experience"])
                if filter_dict.get("experience") is not None
                else None
            ),
        )
        response = job_service.search(db, user, request)
        if not response.jobs:
            return response.message or "No jobs found."

        compact = [
            {
                "id": item.id,
                "title": item.title,
                "company": item.company,
                "location": item.location,
                "salary_text": item.salary_text,
                "match_score": item.match_score,
                "matched_skills": item.matched_skills[:8],
                "missing_skills": item.missing_skills[:8],
                "apply_url": item.apply_url,
                "note": item.note,
            }
            for item in response.jobs[:_MAX_JOBS_RETURNED]
        ]
        return json.dumps(compact)
    except Exception as exc:
        return _format_error("search jobs", exc)
    finally:
        db.close()


@tool
def get_resume(config: RunnableConfig = None) -> str:
    """Get the current user's active resume skills and years of experience."""
    db = SessionLocal()
    try:
        user = _resolve_user(db, config)
        resume = resume_service.get_active_resume(db, user)
        if resume is None:
            return "no resume uploaded"

        return json.dumps(
            {
                "resume_id": resume.id,
                "filename": resume.filename,
                "skills": list(resume.skills or []),
                "experience_years": resume.experience_years,
            }
        )
    except Exception as exc:
        return _format_error("get resume", exc)
    finally:
        db.close()


@tool
def match_jobs(job_ids: list[int], config: RunnableConfig = None) -> str:
    """Calculate match scores and matched/missing skills for specific job IDs."""
    db = SessionLocal()
    try:
        user = _resolve_user(db, config)
        resume = resume_service.get_active_resume(db, user)
        if resume is None:
            return "no resume uploaded"
        if not job_ids:
            return "No job IDs provided."

        rows = db.query(Job).filter(Job.id.in_(job_ids)).all()
        by_id = {row.id: row for row in rows}
        ordered_jobs = [by_id[jid] for jid in job_ids if jid in by_id]
        if not ordered_jobs:
            return "No matching jobs found."

        paired = match_service.match_many(db, user, resume, ordered_jobs)
        compact = [
            {
                "job_id": job.id,
                "title": job.title,
                "company": job.company,
                "match_score": match_data["match_score"],
                "matched_skills": match_data["matched_skills"],
                "missing_skills": match_data["missing_skills"],
                "note": match_data["note"],
            }
            for job, match_data in paired
        ]
        return json.dumps(compact)
    except Exception as exc:
        return _format_error("match jobs", exc)
    finally:
        db.close()


@tool
def skill_gap(job_id: int, config: RunnableConfig = None) -> str:
    """Get missing skills and improvement suggestions for a specific job ID."""
    db = SessionLocal()
    try:
        user = _resolve_user(db, config)
        gap = match_service.skill_gap(db, user, job_id)
        compact = {
            "job_id": gap["job_id"],
            "title": gap["title"],
            "match_score": gap["match_score"],
            "missing_skills": gap["missing_skills"],
            "suggestions": gap["suggestions"][:8],
            "note": gap["note"],
        }
        return json.dumps(compact)
    except Exception as exc:
        return _format_error("analyze skill gap", exc)
    finally:
        db.close()


@tool
def save_job(job_id: int, config: RunnableConfig = None) -> str:
    """Save/bookmark a job for the current user by job ID."""
    db = SessionLocal()
    try:
        user = _resolve_user(db, config)
        saved = application_service.save_job(db, user, job_id)
        if saved.job is not None:
            return f"Saved job '{saved.job.title}' at {saved.job.company}."
        return f"Saved job {job_id}."
    except Exception as exc:
        return _format_error("save job", exc)
    finally:
        db.close()


@tool
def list_applications(status: str | None = None, config: RunnableConfig = None) -> str:
    """List the current user's job applications, optionally filtered by status."""
    db = SessionLocal()
    try:
        user = _resolve_user(db, config)
        parsed_status: ApplicationStatus | None = None
        if status is not None and status.strip():
            try:
                parsed_status = ApplicationStatus(status.strip().lower())
            except ValueError:
                valid = ", ".join(item.value for item in ApplicationStatus)
                return f"Invalid status '{status}'. Valid statuses: {valid}."

        apps = application_service.list_applications(db, user, app_status=parsed_status)
        if not apps:
            return "No applications found."

        compact = [
            {
                "id": app.id,
                "job_id": app.job_id,
                "title": app.job.title if app.job else None,
                "company": app.job.company if app.job else None,
                "status": app.status.value,
                "notes": app.notes,
                "applied_at": app.applied_at.isoformat() if app.applied_at else None,
            }
            for app in apps[:20]
        ]
        return json.dumps(compact)
    except Exception as exc:
        return _format_error("list applications", exc)
    finally:
        db.close()


ALL_TOOLS = [
    search_jobs,
    get_resume,
    match_jobs,
    skill_gap,
    save_job,
    list_applications,
]
