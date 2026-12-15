from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.project import ProjectMember
from app.models.task import Task, TaskStatus
from app.models.user import User
from app.schemas.dashboard import DashboardStatsResponse


def get_dashboard_stats(
    db: Session, current_user: User
) -> DashboardStatsResponse:
    """Compute project and task statistics scoped to the user's memberships."""
    user_project_ids = select(ProjectMember.project_id).where(
        ProjectMember.user_id == current_user.id
    )

    total_projects = (
        db.scalar(
            select(func.count(func.distinct(ProjectMember.project_id))).where(
                ProjectMember.user_id == current_user.id
            )
        )
        or 0
    )

    row = db.execute(
        select(
            func.count(Task.id).label("total_tasks"),
            func.coalesce(
                func.sum(case((Task.status == TaskStatus.COMPLETED, 1), else_=0)),
                0,
            ).label("completed_tasks"),
            func.coalesce(
                func.sum(case((Task.status != TaskStatus.COMPLETED, 1), else_=0)),
                0,
            ).label("pending_tasks"),
            func.count(
                func.distinct(
                    case(
                        (Task.status != TaskStatus.COMPLETED, Task.project_id),
                        else_=None,
                    )
                )
            ).label("active_projects"),
        ).where(Task.project_id.in_(user_project_ids))
    ).one()

    return DashboardStatsResponse(
        total_projects=int(total_projects),
        active_projects=int(row.active_projects or 0),
        total_tasks=int(row.total_tasks or 0),
        completed_tasks=int(row.completed_tasks or 0),
        pending_tasks=int(row.pending_tasks or 0),
    )

