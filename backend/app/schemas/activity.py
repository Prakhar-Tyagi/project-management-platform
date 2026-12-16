from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict


class ActivityResponse(BaseModel):
    """Schema for returning an immutable audit log entry."""

    id: int
    project_id: Optional[int]
    actor_id: Optional[int]
    actor_name: str
    action: str
    resource_type: str
    resource_id: int
    resource_name: Optional[str] = None
    description: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ActivityListResponse(BaseModel):
    """Paginated response for project activity timelines."""

    items: List[ActivityResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
