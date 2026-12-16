from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict


class NotificationResponse(BaseModel):
    """Schema for returning a user notification."""

    id: int
    recipient_id: int
    title: str
    message: str
    notification_type: str
    project_id: Optional[int]
    task_id: Optional[int]
    is_read: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class NotificationListResponse(BaseModel):
    """Paginated list of user notifications."""

    items: List[NotificationResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class UnreadCountResponse(BaseModel):
    """Schema for unread notification count."""

    unread_count: int


class MarkAllReadResponse(BaseModel):
    """Schema for bulk mark-as-read response."""

    updated_count: int
