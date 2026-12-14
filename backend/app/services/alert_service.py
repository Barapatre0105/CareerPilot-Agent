from datetime import datetime, timezone
import logging

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.job_alert import JobAlert
from app.models.notification import Notification
from app.models.user import User
from app.providers.base import ProviderError
from app.providers.factory import get_provider
from app.schemas.alert import JobAlertCreate, JobAlertUpdate
from app.services import job_service, match_service, notification_service, resume_service

logger = logging.getLogger(__name__)


def _get_owned_alert(db: Session, user: User, alert_id: int) -> JobAlert:
    """Load a job alert owned by the user or raise HTTP 404."""
    alert = (
        db.query(JobAlert)
        .filter(JobAlert.id == alert_id, JobAlert.user_id == user.id)
        .first()
    )
    if alert is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Job alert not found",
        )
    return alert


def list_alerts(db: Session, user: User) -> list[JobAlert]:
    """Return all job alerts configured by the user, newest first."""
    return (
        db.query(JobAlert)
        .filter(JobAlert.user_id == user.id)
        .order_by(JobAlert.id.desc())
        .all()
    )


def create_alert(db: Session, user: User, payload: JobAlertCreate) -> JobAlert:
    """Create a new job alert for the user."""
    alert = JobAlert(
        user_id=user.id,
        role=payload.role,
        location=payload.location,
        min_score=payload.min_score,
        is_active=payload.is_active,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert


def update_alert(
    db: Session,
    user: User,
    alert_id: int,
    payload: JobAlertUpdate | None = None,
) -> JobAlert:
    """Update an existing user-owned job alert, or toggle is_active if no fields provided."""
    alert = _get_owned_alert(db, user, alert_id)
    if payload is None or (
        payload.role is None
        and payload.location is None
        and payload.min_score is None
        and payload.is_active is None
    ):
        alert.is_active = not alert.is_active
    else:
        if payload.role is not None:
            alert.role = payload.role
        if payload.location is not None:
            alert.location = payload.location
        if payload.min_score is not None:
            alert.min_score = payload.min_score
        if payload.is_active is not None:
            alert.is_active = payload.is_active

    db.commit()
    db.refresh(alert)
    return alert


def delete_alert(db: Session, user: User, alert_id: int) -> None:
    """Delete a user-owned job alert."""
    alert = _get_owned_alert(db, user, alert_id)
    db.delete(alert)
    db.commit()


def run_alert(db: Session, alert: JobAlert) -> list[Notification]:
    """Execute one job alert check: fetch jobs, score against active resume, notify above threshold."""
    if not alert.is_active:
        return []

    user = db.query(User).filter(User.id == alert.user_id).first()
    if user is None:
        return []

    try:
        provider = get_provider()
        normalized = provider.search(role=alert.role, location=alert.location)
    except ProviderError as exc:
        logger.warning("Alert id=%s search failed: %s", alert.id, exc)
        return []

    created_notifications: list[Notification] = []
    if normalized:
        jobs = job_service.upsert_jobs(db, normalized)
        active_resume = resume_service.get_active_resume(db, user)

        if active_resume is not None:
            for job in jobs:
                match_data = match_service.match_job(db, user, active_resume, job)
                score = match_data.get("match_score")
                if score is not None and score >= alert.min_score:
                    msg = f"New {score:.0f}% match: {job.title} at {job.company}"
                    notif = notification_service.create_sync(
                        db, user_id=user.id, message=msg, job_id=job.id
                    )
                    if notif is not None:
                        created_notifications.append(notif)

    alert.last_checked_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(alert)
    return created_notifications
