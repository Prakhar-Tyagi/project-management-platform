from math import ceil
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.authz import authorize
from app.models.activity import ActivityLog
from app.models.user import User
from app.schemas.activity import ActivityListResponse


def record_activity(
    db: Session,
    *,
    actor: User,
    action: str,
    resource_type: str,
    resource_id: int,
    project_id: Optional[int],
    description: str,
    resource_name: Optional[str] = None,
) -> ActivityLog:
    """Append an immutable audit log entry inside the active transaction."""
    entry = ActivityLog(
        project_id=project_id,
        actor_id=actor.id,
        actor_name=actor.name,
        action=action,
        resource_type=resource_type,
        resource_id=resource_id,
        resource_name=resource_name,
        description=description,
    )
    db.add(entry)
    return entry


def list_project_activities(
    db: Session,
    current_user: User,
    project_id: int,
    *,
    page: int = 1,
    page_size: int = 20,
) -> ActivityListResponse:
    """List newest-first activities for a project (project members only)."""
    from app.services.project_service import get_project_or_404

    project = get_project_or_404(db, project_id)
    authorize(current_user, "project:view", project)

    base_stmt = select(ActivityLog).where(ActivityLog.project_id == project_id)
    total = db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0

    items_stmt = (
        base_stmt.order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = list(db.scalars(items_stmt).all())
    total_pages = ceil(total / page_size) if total > 0 else 0

    return ActivityListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )
