import threading
import time
from collections import defaultdict, deque
from collections.abc import Callable

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt

from app.core.config import settings
from app.core.security import ALGORITHM

_optional_bearer = HTTPBearer(auto_error=False)


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter keyed by user ID or client IP."""

    def __init__(self, max_requests: int = 20, window_seconds: float = 60.0) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._lock = threading.Lock()
        self._requests: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        """Record a request for key or raise HTTP 429 if the window limit is exceeded."""
        now = time.monotonic()
        cutoff = now - self.window_seconds

        with self._lock:
            timestamps = self._requests[key]
            while timestamps and timestamps[0] <= cutoff:
                timestamps.popleft()

            if len(timestamps) >= self.max_requests:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Rate limit exceeded. Maximum {self.max_requests} requests per minute.",
                )

            timestamps.append(now)

    def reset(self) -> None:
        """Clear all recorded request timestamps."""
        with self._lock:
            self._requests.clear()


def _extract_client_ip(request: Request) -> str:
    """Resolve client IP from X-Forwarded-For or the underlying socket address."""
    forwarded_for = request.headers.get("X-Forwarded-For")
    if forwarded_for:
        first_ip = forwarded_for.split(",")[0].strip()
        if first_ip:
            return first_ip
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def get_rate_limit_key(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = None,
    user_id: int | str | None = None,
) -> str:
    """Return a stable rate-limit key preferring user ID and falling back to client IP."""
    if user_id is not None:
        return f"user:{user_id}"

    if credentials and credentials.credentials:
        try:
            payload = jwt.decode(
                credentials.credentials,
                settings.JWT_SECRET,
                algorithms=[ALGORITHM],
            )
            sub = payload.get("sub")
            if sub is not None:
                return f"user:{sub}"
        except JWTError:
            pass

    return f"ip:{_extract_client_ip(request)}"


def create_rate_limit_dependency(
    limiter: SlidingWindowRateLimiter,
) -> Callable[..., None]:
    """Create a FastAPI dependency that enforces the provided limiter per user or IP."""

    def _rate_limit_dependency(
        request: Request,
        credentials: HTTPAuthorizationCredentials | None = Depends(_optional_bearer),
    ) -> None:
        key = get_rate_limit_key(request, credentials=credentials)
        limiter.check(key)

    return _rate_limit_dependency


chat_limiter = SlidingWindowRateLimiter(max_requests=20, window_seconds=60.0)
job_search_limiter = SlidingWindowRateLimiter(max_requests=20, window_seconds=60.0)

limit_chat_requests = create_rate_limit_dependency(chat_limiter)
limit_job_search_requests = create_rate_limit_dependency(job_search_limiter)
