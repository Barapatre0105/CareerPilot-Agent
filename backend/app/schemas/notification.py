from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class NotificationOut(BaseModel):
    """Serialized notification record."""

    id: int
    job_id: int | None = None
    message: str
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NotificationListOut(BaseModel):
    """List of user notifications with unread count."""

    items: list[NotificationOut] = Field(default_factory=list)
    unread_count: int = 0
