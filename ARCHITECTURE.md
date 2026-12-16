# TaskFlow — System Architecture

This document describes the internal architecture, data flow, authorization model, and deployment design of the TaskFlow platform.

---

## 1. System Architecture Overview

TaskFlow separates browser presentation, HTTP routing, business logic, policy evaluation, and relational persistence into distinct layers.

```mermaid
flowchart LR
    Browser["Browser (Next.js 15 App Router)"] -->|"HTTPS / JSON + Bearer JWT"| FastAPI["FastAPI Backend (:8000)"]
    FastAPI -->|"Depends(get_current_user, get_db)"| Services["Service Layer (app/services)"]
    Services -->|"authorize(user, action, resource)"| PBAC["PBAC Engine (app/authz)"]
    Services -->|"SQLAlchemy 2.0 ORM"| SQLite[("SQLite (/app/data/app.db)")]
    PBAC -->|"Reads"| Policies["policies.json"]
```

---

## 2. Backend Layered Architecture

The backend follows a modular layered layout under `backend/app/`:

| Layer | Location | Responsibility |
|---|---|---|
| **Core** | `app/core/config.py`, `app/core/security.py` | Environment configuration via `pydantic_settings.BaseSettings` (`get_settings()`), `bcrypt` password hashing, and `HS256` JWT creation/decoding |
| **Database** | `app/db/base.py`, `app/db/session.py` | SQLAlchemy `DeclarativeBase` (`Base`), `engine` (with `check_same_thread=False` for SQLite), `SessionLocal`, and `get_db()` session lifecycle dependency |
| **Models** | `app/models/*.py` | SQLAlchemy 2.0 ORM entities (`User`, `Project`, `ProjectMember`, `Task`, `ActivityLog`, `Notification`) |
| **Schemas** | `app/schemas/*.py` | Pydantic v2 input validation and output serialization models (`ConfigDict(from_attributes=True)`) |
| **Authorization** | `app/authz/engine.py`, `app/authz/policies.json` | Pure, data-driven PBAC engine (`authorize`, `evaluate_policy`, `AuthorizationError`) |
| **Services** | `app/services/*.py` | Use-case orchestration, PBAC enforcement, database transactions, audit logging, and notification triggers |
| **Dependencies** | `app/api/deps.py` | `get_current_user` Bearer token extraction, JWT validation, and user lookup |
| **Routers** | `app/api/v1/*.py` | Thin HTTP endpoints mapping URLs, query parameters, and response models without business or permission logic |

---

## 3. Frontend Architecture

The frontend uses **Next.js 15 (App Router)** with TypeScript and Tailwind CSS under `frontend/src/`:

- **Pages (`src/app/`):**
  - Public: `/` (landing page with static `DashboardPreview`), `/login`, `/register`.
  - Protected: `/dashboard`, `/projects`, `/projects/[id]`.
- **Authenticated Layout (`src/components/layout/AuthenticatedShell.tsx`):**
  - Verifies the JWT via `getToken()` and `GET /api/v1/auth/me` on mount, redirects unauthenticated users to `/login`, listens to `AUTH_CHANGE_EVENT` for mid-session `401` sign-outs, and exposes `useAuthenticatedUser()` via React Context.
- **API Client (`src/lib/api.ts` + domain modules):**
  - `apiRequest<T>()` automatically attaches `Authorization: Bearer <token>` from `sessionStorage`, maps `400`/`401`/`403`/`404`/`500+` responses to user-friendly `ApiError` messages, and clears stale tokens on `401` for protected routes.
  - Domain modules (`auth.ts`, `dashboard.ts`, `projects.ts`, `tasks.ts`, `users.ts`, `activities.ts`, `notifications.ts`) isolate endpoint paths and query building from UI components.
- **State & Forms:**
  - Components manage local loading, error (`ErrorAlert` with Dismiss/Retry), empty, and confirmation (`ConfirmDialog`) states, using shared helpers in `src/lib/validation.ts` for field-level validation.

---

## 4. Request Lifecycle

1. A client component calls a domain helper (e.g., `updateTask()` in `src/lib/tasks.ts`), which delegates to `apiRequest()`.
2. `apiRequest()` attaches `Content-Type: application/json` and `Authorization: Bearer <token>` and sends the request to `NEXT_PUBLIC_API_BASE_URL`.
3. FastAPI matches the route in `app/api/v1/`, validates path/query/body inputs against Pydantic v2 schemas, and resolves `Depends(get_db)` and `Depends(get_current_user)`.
4. The router invokes the corresponding function in `app/services/`.
5. The service loads the target ORM entity, calls `authorize(current_user, action, resource)`, mutates state, records `ActivityLog` / `Notification` rows in the same transaction, commits, and returns the updated model.
6. FastAPI serializes the response through `response_model` and `get_db()` closes the SQLAlchemy session in its `finally` block.

---

## 5. Authentication Flow

```mermaid
sequenceDiagram
    actor User
    participant FE as "Next.js Client"
    participant API as "FastAPI (/api/v1/auth)"
    participant Sec as "core/security.py"
    participant DB as "SQLite (users)"

    User->>FE: Submit registration form
    FE->>API: POST /register (name, email, password)
    API->>DB: Check email uniqueness
    API->>Sec: hash_password(password) via bcrypt
    API->>DB: Insert User
    API-->>FE: 201 UserResponse

    User->>FE: Submit login form
    FE->>API: POST /login (email, password)
    API->>DB: Fetch User by email
    API->>Sec: verify_password() & create_access_token(sub=user.id)
    API-->>FE: 200 TokenResponse (access_token)
    FE->>FE: Store JWT in sessionStorage & emit AUTH_CHANGE_EVENT

    FE->>API: GET /me (Authorization: Bearer <jwt>)
    API->>Sec: decode_access_token()
    API->>DB: Fetch User by sub
    API-->>FE: 200 UserResponse (or 401 if invalid/expired)
```

---

## 6. PBAC Authorization Flow

Authorization is completely decoupled from HTTP routers and RBAC roles. `authorize(user, action, resource, context=None)` in `app/authz/engine.py` evaluates rules stored in `app/authz/policies.json` using a fixed operator dispatch table (`eq`, `eq_ci`, `ne`, `in`, `not_none`, `is_true`, `all_filled`)—never `eval()`.

```mermaid
sequenceDiagram
    participant Router as "API Router"
    participant Service as "Service Layer"
    participant Engine as "authz/engine.py"
    participant Policy as "policies.json"

    Router->>Service: Call use case (db, current_user, payload)
    Service->>Service: Load resource + relationships
    Service->>Engine: authorize(current_user, action, resource)
    Engine->>Policy: Load rule for action (cached)
    Engine->>Engine: Resolve dotted paths & evaluate conditions
    alt All/Any conditions satisfied
        Engine-->>Service: Return None (allowed)
        Service->>Service: Mutate DB, log activity, notify
        Service-->>Router: Return result
    else Condition failed or unknown action
        Engine-->>Router: Raise AuthorizationError (HTTP 403)
    end
```

---

## 7. Database Design

```mermaid
erDiagram
    users ||--o{ projects : owns
    users ||--o{ project_members : joins
    projects ||--o{ project_members : has
    projects ||--o{ tasks : contains
    users ||--o{ tasks : creates
    users ||--o{ tasks : assigned_to
    users ||--o{ notifications : receives
    users ||--o{ activity_logs : acts

    users {
        int id PK
        string name
        string email UK
        string hashed_password
        datetime created_at
        datetime updated_at
    }
    projects {
        int id PK
        string name
        text description
        int owner_id FK
        datetime created_at
        datetime updated_at
    }
    project_members {
        int id PK
        int project_id FK
        int user_id FK
        datetime joined_at
    }
    tasks {
        int id PK
        string title
        text description
        int project_id FK
        int creator_id FK
        int assignee_id FK
        enum priority
        enum status
        date due_date
        datetime created_at
        datetime updated_at
    }
    activity_logs {
        int id PK
        int project_id
        int actor_id FK
        string actor_name
        string action
        string resource_type
        int resource_id
        string resource_name
        text description
        datetime created_at
    }
    notifications {
        int id PK
        int recipient_id FK
        string title
        text message
        string notification_type
        int project_id FK
        int task_id FK
        bool is_read
        datetime created_at
    }
```

Key schema invariants:
- `project_members` enforces a unique constraint on `(project_id, user_id)`. Creating a project also inserts the owner into `project_members` so membership queries cover all accessible projects.
- `tasks` defines composite indexes on `(project_id, status)` and `(project_id, priority)` plus indexes on `title`, `creator_id`, and `assignee_id`.
- `activity_logs.project_id` and `resource_id` are indexed integers without `ON DELETE CASCADE` so audit history survives project or task deletion.

---

## 8. Task Lifecycle

1. **Creation (`POST /projects/{id}/tasks`):** Requires `task:create` (project member). If `assignee_id` is provided, `_validate_assignee_is_member()` verifies the assignee belongs to the project (`400` otherwise). If created directly as `Completed`, `task:complete` is also enforced.
2. **Assignment & Updates (`PATCH /tasks/{id}`):** Requires `task:update` (creator OR assignee). Assignee changes re-validate project membership. Setting `status="Completed"` via `PATCH` also invokes `authorize(current_user, "task:complete", task)`.
3. **Completion (`PATCH /tasks/{id}/complete`):** Requires `task:complete` (`assignee_id` is set, requester is the assignee, and `title`, `description`, `priority`, and `due_date` are all populated).
4. **Deletion (`DELETE /tasks/{id}`):** Requires `task:delete` (task status is `Todo` AND requester is the parent project's owner).

---

## 9. Activity Logging and Notification Architecture

- **Activity Logging (`app/services/activity_service.py`):**
  - `record_activity()` appends an `ActivityLog` entry inside the same SQLAlchemy transaction as the mutating operation. Because PBAC and validation checks run beforehand, failed requests never create audit records.
  - `GET /api/v1/projects/{id}/activities` enforces `project:view` and returns newest-first paginated entries. No create/update/delete routes exist for activities.
- **Notifications (`app/services/notification_service.py`):**
  - `create_notification()` creates notifications for member additions, task assignments, important task updates, and task completions, skipping self-notifications (`recipient_id == actor_id`) and duplicate unread entries.
  - `GET /api/v1/notifications`, `GET /api/v1/notifications/unread-count`, `PATCH /api/v1/notifications/{id}/read` (guarded by `notification:update`), and `PATCH /api/v1/notifications/read-all` are strictly scoped to `current_user.id`.
  - The frontend `NotificationBell` polls `/unread-count` every 10 seconds and refreshes on tab focus and task/member mutations.

---

## 10. API Design

- **REST Conventions:** Resource-oriented routes under `/api/v1` returning `200` (OK), `201` (Created), `204` (No Content), `400` (Bad Request), `401` (Unauthorized), `403` (Forbidden), `404` (Not Found), and `409` (Conflict).
- **Validation & Serialization:** Pydantic v2 schemas validate inputs and strip sensitive fields such as `hashed_password` from responses.
- **Pagination & Filtering:** `GET /projects/{id}/tasks`, `GET /projects/{id}/activities`, and `GET /notifications` return `{ items, total, page, page_size, total_pages }`, with `q` (title `ILIKE`), `status`, and `priority` filters on tasks.
- **Error Handling:** FastAPI validation errors (`422`) and `HTTPException` / `AuthorizationError` responses return structured JSON (`{"detail": "..."}`).

---

## 11. Docker and Deployment Architecture

- **`backend` (`taskflow-backend`):** `python:3.9-slim` image running as non-root `app`, exposing port `8000`, mounting `sqlite_data:/app/data` (`DATABASE_URL=sqlite:////app/data/app.db`), and executing `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000`. A `HEALTHCHECK` polls `http://127.0.0.1:8000/health`.
- **`frontend` (`taskflow-frontend`):** Multi-stage `node:22-alpine` Next.js standalone build running `node server.js` as non-root `nextjs` on port `3000`, waiting on `backend` `service_healthy`.
- **Browser vs. Internal Networking:** `NEXT_PUBLIC_API_BASE_URL` is passed as a build `ARG` (`http://localhost:8000/api/v1`) because client-side browser requests resolve `localhost:8000` on the host rather than the internal Docker service name `backend`.

---

## 12. CI Workflow

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs three parallel jobs on `push` and `pull_request` to `main`/`master`:
- **`backend`:** Installs Python 3.9 dependencies, runs `alembic upgrade head` against a fresh SQLite DB, and executes `pytest -v`.
- **`frontend`:** Installs Node.js 22 dependencies via `npm ci` and runs `npm run typecheck`, `npm run lint`, and `npm run build`.
- **`docker`:** Validates `docker-compose.yml` via `docker compose config --quiet`.

---

## 13. Security Considerations

- **Password Storage:** Passwords are salted and hashed with `bcrypt` via `passlib` and never returned in API responses or audit logs.
- **JWT Handling:** Tokens carry `sub` and `exp` claims signed with `SECRET_KEY` (`HS256`). Missing, malformed, or expired tokens return `401`. The frontend stores the token in `sessionStorage` and clears it on logout or `401`.
- **Authorization Enforcement:** All resource operations check PBAC policies in the service layer; unknown actions fail closed with `403`.
- **CORS & Secrets:** `CORS_ORIGINS` restricts allowed browser origins; `.env` files are excluded via `.gitignore` and `.dockerignore`, and `SECRET_KEY` is injected via environment variables.

---

## 14. Design Decisions and Trade-offs

- **Centralized JSON PBAC vs. RBAC:** Evaluates resource attributes (`owner_id`, `creator_id`, `assignee_id`, `status`, `member_ids`) directly, avoiding rigid role hierarchies and keeping policy changes declarative.
- **SQLite with Batch Migrations vs. PostgreSQL:** Minimizes setup friction and keeps Docker Compose to two containers. Moving to PostgreSQL for multi-writer concurrency would require installing a compatible PostgreSQL driver, updating `DATABASE_URL`, and reviewing SQLite-specific engine and migration adjustments.
- **Stateless Access Tokens vs. Refresh Token Table:** Simplifies auth and logout by using short-lived JWTs (`ACCESS_TOKEN_EXPIRE_MINUTES`, `30` minutes by default), requiring re-login once the token expires.
- **REST Polling vs. WebSockets:** Keeps notification delivery simple and stateless without introducing Redis or persistent socket connections.
