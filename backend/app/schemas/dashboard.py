from pydantic import BaseModel


class DashboardStatsResponse(BaseModel):
    """Aggregated project and task statistics for the authenticated user."""

    total_projects: int
    active_projects: int
    total_tasks: int
    completed_tasks: int
    pending_tasks: int

