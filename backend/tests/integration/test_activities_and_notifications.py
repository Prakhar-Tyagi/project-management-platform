from datetime import date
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


def test_activity_logging_pbac_ordering_and_pagination(
    client: TestClient,
) -> None:
    owner = _register_and_login(client, "Owner", "owner@example.com")
    member = _register_and_login(client, "Member", "member@example.com")
    outsider = _register_and_login(client, "Outsider", "outsider@example.com")

    proj = client.post(
        "/api/v1/projects",
        json={"name": "Audit Project"},
        headers=owner["headers"],
    ).json()
    pid = proj["id"]

    # Failed PBAC operation must NOT create an activity record
    fail_resp = client.patch(
        f"/api/v1/projects/{pid}",
        json={"name": "Unauthorized"},
        headers=outsider["headers"],
    )
    assert fail_resp.status_code == 403

    # Successful member add & task create
    assert (
        client.post(
            f"/api/v1/projects/{pid}/members",
            json={"user_id": member["user"]["id"]},
            headers=owner["headers"],
        ).status_code
        == 201
    )
    task = client.post(
        f"/api/v1/projects/{pid}/tasks",
        json={"title": "First task"},
        headers=member["headers"],
    ).json()

    # Outsider cannot view activities
    assert (
        client.get(
            f"/api/v1/projects/{pid}/activities",
            headers=outsider["headers"],
        ).status_code
        == 403
    )

    # Member can view newest-first paginated activities
    page1 = client.get(
        f"/api/v1/projects/{pid}/activities?page=1&page_size=2",
        headers=member["headers"],
    )
    assert page1.status_code == 200
    data1 = page1.json()
    assert data1["total"] == 3
    assert data1["total_pages"] == 2
    assert data1["items"][0]["action"] == "task.created"
    assert data1["items"][0]["resource_id"] == task["id"]
    assert data1["items"][1]["action"] == "project.member_added"


def test_notifications_flow_and_isolation(client: TestClient) -> None:
    owner = _register_and_login(client, "Owner", "owner@example.com")
    member = _register_and_login(client, "Member", "member@example.com")
    outsider = _register_and_login(client, "Outsider", "outsider@example.com")

    proj = client.post(
        "/api/v1/projects",
        json={"name": "Notify Project"},
        headers=owner["headers"],
    ).json()
    pid = proj["id"]

    # Owner adding self-owned project does not notify self
    owner_count = client.get(
        "/api/v1/notifications/unread-count", headers=owner["headers"]
    ).json()["unread_count"]
    assert owner_count == 0

    # Adding member notifies member
    assert (
        client.post(
            f"/api/v1/projects/{pid}/members",
            json={"user_id": member["user"]["id"]},
            headers=owner["headers"],
        ).status_code
        == 201
    )
    # Assigning task to member notifies member
    client.post(
        f"/api/v1/projects/{pid}/tasks",
        json={
            "title": "Assigned task",
            "description": "Details",
            "assignee_id": member["user"]["id"],
            "priority": "High",
            "due_date": str(date(2026, 12, 20)),
        },
        headers=owner["headers"],
    )

    unread = client.get(
        "/api/v1/notifications/unread-count", headers=member["headers"]
    ).json()
    assert unread["unread_count"] == 2

    notif_list = client.get(
        "/api/v1/notifications", headers=member["headers"]
    ).json()
    first_id = notif_list["items"][0]["id"]

    # Outsider cannot mark member's notification as read
    assert (
        client.patch(
            f"/api/v1/notifications/{first_id}/read",
            headers=outsider["headers"],
        ).status_code
        == 403
    )

    # Member marks one read, then marks all read
    read_resp = client.patch(
        f"/api/v1/notifications/{first_id}/read",
        headers=member["headers"],
    )
    assert read_resp.status_code == 200
    assert read_resp.json()["is_read"] is True
    assert (
        client.get(
            "/api/v1/notifications/unread-count", headers=member["headers"]
        ).json()["unread_count"]
        == 1
    )

    mark_all = client.patch(
        "/api/v1/notifications/read-all", headers=member["headers"]
    )
    assert mark_all.status_code == 200
    assert mark_all.json()["updated_count"] == 1
    assert (
        client.get(
            "/api/v1/notifications/unread-count", headers=member["headers"]
        ).json()["unread_count"]
        == 0
    )
