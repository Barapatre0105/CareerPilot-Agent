from datetime import datetime, timezone
import logging

from sqlalchemy.orm import Session

from app.database.session import SessionLocal
from app.models.job_alert import JobAlert
from app.models.user import User
from app.services import (
    job_service,
    match_service,
    notification_service,
    resume_service,
)

logger = logging.getLogger(__name__)


def _as_utc(dt: datetime) -> datetime:
    """Normalize naive or offset-aware datetimes to UTC for safe comparison."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def run_all_alerts(db: Session | None = None) -> int:
    """Evaluate all active job alerts, notify users on new high-scoring matches, and return count."""
    owns_session = db is None
    session = db if db is not None else SessionLocal()
    notifications_created = 0

    try:
        active_alerts = (
            session.query(JobAlert).filter(JobAlert.is_active.is_(True)).all()
        )
        for alert in active_alerts:
            try:
                user = session.query(User).filter(User.id == alert.user_id).first()
                if user is None:
                    continue

                resume = resume_service.get_active_resume(session, user)
                if resume is None:
                    continue

                jobs = job_service.search_raw(session, alert.role, alert.location)
                if alert.last_checked_at is None:
                    new_jobs = jobs
                else:
                    last_checked = _as_utc(alert.last_checked_at)
                    new_jobs = [
                        job
                        for job in jobs
                        if (
                            job.fetched_at is not None
                            and _as_utc(job.fetched_at) > last_checked
                        )
                        or (
                            job.posted_at is not None
                            and _as_utc(job.posted_at) > last_checked
                        )
                    ]

                for job in new_jobs:
                    result = match_service.match_job(session, user, resume, job)
                    score = result.get("match_score")
                    if score is not None and score >= alert.min_score:
                        msg = f"New {score:.0f}% match: {job.title} at {job.company}"
                        created = notification_service.create_sync(
                            session, user_id=user.id, message=msg, job_id=job.id
                        )
                        if created is not None:
                            notifications_created += 1

                alert.last_checked_at = datetime.now(timezone.utc)
                session.commit()
            except Exception:
                session.rollback()
                logger.exception("Error processing job alert id=%s", alert.id)
                continue
    finally:
        if owns_session:
            session.close()

    return notifications_created
