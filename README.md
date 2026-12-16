# TaskFlow — Project Management Platform

TaskFlow is a full-stack project and task management platform inspired by Jira and Trello. It pairs a **FastAPI** REST backend with a **Next.js App Router** frontend, **SQLite** persistence via **SQLAlchemy 2.0** and **Alembic**, **JWT** authentication, and a centralized **Policy-Based Access Control (PBAC)** engine that keeps authorization rules in declarative JSON (`policies.json`) rather than RBAC roles or scattered controller checks.

## Table of Contents

- [Key Features](#key-features)
- [Technology Stack](#technology-stack)
- [Architecture Overview](#architecture-overview)
- [Project Structure](#project-structure)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [Database and Migrations](#database-and-migrations)
- [Authentication](#authentication)
- [PBAC Authorization](#pbac-authorization)
- [API Documentation](#api-documentation)
- [Testing](#testing)
- [CI Pipeline](#ci-pipeline)
- [Assumptions and Trade-offs](#assumptions-and-trade-offs)

---

## Key Features

### Core Platform
- **Authentication:** User registration, login, current-user retrieval (`/auth/me`), and stateless logout using `bcrypt` password hashing and `HS256` JWT Bearer tokens.
- **Project & Member Management:** Create, list, view, update, and delete projects; search registered users by name or email to add or remove project members.
- **Task Management:** Create, edit, delete, and complete tasks with priority (`Low`, `Medium`, `High`), status (`Todo`, `In Progress`, `Completed`), assignee, and due date, plus title search, status/priority filters, and pagination.
- **Policy-Based Access Control (PBAC):** Single `authorize(user, action, resource)` entry point in the service layer backed by `policies.json`—no RBAC roles.
- **Dashboard Metrics:** User-scoped statistics (`total_projects`, `active_projects`, `total_tasks`, `completed_tasks`, `pending_tasks`) and quick project navigation.

### Bonus Features Implemented
- **Activity Timeline & Audit Logging:** Append-only `activity_logs` recording project, member, and task events (preserved even after resource deletion) with IST (`Asia/Kolkata`) formatting.
- **Drag-and-Drop Kanban Board:** Three-column board (`Todo`, `In Progress`, `Completed`) with optimistic status transitions, automatic rollback on `403`/API errors, and a List view + status dropdown fallback.
- **In-App Notifications:** Database-backed notifications for member additions, task assignments, updates, and completions, with unread counts, mark-as-read, and mark-all-as-read controls.

---

## Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Backend API** | FastAPI, Python 3.9, Pydantic v2 | Async-capable REST routing, request/response validation, and automatic Swagger/OpenAPI docs |
| **ORM & Migrations** | SQLAlchemy 2.0, Alembic | Typed `Mapped` ORM models and versioned schema migrations with SQLite batch support |
| **Security** | `passlib[bcrypt]`, `python-jose` | Password hashing and `HS256` JWT signing/verification |
| **Database** | SQLite | Zero-config relational storage persisted via a Docker volume (`sqlite_data`) |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript | Modular client/server pages, strict type checking, and standalone Docker output |
| **Styling & DnD** | Tailwind CSS v3.4, Native HTML5 DnD | Responsive light/dark UI (`darkMode: "selector"`) and dependency-free Kanban drag-and-drop |
| **Containers & CI** | Docker, Docker Compose, GitHub Actions | Reproducible multi-container runtime and automated lint, typecheck, build, and test checks |

---

## Architecture Overview

TaskFlow enforces strict separation between HTTP routing, business logic, authorization, and persistence. For a deeper technical breakdown, see [ARCHITECTURE.md](ARCHITECTURE.md).

```mermaid
flowchart LR
    UI["Next.js Frontend (:3000)"] -->|"REST JSON + Bearer JWT"| API["FastAPI Routers (app/api/v1)"]
    API -->|"Depends(get_current_user, get_db)"| Svc["Service Layer (app/services)"]
    Svc -->|"authorize(user, action, resource)"| PBAC["PBAC Engine (app/authz/engine.py + policies.json)"]
    Svc -->|"SQLAlchemy 2.0"| DB[("SQLite Database")]
```

---

## Project Structure

```text
project-management-platform/
├── .github/workflows/
│   └── ci.yml                         # Backend tests, frontend checks, Compose validation
├── backend/
│   ├── alembic/versions/              # 6 SQLite Alembic migrations
│   ├── app/
│   │   ├── api/
│   │   │   ├── deps.py                # get_current_user Bearer JWT dependency
│   │   │   └── v1/                    # auth, projects, tasks, dashboard, users, activities, notifications
│   │   ├── authz/                     # engine.py, policies.json
│   │   ├── core/                      # config.py (Pydantic Settings), security.py (JWT/bcrypt)
│   │   ├── db/                        # base.py, session.py (engine, SessionLocal, get_db)
│   │   ├── models/                    # User, Project, ProjectMember, Task, ActivityLog, Notification
│   │   ├── schemas/                   # Pydantic v2 request & response models
│   │   ├── services/                  # Business logic, PBAC calls, audit & notification hooks
│   │   └── main.py                    # FastAPI app initialization, CORS, /health, OpenAPI tags
│   ├── tests/
│   │   ├── unit/                      # PBAC engine unit tests (test_authz.py)
│   │   └── integration/               # API & service integration test suites
│   ├── .env.example
│   ├── Dockerfile
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── app/                       # /, /login, /register, /dashboard, /projects, /projects/[id]
│   │   ├── components/                # auth, landing, layout, projects, tasks, ui
│   │   ├── lib/                       # api.ts, auth.ts, projects.ts, tasks.ts, dashboard.ts, users.ts, activities.ts, notifications.ts, date.ts, validation.ts
│   │   └── types/                     # Shared TypeScript interfaces (api.ts)
│   ├── .env.example
│   ├── Dockerfile
│   └── package.json
├── ARCHITECTURE.md
├── docker-compose.yml
└── README.md
```

---

## Installation and Setup

### Option 1: Docker Compose (Recommended)

**Prerequisites:** Docker Desktop (or Docker Engine + Compose v2).

1. Clone the repository and navigate to the project root:
   ```bash
   git clone https://github.com/Prakhar-Tyagi/project-management-platform.git
   cd project-management-platform
   ```
2. Build and start both containers:
   ```bash
   docker compose up --build
   ```
3. Open the application:
   - **Frontend:** `http://localhost:3000`
   - **Backend Health:** `http://localhost:8000/health`
   - **Swagger Docs:** `http://localhost:8000/docs`

Useful container commands:
```bash
docker compose up --build -d   # Run in background
docker compose ps              # Check container health
docker compose logs -f         # Stream logs
docker compose down            # Stop containers (preserves sqlite_data volume)
```

### Option 2: Local Development (Without Docker)

**Prerequisites:** Python 3.9+, Node.js 22+, and npm.

#### Backend (Windows PowerShell)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
alembic upgrade head
uvicorn app.main:app --reload
```

#### Backend (macOS / Linux)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload
```

#### Frontend
```bash
cd frontend
npm install
cp .env.example .env.local   # Windows PowerShell: Copy-Item .env.example .env.local
npm run dev
```

---

## Environment Variables

Example templates are committed as `backend/.env.example` and `frontend/.env.example`. Actual local files (`backend/.env`, `frontend/.env.local`, root `.env`) are excluded by `.gitignore` and `.dockerignore` and must not be committed.

### Backend (`backend/.env`)

| Variable | Default / Example | Description |
|---|---|---|
| `APP_NAME` | `"Project Management Platform API"` | FastAPI application title |
| `APP_VERSION` | `"0.1.0"` | API semantic version |
| `ENVIRONMENT` | `"development"` | Runtime environment (`development` / `production`) |
| `DEBUG` | `true` | Enables SQLAlchemy query echo and debug mode |
| `API_V1_PREFIX` | `"/api/v1"` | URL prefix for versioned API routers |
| `DATABASE_URL` | `"sqlite:///./app.db"` | SQLAlchemy database URL (`/app/data/app.db` in Docker) |
| `SECRET_KEY` | `"replace-with-a-secure-random-secret"` | HMAC signing key for JWTs (change in production) |
| `ALGORITHM` | `"HS256"` | JWT signing algorithm |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `30` | Access token lifetime in minutes |
| `CORS_ORIGINS` | `["http://localhost:3000"]` | Allowed browser origins for CORS |

### Frontend (`frontend/.env.local`)

| Variable | Default / Example | Description |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://127.0.0.1:8000/api/v1` | Browser-accessible FastAPI base URL (baked at `next build` time in Docker) |

---

## Database and Migrations

- Models inherit from `app.db.base.Base` (`DeclarativeBase`) and are imported in `app/models/__init__.py` so Alembic detects schema changes.
- `backend/alembic/env.py` reads `DATABASE_URL` from `app.core.config.get_settings()` and enables `render_as_batch=True` so SQLite `ALTER TABLE` migrations run safely.
- Apply all migrations:
  ```bash
  cd backend
  alembic upgrade head
  ```
- In Docker, `backend/Dockerfile` runs `alembic upgrade head` automatically before starting `uvicorn`.

---

## Authentication

1. **Registration (`POST /api/v1/auth/register`):** Validates `UserCreate`, rejects duplicate emails with `409 Conflict`, hashes passwords with `passlib` (`bcrypt`), and returns `UserResponse` (excluding `hashed_password`).
2. **Login (`POST /api/v1/auth/login`):** Verifies credentials and issues a signed `HS256` JWT containing `sub` (user ID) and `exp` claims.
3. **Token Validation (`app/api/deps.py`):** `get_current_user` extracts the `Authorization: Bearer <token>` header via `HTTPBearer`, decodes the JWT, and loads the `User` from SQLite (returning `401 Unauthorized` on missing, invalid, or expired tokens).
4. **Logout (`POST /api/v1/auth/logout`):** Returns a confirmation message; the frontend clears the JWT from `sessionStorage` (`clearToken()` in `frontend/src/lib/auth.ts`).

---

## PBAC Authorization

Authorization is centralized in `backend/app/authz/engine.py` and configured in `backend/app/authz/policies.json`. Services call `authorize(user, action, resource)` once at the top of each protected use case; routers never perform permission checks.

### Policy Matrix

| Action | Rule |
|---|---|
| `project:view` | `user.id in resource.member_ids` |
| `project:update` / `project:delete` / `project:manage_members` | `user.id == resource.owner_id` |
| `task:create` | `user.id in resource.member_ids` (or `context.member_ids`) |
| `task:update` | `user.id == resource.creator_id` OR `user.id == resource.assignee_id` |
| `task:delete` | `resource.status` is `Todo` AND `user.id == resource.owner_id` |
| `task:complete` | `resource.assignee_id != null` AND `user.id == resource.assignee_id` AND `title`, `description`, `priority`, `due_date` are all filled |
| `notification:update` | `user.id == resource.recipient_id` |

### How a Policy Decision Is Evaluated

When a non-creator, non-assignee attempts `PATCH /api/v1/tasks/5`:
1. `task_service.update_task()` loads `Task #5` and calls `authorize(current_user, "task:update", task)`.
2. `evaluate_policy()` reads `"task:update"` from `policies.json` (`"match": "any"`, checking `user.id == resource.creator_id` or `user.id == resource.assignee_id`) using a fixed operator table without `eval()`.
3. Both conditions evaluate to `False`, so `authorize()` raises `AuthorizationError` (`403 Forbidden`, `{"detail": "Not authorized to perform 'update'."}`).

---

## API Documentation

Interactive Swagger UI is available at **`http://localhost:8000/docs`** and the OpenAPI specification at **`http://localhost:8000/openapi.json`**.

### Representative Endpoints & Examples

**Login (`POST /api/v1/auth/login`)**
```json
// Request
{
  "email": "alice@example.com",
  "password": "strongpassword123"
}

// 200 Response
{
  "access_token": "<jwt-token>",
  "token_type": "bearer"
}
```

**Create Project (`POST /api/v1/projects`)**
```json
// Request
{
  "name": "Core Platform",
  "description": "Q4 backend and UI milestones"
}

// 201 Response
{
  "id": 1,
  "name": "Core Platform",
  "description": "Q4 backend and UI milestones",
  "owner_id": 1,
  "member_ids": [1],
  "members": [
    {
      "id": 1,
      "project_id": 1,
      "user_id": 1,
      "name": "Alice",
      "email": "alice@example.com",
      "joined_at": "2026-12-16T14:00:00"
    }
  ],
  "created_at": "2026-12-16T14:00:00",
  "updated_at": "2026-12-16T14:00:00"
}
```

**List Project Tasks (`GET /api/v1/projects/1/tasks?status=Todo&priority=High&page=1&page_size=10`)**
```json
// 200 Response
{
  "items": [
    {
      "id": 1,
      "title": "Implement API validation",
      "description": "Validate due dates and required fields",
      "project_id": 1,
      "creator_id": 1,
      "assignee_id": 2,
      "priority": "High",
      "status": "Todo",
      "due_date": "2026-12-20",
      "created_at": "2026-12-16T14:05:00",
      "updated_at": "2026-12-16T14:05:00"
    }
  ],
  "total": 1,
  "page": 1,
  "page_size": 10,
  "total_pages": 1
}
```

Other endpoint groups: `/api/v1/dashboard/stats`, `/api/v1/users/search`, `/api/v1/projects/{id}/activities`, `/api/v1/notifications`, and `/health`.

---

## Testing

### Backend
The backend test suite includes unit tests (`tests/unit/test_authz.py`, 20 tests) and integration suites (`tests/integration/test_auth.py`, `test_projects.py`, `test_tasks.py`, `test_dashboard.py`, `test_activities_and_notifications.py`).

```bash
cd backend
pytest -v                 # Full suite (unit + integration)
pytest tests/unit -v      # PBAC unit tests only
```

### Frontend
```bash
cd frontend
npm run typecheck         # TypeScript compiler check (tsc --noEmit)
npm run lint              # ESLint (next lint)
npm run build             # Production Next.js build
```

---

## CI Pipeline

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) triggers on pushes and pull requests to `main` and `master`:

1. **`backend`:** Installs Python 3.9 and `backend/requirements.txt`, runs `alembic upgrade head` against a fresh SQLite DB, and executes `pytest -v`.
2. **`frontend`:** Installs Node.js 22 dependencies via `npm ci` and runs `npm run typecheck`, `npm run lint`, and `npm run build`.
3. **`docker`:** Validates `docker-compose.yml` syntax with `docker compose config --quiet`.

---

## Assumptions and Trade-offs

- **SQLite vs. PostgreSQL:** SQLite keeps local and Docker evaluation self-contained with zero external database setup. Moving to PostgreSQL later would require installing a compatible PostgreSQL driver (such as `psycopg2-binary`), updating `DATABASE_URL`, and reviewing SQLite-specific settings (such as `check_same_thread` and migration/enum handling).
- **Stateless Logout:** Short-lived JWTs (`30` minutes) are stored in `sessionStorage` and cleared client-side on logout instead of maintaining a refresh-token table or revocation blacklist.
- **Polling vs. WebSockets for Notifications:** The frontend polls `/api/v1/notifications/unread-count` every 10 seconds and refreshes on tab focus and task/member mutations, avoiding Redis or WebSocket broker complexity.
- **Native HTML5 Drag-and-Drop:** Native HTML5 drag-and-drop with optimistic rollback and a status dropdown fallback avoids React 19 peer-dependency overhead from third-party DnD packages.
- **Title Search (`ilike()`):** Task search uses SQLAlchemy's case-insensitive `ilike()` expression on `Task.title`, which SQLAlchemy adapts for SQLite; full-text indexing across descriptions is the scale-up path if moving to PostgreSQL.
