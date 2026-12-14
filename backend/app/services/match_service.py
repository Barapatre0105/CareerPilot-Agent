import json
import logging
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.job import Job
from app.models.job_match import JobMatch
from app.models.resume import Resume
from app.models.user import User
from app.services import resume_service
from app.services.skill_extractor import extract_skills_weighted, normalize_skills

logger = logging.getLogger(__name__)

_SKILL_SUGGESTIONS: dict[str, str] = {
    "python": "Practice data structures, scripting, and building small CLI or API projects in Python.",
    "sql": "Practice JOINs, window functions, CTEs, and aggregations on real relational datasets.",
    "power bi": "Build an interactive KPI dashboard with DAX measures and Power Query transformations.",
    "excel": "Master pivot tables, XLOOKUP/INDEX-MATCH, and data cleaning formulas.",
    "tableau": "Create multi-chart interactive dashboards with calculated fields and filters.",
    "react": "Build a component-driven SPA using hooks, state management, and REST API integration.",
    "fastapi": "Create a typed REST API with Pydantic schemas, dependency injection, and pytest tests.",
    "docker": "Containerize a multi-service app with a clean Dockerfile and docker-compose.yml.",
    "aws": "Learn core services (EC2, S3, IAM, RDS) and deploy a sample application.",
    "postgresql": "Practice schema design, indexing, EXPLAIN plans, and migrations with Alembic.",
    "pandas": "Work through data cleaning, grouping, merging, and time-series analysis notebooks.",
    "scikit-learn": "Build and evaluate classification/regression pipelines with cross-validation.",
    "git": "Practice branching, rebasing, pull requests, and resolving merge conflicts.",
    "typescript": "Convert a React or Node module to strict TypeScript interfaces and generics.",
    "kubernetes": "Learn pods, deployments, services, and ConfigMaps using a local cluster.",
}


def _default_suggestion(skill: str) -> str:
    return _SKILL_SUGGESTIONS.get(
        skill.lower(),
        f"Review core concepts and build a small hands-on project demonstrating {skill}.",
    )


def match_job(db: Session, user: User, resume: Resume, job: Job) -> dict[str, Any]:
    """Compute or retrieve the cached match score and skill gap for a resume and job."""
    existing = (
        db.query(JobMatch)
        .filter(JobMatch.resume_id == resume.id, JobMatch.job_id == job.id)
        .first()
    )
    if existing is not None:
        return {
            "id": existing.id,
            "job_id": existing.job_id,
            "resume_id": existing.resume_id,
            "match_score": existing.match_score,
            "matched_skills": list(existing.matched_skills or []),
            "missing_skills": list(existing.missing_skills or []),
            "note": "Not enough information" if existing.match_score is None else None,
            "created_at": existing.created_at,
        }

    required = extract_skills_weighted(job.title, job.description)
    if not required:
        return {
            "id": None,
            "job_id": job.id,
            "resume_id": resume.id,
            "match_score": None,
            "matched_skills": [],
            "missing_skills": [],
            "note": "Not enough information",
            "created_at": None,
        }

    resume_skills = set(normalize_skills(resume.skills or []))
    matched = [skill for skill in required if skill in resume_skills]
    missing = [skill for skill in required if skill not in resume_skills]

    total_weight = sum(required.values())
    matched_weight = sum(required[skill] for skill in matched)
    score = round((matched_weight / total_weight) * 100, 1) if total_weight > 0 else 0.0

    record = JobMatch(
        user_id=user.id,
        resume_id=resume.id,
        job_id=job.id,
        match_score=score,
        matched_skills=matched,
        missing_skills=missing,
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "id": record.id,
        "job_id": record.job_id,
        "resume_id": record.resume_id,
        "match_score": record.match_score,
        "matched_skills": list(record.matched_skills),
        "missing_skills": list(record.missing_skills),
        "note": None,
        "created_at": record.created_at,
    }


def match_many(
    db: Session,
    user: User,
    resume: Resume,
    jobs: list[Job],
) -> list[tuple[Job, dict[str, Any]]]:
    """Match a list of jobs against a resume and sort scored results descending (None last)."""
    paired = [(job, match_job(db, user, resume, job)) for job in jobs]
    paired.sort(
        key=lambda item: (
            item[1]["match_score"] is not None,
            item[1]["match_score"] if item[1]["match_score"] is not None else -1.0,
        ),
        reverse=True,
    )
    return paired


def match_by_ids(
    db: Session,
    user: User,
    job_ids: list[int],
    resume_id: int | None = None,
) -> list[dict[str, Any]]:
    """Match specific job IDs against a specified or active resume."""
    if resume_id is not None:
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
    else:
        resume = resume_service.get_active_resume(db, user)
        if resume is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No active resume found. Please upload and activate a resume first.",
            )

    jobs = db.query(Job).filter(Job.id.in_(job_ids)).all()
    jobs_by_id = {job.id: job for job in jobs}
    ordered_jobs = [jobs_by_id[jid] for jid in job_ids if jid in jobs_by_id]
    if not ordered_jobs:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No matching jobs found",
        )

    return [match_data for _, match_data in match_many(db, user, resume, ordered_jobs)]


def skill_gap(
    db: Session,
    user: User,
    job_id: int,
    use_llm: bool = False,
) -> dict[str, Any]:
    """Return missing skills and learning suggestions for a job against the active resume."""
    job = db.query(Job).filter(Job.id == job_id).first()
    if job is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job not found",
        )

    resume = resume_service.get_active_resume(db, user)
    if resume is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active resume found. Please upload a resume first.",
        )

    match_data = match_job(db, user, resume, job)
    missing = list(match_data["missing_skills"])
    suggestions = [
        {"skill": skill, "suggestion": _default_suggestion(skill)}
        for skill in missing
    ]

    if use_llm and missing:
        try:
            from app.agents.llm_factory import get_llm

            llm = get_llm()
            prompt = (
                "Given these missing skills for the role below, return a JSON object mapping "
                "each skill name to a concise 1-sentence learning tip.\n"
                f"Role: {job.title}\n"
                f"Missing skills: {json.dumps(missing)}"
            )
            response = llm.invoke(prompt)
            content = str(response.content).strip()
            parsed = json.loads(content)
            if isinstance(parsed, dict):
                suggestions = [
                    {
                        "skill": skill,
                        "suggestion": str(parsed.get(skill) or _default_suggestion(skill)),
                    }
                    for skill in missing
                ]
        except Exception:
            logger.debug("Falling back to static skill suggestions for job_id=%s", job_id)

    return {
        "job_id": job.id,
        "title": job.title,
        "match_score": match_data["match_score"],
        "matched_skills": match_data["matched_skills"],
        "missing_skills": missing,
        "note": match_data["note"],
        "suggestions": suggestions,
    }


def explain_top(results: list[dict[str, Any]], n: int = 3) -> list[str]:
    """Generate short Gemini explanations for top results using only title and skill lists."""
    top_items = [item for item in results if item.get("match_score") is not None][:n]
    if not top_items:
        return []

    compact_payload = [
        {
            "title": item.get("title", ""),
            "match_score": item.get("match_score"),
            "matched_skills": item.get("matched_skills", []),
            "missing_skills": item.get("missing_skills", []),
        }
        for item in top_items
    ]

    try:
        from app.agents.llm_factory import get_llm

        llm = get_llm()
        prompt = (
            "Write a concise 1-sentence fit explanation for each job below based ONLY on the "
            "provided title, match_score, matched_skills, and missing_skills. "
            "Return a JSON array of strings in the same order.\n"
            f"{json.dumps(compact_payload)}"
        )
        response = llm.invoke(prompt)
        parsed = json.loads(str(response.content).strip())
        if isinstance(parsed, list) and len(parsed) == len(top_items):
            explanations = [str(text).strip() for text in parsed]
            for item, explanation in zip(top_items, explanations):
                item["note"] = explanation
            return explanations
    except Exception:
        logger.debug("Falling back to deterministic explanations for top %s jobs", len(top_items))

    explanations: list[str] = []
    for item in top_items:
        matched_str = ", ".join(item.get("matched_skills") or []) or "none"
        missing_str = ", ".join(item.get("missing_skills") or []) or "none"
        text = (
            f"{item.get('match_score')}% match — matched: {matched_str}; missing: {missing_str}."
        )
        item["note"] = text
        explanations.append(text)
    return explanations
