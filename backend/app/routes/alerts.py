from fastapi import APIRouter, Body, Depends, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database.session import get_db
from app.models.job_alert import JobAlert
from app.models.user import User
from app.schemas.alert import JobAlertCreate, JobAlertOut, JobAlertUpdate
from app.services import alert_service

router = APIRouter(prefix="/api/alerts", tags=["Alerts"])


@router.get("", response_model=list[JobAlertOut])
def list_alerts(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[JobAlert]:
    """List all job alerts belonging to the authenticated user."""
    return alert_service.list_alerts(db, current_user)


@router.post("", response_model=JobAlertOut, status_code=status.HTTP_201_CREATED)
def create_alert(
    payload: JobAlertCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> JobAlert:
    """Create a new job alert subscription."""
    return alert_service.create_alert(db, current_user, payload)


@router.patch("/{alert_id}", response_model=JobAlertOut)
def update_alert(
    alert_id: int,
    payload: JobAlertUpdate | None = Body(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> JobAlert:
    """Update or toggle a user-owned job alert."""
    return alert_service.update_alert(db, current_user, alert_id, payload)


@router.delete("/{alert_id}")
def delete_alert(
    alert_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> dict[str, str]:
    """Delete a user-owned job alert."""
    alert_service.delete_alert(db, current_user, alert_id)
    return {"detail": "Job alert deleted"}
