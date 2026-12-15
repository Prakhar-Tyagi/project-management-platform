from types import SimpleNamespace
from typing import List, Optional

import pytest

from app.authz import AuthorizationError, authorize, evaluate_policy


def _user(user_id: int) -> SimpleNamespace:
    return SimpleNamespace(id=user_id)


def _project(owner_id: int, member_ids: List[int]) -> SimpleNamespace:
    return SimpleNamespace(owner_id=owner_id, member_ids=member_ids)


def _task(
    *,
    owner_id: int = 1,
    creator_id: int = 2,
    assignee_id: Optional[int] = 3,
    status: str = "todo",
    title: Optional[str] = "Write tests",
    description: Optional[str] = "Add unit tests for PBAC",
    priority: Optional[str] = "high",
    due_date: Optional[str] = "2026-12-20",
) -> SimpleNamespace:
    return SimpleNamespace(
        owner_id=owner_id,
        creator_id=creator_id,
        assignee_id=assignee_id,
        status=status,
        title=title,
        description=description,
        priority=priority,
        due_date=due_date,
    )


# --- project:view ---

def test_project_view_allowed_for_member() -> None:
    project = _project(owner_id=1, member_ids=[1, 2])
    authorize(_user(2), "project:view", project)


def test_project_view_denied_for_non_member() -> None:
    project = _project(owner_id=1, member_ids=[1, 2])
    with pytest.raises(AuthorizationError) as exc_info:
        authorize(_user(99), "project:view", project)
    assert exc_info.value.status_code == 403


# --- project:update ---

def test_project_update_allowed_for_owner() -> None:
    project = _project(owner_id=1, member_ids=[1, 2])
    authorize(_user(1), "project:update", project)


def test_project_update_denied_for_non_owner_member() -> None:
    project = _project(owner_id=1, member_ids=[1, 2])
    with pytest.raises(AuthorizationError) as exc_info:
        authorize(_user(2), "project:update", project)
    assert exc_info.value.status_code == 403


# --- project:delete ---

def test_project_delete_allowed_for_owner() -> None:
    project = _project(owner_id=1, member_ids=[1, 2])
    authorize(_user(1), "project:delete", project)


def test_project_delete_denied_for_non_owner() -> None:
    project = _project(owner_id=1, member_ids=[1, 2])
    with pytest.raises(AuthorizationError) as exc_info:
        authorize(_user(2), "project:delete", project)
    assert exc_info.value.status_code == 403


# --- task:create ---

def test_task_create_allowed_for_project_member_via_resource() -> None:
    project = _project(owner_id=1, member_ids=[1, 2])
    authorize(_user(2), "task:create", project)


def test_task_create_allowed_for_project_member_via_context() -> None:
    authorize(_user(2), "task:create", {}, context={"member_ids": [1, 2]})


def test_task_create_denied_for_non_member() -> None:
    project = _project(owner_id=1, member_ids=[1, 2])
    with pytest.raises(AuthorizationError) as exc_info:
        authorize(_user(99), "task:create", project)
    assert exc_info.value.status_code == 403


# --- task:update ---

def test_task_update_allowed_for_creator() -> None:
    task = _task(creator_id=2, assignee_id=3)
    authorize(_user(2), "task:update", task)


def test_task_update_allowed_for_assignee() -> None:
    task = _task(creator_id=2, assignee_id=3)
    authorize(_user(3), "task:update", task)


def test_task_update_denied_for_other_user() -> None:
    task = _task(owner_id=1, creator_id=2, assignee_id=3)
    with pytest.raises(AuthorizationError) as exc_info:
        authorize(_user(1), "task:update", task)
    assert exc_info.value.status_code == 403


# --- task:delete ---

def test_task_delete_allowed_for_owner_when_todo() -> None:
    task = _task(owner_id=1, status="Todo")
    authorize(_user(1), "task:delete", task)


def test_task_delete_denied_when_not_todo() -> None:
    task = _task(owner_id=1, status="in_progress")
    with pytest.raises(AuthorizationError) as exc_info:
        authorize(_user(1), "task:delete", task)
    assert exc_info.value.status_code == 403


def test_task_delete_denied_for_non_owner_even_when_todo() -> None:
    task = _task(owner_id=1, creator_id=2, status="todo")
    with pytest.raises(AuthorizationError) as exc_info:
        authorize(_user(2), "task:delete", task)
    assert exc_info.value.status_code == 403


# --- task:complete ---

def test_task_complete_allowed_for_assignee_with_complete_fields() -> None:
    task = _task(assignee_id=3)
    authorize(_user(3), "task:complete", task)


def test_task_complete_denied_for_non_assignee() -> None:
    task = _task(owner_id=1, creator_id=2, assignee_id=3)
    with pytest.raises(AuthorizationError) as exc_info:
        authorize(_user(2), "task:complete", task)
    assert exc_info.value.status_code == 403


def test_task_complete_denied_when_unassigned() -> None:
    task = _task(assignee_id=None)
    with pytest.raises(AuthorizationError) as exc_info:
        authorize(_user(3), "task:complete", task)
    assert exc_info.value.status_code == 403


def test_task_complete_denied_when_required_field_missing() -> None:
    task = _task(assignee_id=3, description="   ")
    with pytest.raises(AuthorizationError) as exc_info:
        authorize(_user(3), "task:complete", task)
    assert exc_info.value.status_code == 403


# --- fail-closed & dict support ---

def test_unknown_action_denied() -> None:
    assert evaluate_policy(_user(1), "unknown:action", {}) is False
    with pytest.raises(AuthorizationError) as exc_info:
        authorize(_user(1), "unknown:action", {})
    assert exc_info.value.status_code == 403
