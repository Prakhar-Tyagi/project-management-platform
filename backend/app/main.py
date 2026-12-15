from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.auth import router as auth_router
from app.api.v1.dashboard import router as dashboard_router
from app.api.v1.projects import router as projects_router
from app.api.v1.tasks import router as tasks_router
from app.api.v1.users import router as users_router
from app.core.config import get_settings

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    description=settings.app_description,
    version=settings.app_version,
    debug=settings.debug,
    docs_url="/docs",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["Health"])
def health_check() -> dict[str, str]:
    """Return a simple status payload confirming the backend is running."""
    return {
        "status": "ok",
        "app": settings.app_name,
        "version": settings.app_version,
        "environment": settings.environment,
    }


app.include_router(
    auth_router,
    prefix=f"{settings.api_v1_prefix}/auth",
)
app.include_router(
    projects_router,
    prefix=f"{settings.api_v1_prefix}/projects",
)
app.include_router(
    tasks_router,
    prefix=settings.api_v1_prefix,
)
app.include_router(
    dashboard_router,
    prefix=f"{settings.api_v1_prefix}/dashboard",
)
app.include_router(
    users_router,
    prefix=f"{settings.api_v1_prefix}/users",
)
