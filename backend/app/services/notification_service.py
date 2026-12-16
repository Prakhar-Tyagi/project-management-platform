from math import ceil
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.authz import authorize
from app.models.notification import Notification
from app.models.user import User
from app.schemas.notification import NotificationListResponse


def create_notification(
    db: Session,
    *,
    recipient_id: int,
    actor_id: Optional[int],
    title: str,
    message: str,
    notification_type: str,
    project_id: Optional[int] = None,
    task_id: Optional[int] = None,
) -> Optional[Notification]:
    """Create a notification, skipping self-notifications and unread duplicates."""
    if actor_id is not None and recipient_id == actor_id:
        return None

    existing_unread = db.scalar(
        select(Notification).where(
            Notification.recipient_id == recipient_id,
            Notification.notification_type == notification_type,
            Notification.project_id == project_id,
            Notification.task_id == task_id,
            Notification.message == message,
            Notification.is_read.is_(False),
        )
    )
    if existing_unread is not None:
        return existing_unread

    notification = Notification(
        recipient_id=recipient_id,
        title=title,
        message=message,
        notification_type=notification_type,
        project_id=project_id,
        task_id=task_id,
    )
    db.add(notification)
    return notification


def list_notifications(
    db: Session,
    current_user: User,
    *,
    page: int = 1,
    page_size: int = 20,
) -> NotificationListResponse:
    """List notifications belonging to the authenticated user, newest first."""
    base_stmt = select(Notification).where(
        Notification.recipient_id == current_user.id
    )
    total = db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0

    items_stmt = (
        base_stmt.order_by(
            Notification.created_at.desc(), Notification.id.desc()
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = list(db.scalars(items_stmt).all())
    total_pages = ceil(total / page_size) if total > 0 else 0

    return NotificationListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_unread_count(db: Session, current_user: User) -> int:
    """Return the count of unread notifications for the authenticated user."""
    count = db.scalar(
        select(func.count(Notification.id)).where(
            Notification.recipient_id == current_user.id,
            Notification.is_read.is_(False),
        )
    )
    return int(count or 0)


def mark_as_read(
    db: Session, current_user: User, notification_id: int
) -> Notification:
    """Mark a single notification as read if owned by the authenticated user."""
    notification = db.scalar(
        select(Notification).where(Notification.id == notification_id)
    )
    if notification is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )

    authorize(current_user, "notification:update", notification)

    if not notification.is_read:
        notification.is_read = True
        db.commit()
        db.refresh(notification)

    return notification


def mark_all_as_read(db: Session, current_user: User) -> int:
    """Mark all unread notifications for the authenticated user as read."""
    result = db.execute(
        update(Notification)
        .where(
            Notification.recipient_id == current_user.id,
            Notification.is_read.is_(False),
        )
        .values(is_read=True)
    )
    db.commit()
    return int(result.rowcount or 0)
