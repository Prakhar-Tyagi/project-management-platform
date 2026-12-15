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
    token = login.json()["access_token"]
    return {
        "user": reg.json(),
        "headers": {"Authorization": f"Bearer {token}"},
    }


def test_create_and_list_projects(client: TestClient) -> None:
    owner = _register_and_login(client, "Owner", "owner@example.com")
    other = _register_and_login(client, "Other", "other@example.com")

    create_resp = client.post(
        "/api/v1/projects",
        json={"name": "Alpha", "description": "First project"},
        headers=owner["headers"],
    )
    assert create_resp.status_code == 201
    project = create_resp.json()
    owner_id = owner["user"]["id"]
    assert project["owner_id"] == owner_id
    assert owner_id in project["member_ids"]

    owner_list = client.get("/api/v1/projects", headers=owner["headers"])
    assert owner_list.status_code == 200
    assert len(owner_list.json()) == 1

    other_list = client.get("/api/v1/projects", headers=other["headers"])
    assert other_list.status_code == 200
    assert other_list.json() == []


def test_project_view_update_delete_pbac(client: TestClient) -> None:
    owner = _register_and_login(client, "Owner", "owner@example.com")
    member = _register_and_login(client, "Member", "member@example.com")
    outsider = _register_and_login(client, "Outsider", "outsider@example.com")

    project = client.post(
        "/api/v1/projects",
        json={"name": "Beta"},
        headers=owner["headers"],
    ).json()
    project_id = project["id"]

    # Add member
    add_resp = client.post(
        f"/api/v1/projects/{project_id}/members",
        json={"user_id": member["user"]["id"]},
        headers=owner["headers"],
    )
    assert add_resp.status_code == 201

    # Member can view; outsider gets 403
    assert (
        client.get(
            f"/api/v1/projects/{project_id}", headers=member["headers"]
        ).status_code
        == 200
    )
    assert (
        client.get(
            f"/api/v1/projects/{project_id}", headers=outsider["headers"]
        ).status_code
        == 403
    )

    # Non-owner member cannot update or delete (403)
    assert (
        client.patch(
            f"/api/v1/projects/{project_id}",
            json={"name": "Hacked"},
            headers=member["headers"],
        ).status_code
        == 403
    )
    assert (
        client.delete(
            f"/api/v1/projects/{project_id}", headers=member["headers"]
        ).status_code
        == 403
    )

    # Owner can update and delete
    upd = client.patch(
        f"/api/v1/projects/{project_id}",
        json={"name": "Beta Updated"},
        headers=owner["headers"],
    )
    assert upd.status_code == 200
    assert upd.json()["name"] == "Beta Updated"

    assert (
        client.delete(
            f"/api/v1/projects/{project_id}", headers=owner["headers"]
        ).status_code
        == 204
    )
    assert (
        client.get(
            f"/api/v1/projects/{project_id}", headers=owner["headers"]
        ).status_code
        == 404
    )


def test_member_management_and_errors(client: TestClient) -> None:
    owner = _register_and_login(client, "Owner", "owner@example.com")
    member = _register_and_login(client, "Member", "member@example.com")
    outsider = _register_and_login(client, "Outsider", "outsider@example.com")

    project_id = client.post(
        "/api/v1/projects",
        json={"name": "Gamma"},
        headers=owner["headers"],
    ).json()["id"]

    # Non-owner cannot add member
    assert (
        client.post(
            f"/api/v1/projects/{project_id}/members",
            json={"user_id": outsider["user"]["id"]},
            headers=member["headers"],
        ).status_code
        == 403
    )

    # Missing user returns 404
    assert (
        client.post(
            f"/api/v1/projects/{project_id}/members",
            json={"user_id": 9999},
            headers=owner["headers"],
        ).status_code
        == 404
    )

    # Owner adds member; duplicate returns 409
    assert (
        client.post(
            f"/api/v1/projects/{project_id}/members",
            json={"user_id": member["user"]["id"]},
            headers=owner["headers"],
        ).status_code
        == 201
    )
    assert (
        client.post(
            f"/api/v1/projects/{project_id}/members",
            json={"user_id": member["user"]["id"]},
            headers=owner["headers"],
        ).status_code
        == 409
    )

    # Non-owner cannot remove member
    assert (
        client.delete(
            f"/api/v1/projects/{project_id}/members/{member['user']['id']}",
            headers=member["headers"],
        ).status_code
        == 403
    )

    # Owner cannot remove self
    assert (
        client.delete(
            f"/api/v1/projects/{project_id}/members/{owner['user']['id']}",
            headers=owner["headers"],
        ).status_code
        == 400
    )

    # Owner removes member, then member can no longer view project
    assert (
        client.delete(
            f"/api/v1/projects/{project_id}/members/{member['user']['id']}",
            headers=owner["headers"],
        ).status_code
        == 204
    )
    assert (
        client.get(
            f"/api/v1/projects/{project_id}", headers=member["headers"]
        ).status_code
        == 403
    )
