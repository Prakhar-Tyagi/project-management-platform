from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.user import (
    LoginRequest,
    LogoutResponse,
    TokenResponse,
    UserCreate,
    UserResponse,
)
from app.services import auth_service

router = APIRouter(tags=["Authentication"])


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    responses={409: {"description": "Email is already registered."}},
)
def register(
    user_in: UserCreate,
    db: Session = Depends(get_db),
) -> User:
    """Register a new user account."""
    return auth_service.register_user(db, user_in)


@router.post(
    "/login",
    response_model=TokenResponse,
    responses={401: {"description": "Invalid email or password."}},
)
def login(
    login_in: LoginRequest,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Authenticate a user and return a short-lived JWT access token."""
    return auth_service.login_user(db, login_in)


@router.get(
    "/me",
    response_model=UserResponse,
    responses={401: {"description": "Missing, invalid, or expired Bearer token."}},
)
def read_current_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """Return the currently authenticated user's profile."""
    return current_user


@router.post("/logout", response_model=LogoutResponse)
def logout() -> LogoutResponse:
    """Acknowledge client-side logout.

    This initial version uses short-lived stateless JWT access tokens;
    the client is responsible for discarding the token upon logout.
    """
    return LogoutResponse(
        message="Successfully logged out. Please discard your access token."
    )
