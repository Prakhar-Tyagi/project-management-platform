from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.user import UserSummary
from app.services import user_service

router = APIRouter(tags=["Users"])


@router.get(
    "/search",
    response_model=List[UserSummary],
    dependencies=[Depends(get_current_user)],
)
def search_users(
    q: str = Query(..., min_length=1, max_length=100),
    project_id: Optional[int] = Query(default=None, gt=0),
    limit: int = Query(default=10, ge=1, le=50),
    db: Session = Depends(get_db),
) -> List[User]:
    """Search registered users by partial name or email."""
    return user_service.search_users(
        db, q=q, project_id=project_id, limit=limit
    )
