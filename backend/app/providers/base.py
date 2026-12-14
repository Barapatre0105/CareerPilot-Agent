from abc import ABC, abstractmethod
from datetime import datetime
import re
import time
from typing import Any

import httpx

from app.schemas.job import NormalizedJob

_HTML_TAG_RE = re.compile(r"<[^>]+>")


class ProviderError(Exception):
    """Raised when a job API provider fails, rejects a request, or is misconfigured."""


class JobProvider(ABC):
    """Abstract base class for live job search API providers."""

    provider_name: str = "base"
    timeout_seconds: float = 8.0
    max_retries: int = 2
    base_backoff_seconds: float = 0.5

    @abstractmethod
    def search(
        self,
        role: str,
        location: str | None = None,
        filters: dict[str, Any] | None = None,
    ) -> list[NormalizedJob]:
        """Fetch live job listings and map them into NormalizedJob objects."""

    def _get_json(
        self,
        url: str,
        *,
        params: dict[str, Any] | None = None,
        headers: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        """Execute HTTP GET with 8s timeout, exponential-backoff retries on timeout/5xx, and clear 4xx/429 errors."""
        last_error: str | None = None

        for attempt in range(self.max_retries + 1):
            try:
                response = httpx.get(
                    url,
                    params=params,
                    headers=headers,
                    timeout=self.timeout_seconds,
                )
            except (httpx.TimeoutException, httpx.RequestError) as exc:
                last_error = f"{self.provider_name} request failed: {exc}"
                if attempt < self.max_retries:
                    time.sleep(self.base_backoff_seconds * (2**attempt))
                    continue
                raise ProviderError(last_error) from exc

            status_code = response.status_code
            if status_code == 429:
                raise ProviderError(
                    f"{self.provider_name} API rate limit exceeded (429). Please try again later."
                )
            if 400 <= status_code < 500:
                detail = response.text.strip()[:200]
                raise ProviderError(
                    f"{self.provider_name} API rejected request ({status_code}): {detail or 'client error'}"
                )
            if status_code >= 500:
                last_error = f"{self.provider_name} API server error ({status_code})."
                if attempt < self.max_retries:
                    time.sleep(self.base_backoff_seconds * (2**attempt))
                    continue
                raise ProviderError(last_error)

            try:
                data = response.json()
            except ValueError as exc:
                raise ProviderError(
                    f"{self.provider_name} API returned invalid JSON."
                ) from exc

            if not isinstance(data, dict):
                raise ProviderError(
                    f"{self.provider_name} API returned unexpected payload format."
                )
            return data

        raise ProviderError(last_error or f"{self.provider_name} request failed.")

    @staticmethod
    def _strip_html(text: str | None) -> str:
        """Remove simple HTML markup returned by some job APIs."""
        if not text:
            return ""
        return _HTML_TAG_RE.sub("", text).strip()

    @staticmethod
    def _parse_datetime(value: str | None) -> datetime | None:
        """Parse an ISO-8601 timestamp string if valid, otherwise return None."""
        if not value or not isinstance(value, str):
            return None
        normalized = value.strip()
        if normalized.endswith("Z"):
            normalized = normalized[:-1] + "+00:00"
        try:
            return datetime.fromisoformat(normalized)
        except ValueError:
            return None
