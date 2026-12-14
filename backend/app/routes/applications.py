from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.database.session import get_db
from app.models.application import Application, ApplicationStatus
from app.models.user import User
from app.schemas.application import ApplicationCreate, ApplicationOut, ApplicationUpdate
from app.services import application_service

router = APIRouter(prefix="/api/applications", tags=["Applications"])


@router.get("", response_model=list[ApplicationOut])
def list_applications(
    status_filter: ApplicationStatus | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> list[Application]:
    """List the user's job applications, optionally filtered by status."""
    return application_service.list_applications(db, current_user, app_status=status_filter)


@router.post("", response_model=ApplicationOut, status_code=status.HTTP_201_CREATED)
def create_application(
    payload: ApplicationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Application:
    """Create a job application tracking record."""
    return application_service.create(
        db,
        current_user,
        job_id=payload.job_id,
        app_status=payload.status,
        notes=payload.notes,
        applied_at=payload.applied_at,
    )


@router.patch("/{app_id}", response_model=ApplicationOut)
def update_application(
    app_id: int,
    payload: ApplicationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Application:
    """Update status, notes, or applied date on an application."""
    return application_service.update(
        db,
        current_user,
        app_id=app_id,
        app_status=payload.status,
        notes=payload.notes,
        applied_at=payload.applied_at,
    )
