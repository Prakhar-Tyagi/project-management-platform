from typing import List

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.project import Project, ProjectMember
from app.models.user import User
from app.schemas.project import (
    ProjectCreate,
    ProjectMemberAdd,
    ProjectMemberResponse,
    ProjectResponse,
    ProjectUpdate,
)
from app.services import project_service

router = APIRouter(tags=["Projects"])


@router.post(
    "",
    response_model=ProjectResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_project(
    project_in: ProjectCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Project:
    """Create a new project."""
    return project_service.create_project(db, current_user, project_in)


@router.get("", response_model=List[ProjectResponse])
def list_projects(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[Project]:
    """List projects belonging to the authenticated user."""
    return project_service.list_user_projects(db, current_user)


@router.get(
    "/{project_id}",
    response_model=ProjectResponse,
    responses={
        401: {"description": "Not authenticated."},
        403: {"description": "Not a member of this project."},
        404: {"description": "Project not found."},
    },
)
def get_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Project:
    """View a single project."""
    return project_service.get_project(db, current_user, project_id)


@router.patch(
    "/{project_id}",
    response_model=ProjectResponse,
    responses={
        401: {"description": "Not authenticated."},
        403: {"description": "Only the project owner may update the project."},
        404: {"description": "Project not found."},
    },
)
def update_project(
    project_id: int,
    project_in: ProjectUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Project:
    """Update a project."""
    return project_service.update_project(db, current_user, project_id, project_in)


@router.delete(
    "/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        401: {"description": "Not authenticated."},
        403: {"description": "Only the project owner may delete the project."},
        404: {"description": "Project not found."},
    },
)
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    """Delete a project."""
    project_service.delete_project(db, current_user, project_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{project_id}/members", response_model=List[ProjectMemberResponse])
def list_members(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[ProjectMember]:
    """List members of a project."""
    return project_service.list_project_members(db, current_user, project_id)


@router.post(
    "/{project_id}/members",
    response_model=ProjectMemberResponse,
    status_code=status.HTTP_201_CREATED,
    responses={
        401: {"description": "Not authenticated."},
        403: {"description": "Only the project owner may add members."},
        404: {"description": "Project or user not found."},
        409: {"description": "User is already a project member."},
    },
)
def add_member(
    project_id: int,
    member_in: ProjectMemberAdd,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ProjectMember:
    """Add a member to a project."""
    return project_service.add_project_member(db, current_user, project_id, member_in)


@router.delete(
    "/{project_id}/members/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    responses={
        400: {"description": "Cannot remove the project owner."},
        401: {"description": "Not authenticated."},
        403: {"description": "Only the project owner may remove members."},
        404: {"description": "Project or membership not found."},
    },
)
def remove_member(
    project_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> Response:
    """Remove a member from a project."""
    project_service.remove_project_member(db, current_user, project_id, user_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
