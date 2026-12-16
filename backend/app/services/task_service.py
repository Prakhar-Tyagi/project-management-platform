from math import ceil
from typing import Optional

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.authz import authorize
from app.models.project import Project
from app.models.task import Task, TaskPriority, TaskStatus
from app.models.user import User
from app.schemas.task import TaskCreate, TaskListResponse, TaskUpdate
from app.services.activity_service import record_activity
from app.services.notification_service import create_notification
from app.services.project_service import get_project_or_404


def _get_task_or_404(db: Session, task_id: int) -> Task:
    """Fetch a task with parent project and memberships loaded or raise 404."""
    stmt = (
        select(Task)
        .options(selectinload(Task.project).selectinload(Project.memberships))
        .where(Task.id == task_id)
    )
    task = db.scalar(stmt)
    if task is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Task not found.",
        )
    return task


def _validate_assignee_is_member(
    project: Project, assignee_id: Optional[int]
) -> None:
    """Ensure an assigned user is a member of the task's project."""
    if assignee_id is not None and assignee_id not in project.member_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Assignee must be a member of the project.",
        )


def create_task(
    db: Session,
    current_user: User,
    project_id: int,
    task_in: TaskCreate,
) -> Task:
    """Create a task inside a project (project members only)."""
    project = get_project_or_404(db, project_id)
    authorize(current_user, "task:create", project)
    _validate_assignee_is_member(project, task_in.assignee_id)

    task = Task(
        title=task_in.title,
        description=task_in.description,
        project_id=project.id,
        creator_id=current_user.id,
        assignee_id=task_in.assignee_id,
        priority=task_in.priority,
        status=task_in.status,
        due_date=task_in.due_date,
    )
    if task.status == TaskStatus.COMPLETED:
        authorize(current_user, "task:complete", task)

    db.add(task)
    db.flush()

    record_activity(
        db,
        actor=current_user,
        action="task.created",
        resource_type="Task",
        resource_id=task.id,
        resource_name=task.title,
        project_id=project.id,
        description=f"Created task '{task.title}'.",
    )
    if task.assignee_id is not None:
        create_notification(
            db,
            recipient_id=task.assignee_id,
            actor_id=current_user.id,
            title="New task assigned",
            message=f"You were assigned to '{task.title}' in '{project.name}'.",
            notification_type="task_assigned",
            project_id=project.id,
            task_id=task.id,
        )

    db.commit()
    return _get_task_or_404(db, task.id)


def list_project_tasks(
    db: Session,
    current_user: User,
    project_id: int,
    *,
    q: Optional[str] = None,
    status_filter: Optional[TaskStatus] = None,
    priority_filter: Optional[TaskPriority] = None,
    page: int = 1,
    page_size: int = 10,
) -> TaskListResponse:
    """List tasks for a project with search, filters, and pagination."""
    project = get_project_or_404(db, project_id)
    authorize(current_user, "project:view", project)

    base_stmt = select(Task).where(Task.project_id == project_id)
    if q:
        base_stmt = base_stmt.where(Task.title.ilike(f"%{q}%"))
    if status_filter is not None:
        base_stmt = base_stmt.where(Task.status == status_filter)
    if priority_filter is not None:
        base_stmt = base_stmt.where(Task.priority == priority_filter)

    total = db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0
    items_stmt = (
        base_stmt.order_by(Task.id.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = list(db.scalars(items_stmt).all())
    total_pages = ceil(total / page_size) if total > 0 else 0

    return TaskListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_task(db: Session, current_user: User, task_id: int) -> Task:
    """Retrieve a single task (project members only)."""
    task = _get_task_or_404(db, task_id)
    authorize(current_user, "project:view", task.project)
    return task


def update_task(
    db: Session,
    current_user: User,
    task_id: int,
    task_in: TaskUpdate,
) -> Task:
    """Update a task (creator or assignee only)."""
    task = _get_task_or_404(db, task_id)
    authorize(current_user, "task:update", task)

    old_assignee_id = task.assignee_id
    updates = task_in.model_dump(exclude_unset=True)
    if "assignee_id" in updates:
        _validate_assignee_is_member(task.project, updates["assignee_id"])

    for field, value in updates.items():
        setattr(task, field, value)

    if updates.get("status") == TaskStatus.COMPLETED:
        authorize(current_user, "task:complete", task)

    if updates:
        action = (
            "task.assigned"
            if "assignee_id" in updates and updates["assignee_id"] != old_assignee_id
            else "task.updated"
        )
        record_activity(
            db,
            actor=current_user,
            action=action,
            resource_type="Task",
            resource_id=task.id,
            resource_name=task.title,
            project_id=task.project_id,
            description=f"Updated task '{task.title}'.",
        )

        if "assignee_id" in updates and task.assignee_id != old_assignee_id:
            if task.assignee_id is not None:
                create_notification(
                    db,
                    recipient_id=task.assignee_id,
                    actor_id=current_user.id,
                    title="Task assigned to you",
                    message=f"You were assigned to '{task.title}' in '{task.project.name}'.",
                    notification_type="task_assigned",
                    project_id=task.project_id,
                    task_id=task.id,
                )
        elif task.assignee_id is not None and any(
            k in updates for k in ("status", "priority", "due_date", "title")
        ):
            create_notification(
                db,
                recipient_id=task.assignee_id,
                actor_id=current_user.id,
                title="Task updated",
                message=f"Task '{task.title}' was updated.",
                notification_type="task_updated",
                project_id=task.project_id,
                task_id=task.id,
            )

    db.commit()
    return _get_task_or_404(db, task.id)


def delete_task(db: Session, current_user: User, task_id: int) -> None:
    """Delete a task (project owner only, and only while status is Todo)."""
    task = _get_task_or_404(db, task_id)
    authorize(current_user, "task:delete", task)

    deleted_id = task.id
    deleted_title = task.title
    project_id = task.project_id
    db.delete(task)
    record_activity(
        db,
        actor=current_user,
        action="task.deleted",
        resource_type="Task",
        resource_id=deleted_id,
        resource_name=deleted_title,
        project_id=project_id,
        description=f"Deleted task '{deleted_title}'.",
    )
    db.commit()


def complete_task(db: Session, current_user: User, task_id: int) -> Task:
    """Mark a task as Completed (assignee only, with required fields populated)."""
    task = _get_task_or_404(db, task_id)
    authorize(current_user, "task:complete", task)

    task.status = TaskStatus.COMPLETED
    record_activity(
        db,
        actor=current_user,
        action="task.completed",
        resource_type="Task",
        resource_id=task.id,
        resource_name=task.title,
        project_id=task.project_id,
        description=f"Completed task '{task.title}'.",
    )
    create_notification(
        db,
        recipient_id=task.creator_id,
        actor_id=current_user.id,
        title="Task completed",
        message=f"'{task.title}' was marked Completed by {current_user.name}.",
        notification_type="task_completed",
        project_id=task.project_id,
        task_id=task.id,
    )
    db.commit()
    return _get_task_or_404(db, task.id)
