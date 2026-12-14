import logging
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.notification import Notification
from app.models.user import User
from app.ws import manager as ws_manager

logger = logging.getLogger(__name__)


def _serialize_notification(notification: Notification) -> dict[str, Any]:
    """Build a JSON-serializable payload for WebSocket notification delivery."""
    return {
        "id": notification.id,
        "job_id": notification.job_id,
        "message": notification.message,
        "is_read": notification.is_read,
        "created_at": notification.created_at.isoformat() if notification.created_at else None,
    }


def _create_record(
    db: Session,
    user_id: int,
    message: str,
    job_id: int | None = None,
) -> Notification | None:
    """Insert a notification unless one already exists for (user_id, job_id)."""
    if job_id is not None:
        existing = (
            db.query(Notification)
            .filter(Notification.user_id == user_id, Notification.job_id == job_id)
            .first()
        )
        if existing is not None:
            return None

    notification = Notification(
        user_id=user_id,
        job_id=job_id,
        message=message,
        is_read=False,
    )
    db.add(notification)
    db.commit()
    db.refresh(notification)
    return notification


async def create(
    db: Session,
    user_id: int,
    message: str,
    job_id: int | None = None,
) -> Notification | None:
    """Create a notification (deduplicated per job) and push to online WebSocket clients."""
    notification = _create_record(db, user_id=user_id, message=message, job_id=job_id)
    if notification is None:
        return None

    payload = _serialize_notification(notification)
    try:
        await ws_manager.send(user_id, payload)
    except Exception:
        logger.debug("WebSocket send failed for user_id=%s", user_id)

    return notification


def create_sync(
    db: Session,
    user_id: int,
    message: str,
    job_id: int | None = None,
) -> Notification | None:
    """Synchronous notification creation for background scheduler jobs with WS push."""
    notification = _create_record(db, user_id=user_id, message=message, job_id=job_id)
    if notification is None:
        return None

    payload = _serialize_notification(notification)
    ws_manager.send_sync(user_id, payload)

    return notification


def mark_read(db: Session, user: User, notification_id: int) -> Notification:
    """Verify ownership and mark a notification as read."""
    notification = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.user_id == user.id)
        .first()
    )
    if notification is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found",
        )
    notification.is_read = True
    db.commit()
    db.refresh(notification)
    return notification


def list_notifications(db: Session, user: User) -> list[Notification]:
    """Return all notifications for the user, newest first."""
    return (
        db.query(Notification)
        .filter(Notification.user_id == user.id)
        .order_by(Notification.created_at.desc(), Notification.id.desc())
        .all()
    )
