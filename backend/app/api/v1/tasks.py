from typing import Optional

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.task import Task, TaskPriority, TaskStatus
from app.models.user import User
from app.schemas.task import (
    TaskCreate,
    TaskListResponse,
    TaskResponse,
    TaskUpdate,
)
from app.services import task_service

router = APIRouter(tags=["Tasks"])


@router.post(
    "/projects/{project_id}/tasks",
    response_model=TaskResponse,
    status_code=status.HTTP_201_CREATED,
    responses={
        400: {"description": "Assignee is not a project member."},
        401: {"description": "Not authenticated."},
        403: {"description": "Only project members may create tasks."},
        404: {"description": "Project not found."},
    },
)
def create_task(
    project_id: int,
    task_in: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Task:
    """Create a task in a project."""
    return task_service.create_task(db, current_user, project_id, task_in)


@router.get(
    "/projects/{project_id}/tasks",
    response_model=TaskListResponse,
)
def list_project_tasks(
    project_id: int,
    q: Optional[str] = Query(default=None, description="Search by task title"),
    status_filter: Optional[TaskStatus] = Query(
        default=None, alias="status", description="Filter by task status"
    ),
    priority_filter: Optional[TaskPriority] = Query(
        default=None, alias="priority", description="Filter by task priority"
    ),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TaskListResponse:
    """List tasks in a project with search, filtering, and pagination."""
    return task_service.list_project_tasks(
        db,
        current_user,
        project_id,
        q=q,
        status_filter=status_filter,
        priority_filter=priority_filter,
        page=page,
        page_size=page_size,
    )


@router.get("/tasks/{task_id}", response_model=TaskResponse)
def get_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Task:
    """Retrieve a single task by ID."""
    return task_service.get_task(db, current_user, task_id)


@router.patch(
    "/tasks/{task_id}",
    response_model=TaskResponse,
    responses={
        400: {"description": "Assignee is not a project member."},
        401: {"description": "Not authenticated."},
        403: {"description": "Only the creator or assignee may update this task."},
        404: {"description": "Task not found."},
    },
)
def update_task(
    task_id: int,
    task_in: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Task:
    """Update a task."""
    return task_service.update_task(db, current_user, task_id, task_in)


@router.delete(
    "/tasks/{task_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        401: {"description": "Not authenticated."},
        403: {"description": "Only the project owner may delete a Todo task."},
        404: {"description": "Task not found."},
    },
)
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    """Delete a task."""
    task_service.delete_task(db, current_user, task_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.patch(
    "/tasks/{task_id}/complete",
    response_model=TaskResponse,
    responses={
        401: {"description": "Not authenticated."},
        403: {"description": "Only the assignee may complete a task with all required fields filled."},
        404: {"description": "Task not found."},
    },
)
def complete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Task:
    """Mark a task as completed."""
    return task_service.complete_task(db, current_user, task_id)
