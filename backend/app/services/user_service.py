from typing import List, Optional

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models.project import ProjectMember
from app.models.user import User


def search_users(
    db: Session,
    *,
    q: str,
    project_id: Optional[int] = None,
    limit: int = 10,
) -> List[User]:
    """Search users by partial case-insensitive name or email."""
    pattern = f"%{q.strip()}%"
    stmt = select(User).where(
        or_(User.name.ilike(pattern), User.email.ilike(pattern))
    )

    if project_id is not None:
        existing_member_ids = select(ProjectMember.user_id).where(
            ProjectMember.project_id == project_id
        )
        stmt = stmt.where(User.id.notin_(existing_member_ids))

    stmt = stmt.order_by(User.name.asc(), User.id.asc()).limit(limit)
    return list(db.scalars(stmt).all())
