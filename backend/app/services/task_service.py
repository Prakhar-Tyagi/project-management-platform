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


def _get_project_or_404(db: Session, project_id: int) -> Project:
    """Fetch a project with memberships loaded or raise 404."""
    stmt = (
        select(Project)
        .options(selectinload(Project.memberships))
        .where(Project.id == project_id)
    )
    project = db.scalar(stmt)
    if project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found.",
        )
    return project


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
    project = _get_project_or_404(db, project_id)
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
    if task.status == TaskStatus.DONE:
        authorize(current_user, "task:complete", task)

    db.add(task)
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
    project = _get_project_or_404(db, project_id)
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

    updates = task_in.model_dump(exclude_unset=True)
    if "assignee_id" in updates:
        _validate_assignee_is_member(task.project, updates["assignee_id"])

    for field, value in updates.items():
        setattr(task, field, value)

    if updates.get("status") == TaskStatus.DONE:
        authorize(current_user, "task:complete", task)

    db.commit()
    return _get_task_or_404(db, task.id)


def delete_task(db: Session, current_user: User, task_id: int) -> None:
    """Delete a task (project owner only, and only while status is Todo)."""
    task = _get_task_or_404(db, task_id)
    authorize(current_user, "task:delete", task)

    db.delete(task)
    db.commit()


def complete_task(db: Session, current_user: User, task_id: int) -> Task:
    """Mark a task as Done (assignee only, with required fields populated)."""
    task = _get_task_or_404(db, task_id)
    authorize(current_user, "task:complete", task)

    task.status = TaskStatus.DONE
    db.commit()
    return _get_task_or_404(db, task.id)
