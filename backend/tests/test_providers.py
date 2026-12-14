import os
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault("SECRET_KEY", "test-secret-key-for-pytest")
os.environ.setdefault("GOOGLE_API_KEY", "test-google-api-key")
os.environ.setdefault("GEMINI_MODEL", "gemini-2.5-flash")
os.environ.setdefault("EMBEDDING_MODEL", "text-embedding-004")
os.environ.setdefault("CHROMA_PATH", tempfile.mkdtemp(prefix="chroma_test_"))

import httpx
import pytest

from app.providers.adzuna import AdzunaProvider
from app.providers.base import ProviderError
from app.providers.factory import get_provider
from app.providers.jsearch import JSearchProvider


class _FakeResponse:
    def __init__(self, status_code: int, payload: dict | None = None, text: str = "") -> None:
        self.status_code = status_code
        self._payload = payload
        self.text = text

    def json(self):
        return self._payload


def test_adzuna_normalizes_results_and_salary() -> None:
    payload = {
        "results": [
            {
                "id": 101,
                "title": "<b>Data Analyst</b>",
                "company": {"display_name": "Acme Corp"},
                "location": {"display_name": "Nagpur, India"},
                "description": "<p>Python and SQL</p>",
                "salary_min": 400000,
                "salary_max": 600000,
                "redirect_url": "https://example.com/101",
                "created": "2026-12-01T10:00:00Z",
            },
            {
                "id": "102",
                "title": "Junior Analyst",
                "company": {"display_name": "Beta LLC"},
                "location": {"display_name": "Pune"},
                "description": "Excel and Power BI",
                "redirect_url": "https://example.com/102",
            },
        ]
    }
    provider = AdzunaProvider(app_id="id", app_key="key", country="in")

    with patch("app.providers.base.httpx.get", return_value=_FakeResponse(200, payload)):
        jobs = provider.search("Data Analyst", "Nagpur", {"remote": True})

    assert len(jobs) == 2
    assert jobs[0].external_id == "101"
    assert jobs[0].source == "adzuna"
    assert jobs[0].title == "Data Analyst"
    assert jobs[0].salary_text == "400,000 - 600,000"
    assert jobs[1].salary_text is None


def test_jsearch_normalizes_results() -> None:
    payload = {
        "data": [
            {
                "job_id": "js-1",
                "job_title": "Backend Engineer",
                "employer_name": "Gamma Tech",
                "job_city": "Pune",
                "job_country": "India",
                "job_description": "FastAPI and PostgreSQL",
                "job_apply_link": "https://example.com/js-1",
            }
        ]
    }
    provider = JSearchProvider(api_key="test-key")

    with patch("app.providers.base.httpx.get", return_value=_FakeResponse(200, payload)):
        jobs = provider.search("Backend Engineer", "Pune")

    assert len(jobs) == 1
    assert jobs[0].source == "jsearch"
    assert jobs[0].external_id == "js-1"
    assert jobs[0].location == "Pune, India"
    assert jobs[0].salary_text is None


def test_provider_retries_on_5xx_and_timeout_with_backoff() -> None:
    provider = AdzunaProvider(app_id="id", app_key="key")
    responses = [
        _FakeResponse(503),
        _FakeResponse(502),
        _FakeResponse(200, {"results": []}),
    ]

    with (
        patch("app.providers.base.httpx.get", side_effect=responses) as mock_get,
        patch("app.providers.base.time.sleep") as mock_sleep,
    ):
        jobs = provider.search("Developer")

    assert jobs == []
    assert mock_get.call_count == 3
    assert [c.args[0] for c in mock_sleep.call_args_list] == [0.5, 1.0]

    with (
        patch("app.providers.base.httpx.get", side_effect=httpx.TimeoutException("timeout")) as mock_get,
        patch("app.providers.base.time.sleep"),
        pytest.raises(ProviderError, match="request failed"),
    ):
        provider.search("Developer")

    assert mock_get.call_count == 3


def test_provider_raises_immediately_on_429_and_4xx() -> None:
    provider = AdzunaProvider(app_id="id", app_key="key")

    for status_code in (429, 403):
        with (
            patch("app.providers.base.httpx.get", return_value=_FakeResponse(status_code, text="denied")) as mock_get,
            pytest.raises(ProviderError),
        ):
            provider.search("Developer")
        assert mock_get.call_count == 1


def test_provider_factory_returns_configured_provider() -> None:
    assert isinstance(get_provider("adzuna"), AdzunaProvider)
    assert isinstance(get_provider("jsearch"), JSearchProvider)
    with pytest.raises(ProviderError):
        get_provider("unknown")
