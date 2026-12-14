from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.security import decode_token
from app.database.session import get_db
from app.models.user import User

_bearer_scheme = HTTPBearer(auto_error=False)


def _unauthorized_exception() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )


def get_user_from_token(token: str, db: Session) -> User:
    """Decode a JWT, verify its signature/expiry, and load the matching user from DB."""
    if not token:
        raise _unauthorized_exception()

    payload = decode_token(token)
    sub = payload.get("sub")
    if sub is None:
        raise _unauthorized_exception()

    lookup_id: int | str = int(sub) if isinstance(sub, str) and sub.isdigit() else sub
    user = db.query(User).filter(User.id == lookup_id).first()
    if user is None:
        raise _unauthorized_exception()
    return user


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(_bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """FastAPI dependency returning the authenticated user or raising HTTP 401."""
    if credentials is None or not credentials.credentials:
        raise _unauthorized_exception()
    return get_user_from_token(credentials.credentials, db)
