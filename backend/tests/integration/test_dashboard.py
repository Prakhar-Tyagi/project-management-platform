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


def test_dashboard_stats_unauthenticated_rejected(client: TestClient) -> None:
    response = client.get("/api/v1/dashboard/stats")
    assert response.status_code == 401


def test_dashboard_stats_user_with_no_projects(client: TestClient) -> None:
    user = _register_and_login(client, "Empty", "empty@example.com")
    response = client.get("/api/v1/dashboard/stats", headers=user["headers"])
    assert response.status_code == 200
    assert response.json() == {
        "total_projects": 0,
        "active_projects": 0,
        "total_tasks": 0,
        "completed_tasks": 0,
        "pending_tasks": 0,
    }


def test_dashboard_stats_scoped_and_accurate(client: TestClient) -> None:
    alice = _register_and_login(client, "Alice", "alice@example.com")
    bob = _register_and_login(client, "Bob", "bob@example.com")

    # Project 1 (Alice owns): 1 Todo + 1 Done -> active
    p1 = client.post(
        "/api/v1/projects",
        json={"name": "Alice Active"},
        headers=alice["headers"],
    ).json()
    client.post(
        f"/api/v1/projects/{p1['id']}/tasks",
        json={"title": "Pending task", "status": "Todo"},
        headers=alice["headers"],
    )
    client.post(
        f"/api/v1/projects/{p1['id']}/tasks",
        json={
            "title": "Done task",
            "description": "Completed",
            "assignee_id": alice["user"]["id"],
            "priority": "High",
            "status": "Completed",
            "due_date": "2026-12-20",
        },
        headers=alice["headers"],
    )

    # Project 2 (Alice owns): 1 Done only -> not active
    p2 = client.post(
        "/api/v1/projects",
        json={"name": "Alice Finished"},
        headers=alice["headers"],
    ).json()
    client.post(
        f"/api/v1/projects/{p2['id']}/tasks",
        json={
            "title": "Finished task",
            "description": "All set",
            "assignee_id": alice["user"]["id"],
            "priority": "Low",
            "status": "Completed",
            "due_date": "2026-12-21",
        },
        headers=alice["headers"],
    )

    # Project 3 (Bob owns, Alice is NOT a member): 1 Todo -> hidden from Alice
    p3 = client.post(
        "/api/v1/projects",
        json={"name": "Bob Private"},
        headers=bob["headers"],
    ).json()
    client.post(
        f"/api/v1/projects/{p3['id']}/tasks",
        json={"title": "Bob task", "status": "In Progress"},
        headers=bob["headers"],
    )

    alice_stats = client.get(
        "/api/v1/dashboard/stats", headers=alice["headers"]
    )
    assert alice_stats.status_code == 200
    assert alice_stats.json() == {
        "total_projects": 2,
        "active_projects": 1,
        "total_tasks": 3,
        "completed_tasks": 2,
        "pending_tasks": 1,
    }

    bob_stats = client.get("/api/v1/dashboard/stats", headers=bob["headers"])
    assert bob_stats.status_code == 200
    assert bob_stats.json() == {
        "total_projects": 1,
        "active_projects": 1,
        "total_tasks": 1,
        "completed_tasks": 0,
        "pending_tasks": 1,
    }

