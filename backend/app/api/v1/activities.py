from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.activity import ActivityListResponse
from app.services import activity_service

router = APIRouter(tags=["Activities"])


@router.get(
    "/projects/{project_id}/activities",
    response_model=ActivityListResponse,
    responses={
        401: {"description": "Not authenticated."},
        403: {"description": "Only project members may view project activities."},
        404: {"description": "Project not found."},
    },
)
def list_project_activities(
    project_id: int,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ActivityListResponse:
    """List immutable audit log activities for a project."""
    return activity_service.list_project_activities(
        db,
        current_user,
        project_id,
        page=page,
        page_size=page_size,
    )
