from typing import List

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.authz import authorize
from app.models.project import Project, ProjectMember
from app.models.user import User
from app.schemas.project import ProjectCreate, ProjectMemberAdd, ProjectUpdate
from app.services.activity_service import record_activity
from app.services.notification_service import create_notification


def get_project_or_404(db: Session, project_id: int) -> Project:
    """Fetch a project with memberships and member users loaded or raise 404."""
    stmt = (
        select(Project)
        .options(
            selectinload(Project.memberships).selectinload(ProjectMember.user)
        )
        .where(Project.id == project_id)
    )
    project = db.scalar(stmt)
    if project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project not found.",
        )
    return project


def create_project(
    db: Session, current_user: User, project_in: ProjectCreate
) -> Project:
    """Create a project and automatically add the creator as owner and member."""
    project = Project(
        name=project_in.name,
        description=project_in.description,
        owner_id=current_user.id,
    )
    db.add(project)
    db.flush()

    owner_membership = ProjectMember(
        project_id=project.id,
        user_id=current_user.id,
    )
    db.add(owner_membership)
    record_activity(
        db,
        actor=current_user,
        action="project.created",
        resource_type="Project",
        resource_id=project.id,
        resource_name=project.name,
        project_id=project.id,
        description=f"Created project '{project.name}'.",
    )
    db.commit()
    return get_project_or_404(db, project.id)


def list_user_projects(db: Session, current_user: User) -> List[Project]:
    """List all projects where the authenticated user is a member."""
    stmt = (
        select(Project)
        .join(ProjectMember, ProjectMember.project_id == Project.id)
        .options(
            selectinload(Project.memberships).selectinload(ProjectMember.user)
        )
        .where(ProjectMember.user_id == current_user.id)
        .order_by(Project.id.asc())
    )
    return list(db.scalars(stmt).all())


def list_project_members(
    db: Session, current_user: User, project_id: int
) -> List[ProjectMember]:
    """List project members with user details (project members only)."""
    project = get_project_or_404(db, project_id)
    authorize(current_user, "project:view", project)
    return list(project.memberships)


def get_project(db: Session, current_user: User, project_id: int) -> Project:
    """Return a project if the user is authorized to view it."""
    project = get_project_or_404(db, project_id)
    authorize(current_user, "project:view", project)
    return project


def update_project(
    db: Session,
    current_user: User,
    project_id: int,
    project_in: ProjectUpdate,
) -> Project:
    """Update project fields if the user is the project owner."""
    project = get_project_or_404(db, project_id)
    authorize(current_user, "project:update", project)

    updates = project_in.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(project, field, value)

    if updates:
        record_activity(
            db,
            actor=current_user,
            action="project.updated",
            resource_type="Project",
            resource_id=project.id,
            resource_name=project.name,
            project_id=project.id,
            description=f"Updated project '{project.name}'.",
        )

    db.commit()
    return get_project_or_404(db, project.id)


def delete_project(db: Session, current_user: User, project_id: int) -> None:
    """Delete a project if the user is the project owner."""
    project = get_project_or_404(db, project_id)
    authorize(current_user, "project:delete", project)

    deleted_id = project.id
    deleted_name = project.name
    db.delete(project)
    record_activity(
        db,
        actor=current_user,
        action="project.deleted",
        resource_type="Project",
        resource_id=deleted_id,
        resource_name=deleted_name,
        project_id=deleted_id,
        description=f"Deleted project '{deleted_name}'.",
    )
    db.commit()


def add_project_member(
    db: Session,
    current_user: User,
    project_id: int,
    member_in: ProjectMemberAdd,
) -> ProjectMember:
    """Add a user as a member of a project (owner only)."""
    project = get_project_or_404(db, project_id)
    authorize(current_user, "project:manage_members", project)

    target_user = db.scalar(select(User).where(User.id == member_in.user_id))
    if target_user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )

    existing = db.scalar(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == member_in.user_id,
        )
    )
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="User is already a member of this project.",
        )

    membership = ProjectMember(
        project_id=project_id,
        user_id=member_in.user_id,
    )
    db.add(membership)
    record_activity(
        db,
        actor=current_user,
        action="project.member_added",
        resource_type="Project",
        resource_id=project.id,
        resource_name=project.name,
        project_id=project.id,
        description=f"Added {target_user.name} ({target_user.email}) to project '{project.name}'.",
    )
    create_notification(
        db,
        recipient_id=target_user.id,
        actor_id=current_user.id,
        title="Added to project",
        message=f"You were added to project '{project.name}' by {current_user.name}.",
        notification_type="project_member_added",
        project_id=project.id,
    )
    db.commit()
    return db.scalar(
        select(ProjectMember)
        .options(selectinload(ProjectMember.user))
        .where(ProjectMember.id == membership.id)
    )  # type: ignore[return-value]


def remove_project_member(
    db: Session,
    current_user: User,
    project_id: int,
    user_id: int,
) -> None:
    """Remove a member from a project (owner only)."""
    project = get_project_or_404(db, project_id)
    authorize(current_user, "project:manage_members", project)

    if user_id == project.owner_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot remove the project owner from the project.",
        )

    membership = db.scalar(
        select(ProjectMember).where(
            ProjectMember.project_id == project_id,
            ProjectMember.user_id == user_id,
        )
    )
    if membership is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Project member not found.",
        )

    removed_user = db.scalar(select(User).where(User.id == user_id))
    removed_label = (
        f"{removed_user.name} ({removed_user.email})"
        if removed_user is not None
        else f"User #{user_id}"
    )
    db.delete(membership)
    record_activity(
        db,
        actor=current_user,
        action="project.member_removed",
        resource_type="Project",
        resource_id=project.id,
        resource_name=project.name,
        project_id=project.id,
        description=f"Removed {removed_label} from project '{project.name}'.",
    )
    db.commit()
