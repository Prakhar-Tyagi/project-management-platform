from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class ProjectCreate(BaseModel):
    """Schema for creating a new project."""

    name: str = Field(..., min_length=1, max_length=255)
    description: Optional[str] = Field(default=None, max_length=2000)


class ProjectUpdate(BaseModel):
    """Schema for updating an existing project."""

    name: Optional[str] = Field(default=None, min_length=1, max_length=255)
    description: Optional[str] = Field(default=None, max_length=2000)


class ProjectMemberAdd(BaseModel):
    """Schema for adding a member to a project."""

    user_id: int = Field(..., gt=0)


class ProjectMemberResponse(BaseModel):
    """Schema for returning a project membership record with user details."""

    id: int
    project_id: int
    user_id: int
    name: str
    email: str
    joined_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ProjectResponse(BaseModel):
    """Schema for returning project details."""

    id: int
    name: str
    description: Optional[str]
    owner_id: int
    member_ids: List[int]
    members: List[ProjectMemberResponse] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
