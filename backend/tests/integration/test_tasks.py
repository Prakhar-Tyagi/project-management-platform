from typing import Dict, Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.db.base import Base
from app.db.session import get_db
from app.main import app


@pytest.fixture()
def client() -> Generator[TestClient, None, None]:
    """Create an isolated in-memory SQLite database and TestClient per test."""
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(
        autocommit=False, autoflush=False, bind=engine
    )
    Base.metadata.create_all(bind=engine)

    def override_get_db() -> Generator[Session, None, None]:
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=engine)


def _register_and_login(
    client: TestClient, name: str, email: str
) -> Dict[str, object]:
    reg = client.post(
        "/api/v1/auth/register",
        json={"name": name, "email": email, "password": "strongpassword123"},
    )
    assert reg.status_code == 201
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "strongpassword123"},
    )
    assert login.status_code == 200
    return {
        "user": reg.json(),
        "headers": {"Authorization": f"Bearer {login.json()['access_token']}"},
    }


def _setup_project(client: TestClient) -> Dict[str, object]:
    owner = _register_and_login(client, "Owner", "owner@example.com")
    member = _register_and_login(client, "Member", "member@example.com")
    assignee = _register_and_login(client, "Assignee", "assignee@example.com")
    outsider = _register_and_login(client, "Outsider", "outsider@example.com")

    proj = client.post(
        "/api/v1/projects",
        json={"name": "Platform"},
        headers=owner["headers"],
    ).json()
    for u in (member, assignee):
        assert (
            client.post(
                f"/api/v1/projects/{proj['id']}/members",
                json={"user_id": u["user"]["id"]},
                headers=owner["headers"],
            ).status_code
            == 201
        )
    return {
        "project_id": proj["id"],
        "owner": owner,
        "member": member,
        "assignee": assignee,
        "outsider": outsider,
    }


def test_task_create_get_and_pbac(client: TestClient) -> None:
    ctx = _setup_project(client)
    pid = ctx["project_id"]

    # Outsider cannot create or view
    assert (
        client.post(
            f"/api/v1/projects/{pid}/tasks",
            json={"title": "Blocked"},
            headers=ctx["outsider"]["headers"],
        ).status_code
        == 403
    )

    # Member creates task
    create_resp = client.post(
        f"/api/v1/projects/{pid}/tasks",
        json={
            "title": "Build API",
            "description": "Implement endpoints",
            "assignee_id": ctx["assignee"]["user"]["id"],
            "priority": "High",
            "due_date": "2026-12-20",
        },
        headers=ctx["member"]["headers"],
    )
    assert create_resp.status_code == 201
    task = create_resp.json()
    assert task["creator_id"] == ctx["member"]["user"]["id"]
    assert task["status"] == "Todo"

    # Assignee can view; outsider gets 403
    assert (
        client.get(
            f"/api/v1/tasks/{task['id']}", headers=ctx["assignee"]["headers"]
        ).status_code
        == 200
    )
    assert (
        client.get(
            f"/api/v1/tasks/{task['id']}", headers=ctx["outsider"]["headers"]
        ).status_code
        == 403
    )


def test_task_assignment_must_be_project_member(client: TestClient) -> None:
    ctx = _setup_project(client)
    pid = ctx["project_id"]

    bad_create = client.post(
        f"/api/v1/projects/{pid}/tasks",
        json={
            "title": "Invalid assign",
            "assignee_id": ctx["outsider"]["user"]["id"],
        },
        headers=ctx["owner"]["headers"],
    )
    assert bad_create.status_code == 400

    task = client.post(
        f"/api/v1/projects/{pid}/tasks",
        json={"title": "Valid task"},
        headers=ctx["owner"]["headers"],
    ).json()

    bad_update = client.patch(
        f"/api/v1/tasks/{task['id']}",
        json={"assignee_id": ctx["outsider"]["user"]["id"]},
        headers=ctx["owner"]["headers"],
    )
    assert bad_update.status_code == 400


def test_task_update_delete_and_complete_pbac(client: TestClient) -> None:
    ctx = _setup_project(client)
    pid = ctx["project_id"]

    task = client.post(
        f"/api/v1/projects/{pid}/tasks",
        json={
            "title": "Finish docs",
            "description": None,
            "assignee_id": ctx["assignee"]["user"]["id"],
            "priority": "Medium",
            "due_date": "2026-12-22",
        },
        headers=ctx["member"]["headers"],
    ).json()
    tid = task["id"]

    # Owner (neither creator nor assignee) cannot update
    assert (
        client.patch(
            f"/api/v1/tasks/{tid}",
            json={"title": "Owner edit"},
            headers=ctx["owner"]["headers"],
        ).status_code
        == 403
    )

    # Non-owner creator cannot delete even when Todo
    assert (
        client.delete(
            f"/api/v1/tasks/{tid}", headers=ctx["member"]["headers"]
        ).status_code
        == 403
    )

    # Assignee cannot complete when description is missing (403)
    assert (
        client.patch(
            f"/api/v1/tasks/{tid}/complete",
            headers=ctx["assignee"]["headers"],
        ).status_code
        == 403
    )

    # Assignee fills description and moves to In Progress
    upd = client.patch(
        f"/api/v1/tasks/{tid}",
        json={"description": "Full docs", "status": "In Progress"},
        headers=ctx["assignee"]["headers"],
    )
    assert upd.status_code == 200

    # Owner cannot delete when status is In Progress (403)
    assert (
        client.delete(
            f"/api/v1/tasks/{tid}", headers=ctx["owner"]["headers"]
        ).status_code
        == 403
    )

    # Non-assignee cannot complete (403)
    assert (
        client.patch(
            f"/api/v1/tasks/{tid}/complete",
            headers=ctx["member"]["headers"],
        ).status_code
        == 403
    )

    # Assignee completes task
    comp = client.patch(
        f"/api/v1/tasks/{tid}/complete",
        headers=ctx["assignee"]["headers"],
    )
    assert comp.status_code == 200
    assert comp.json()["status"] == "Completed"

    # Owner can delete a Todo task
    todo_task = client.post(
        f"/api/v1/projects/{pid}/tasks",
        json={"title": "Deletable"},
        headers=ctx["member"]["headers"],
    ).json()
    assert (
        client.delete(
            f"/api/v1/tasks/{todo_task['id']}", headers=ctx["owner"]["headers"]
        ).status_code
        == 204
    )


def test_task_search_filter_and_pagination(client: TestClient) -> None:
    ctx = _setup_project(client)
    pid = ctx["project_id"]

    samples = [
        {"title": "Auth API", "priority": "High", "status": "Todo"},
        {"title": "Auth UI", "priority": "Low", "status": "In Progress"},
        {"title": "Task API", "priority": "High", "status": "Todo"},
        {"title": "Task UI", "priority": "Medium", "status": "Todo"},
    ]
    for s in samples:
        assert (
            client.post(
                f"/api/v1/projects/{pid}/tasks",
                json=s,
                headers=ctx["owner"]["headers"],
            ).status_code
            == 201
        )

    # Search q=Auth
    res_q = client.get(
        f"/api/v1/projects/{pid}/tasks?q=Auth",
        headers=ctx["member"]["headers"],
    ).json()
    assert res_q["total"] == 2

    # Filter status=Todo & priority=High
    res_f = client.get(
        f"/api/v1/projects/{pid}/tasks?status=Todo&priority=High",
        headers=ctx["member"]["headers"],
    ).json()
    assert res_f["total"] == 2

    # Pagination page=2, page_size=2
    res_p = client.get(
        f"/api/v1/projects/{pid}/tasks?page=2&page_size=2",
        headers=ctx["member"]["headers"],
    ).json()
    assert res_p["total"] == 4
    assert res_p["page"] == 2
    assert res_p["page_size"] == 2
    assert res_p["total_pages"] == 2
    assert len(res_p["items"]) == 2
