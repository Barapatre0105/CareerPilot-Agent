from typing import Any

from app.core.config import settings
from app.providers.base import JobProvider, ProviderError
from app.schemas.job import NormalizedJob


class AdzunaProvider(JobProvider):
    """Job API provider backed by the Adzuna Jobs Search API."""

    provider_name = "adzuna"
    base_url = "https://api.adzuna.com/v1/api/jobs"

    def __init__(
        self,
        app_id: str | None = None,
        app_key: str | None = None,
        country: str | None = None,
    ) -> None:
        self.app_id = (app_id if app_id is not None else settings.ADZUNA_APP_ID).strip()
        self.app_key = (app_key if app_key is not None else settings.ADZUNA_APP_KEY).strip()
        self.country = (country if country is not None else settings.ADZUNA_COUNTRY).strip().lower() or "in"

    def search(
        self,
        role: str,
        location: str | None = None,
        filters: dict[str, Any] | None = None,
    ) -> list[NormalizedJob]:
        """Search Adzuna job listings and return NormalizedJob records."""
        if not self.app_id or not self.app_key:
            raise ProviderError(
                "Adzuna API credentials (ADZUNA_APP_ID and ADZUNA_APP_KEY) are not configured."
            )

        filters = filters or {}
        page = int(filters.get("page", 1))
        results_per_page = int(filters.get("results_per_page", 20))

        url = f"{self.base_url}/{self.country}/search/{page}"
        params: dict[str, Any] = {
            "app_id": self.app_id,
            "app_key": self.app_key,
            "what": role.strip(),
            "results_per_page": results_per_page,
            "content-type": "application/json",
        }

        if location and location.strip():
            params["where"] = location.strip()

        extra_terms: list[str] = []
        if filters.get("remote"):
            extra_terms.append("remote")
        if filters.get("experience"):
            extra_terms.append(str(filters["experience"]).strip())
        if extra_terms:
            params["what_and"] = " ".join(extra_terms)

        payload = self._get_json(url, params=params)
        raw_results = payload.get("results") or []

        jobs: list[NormalizedJob] = []
        for raw in raw_results:
            normalized = self._map_result(raw)
            if normalized is not None:
                jobs.append(normalized)
        return jobs

    def _map_result(self, raw: dict[str, Any]) -> NormalizedJob | None:
        """Convert one raw Adzuna job dictionary into a NormalizedJob."""
        raw_id = raw.get("id")
        title = self._strip_html(raw.get("title"))
        apply_url = (raw.get("redirect_url") or "").strip()
        if raw_id is None or not title or not apply_url:
            return None

        company_info = raw.get("company") or {}
        company = (company_info.get("display_name") or "Unknown Company").strip()
        location_info = raw.get("location") or {}
        location = (location_info.get("display_name") or "").strip() or None

        salary_text = self._format_salary(raw.get("salary_min"), raw.get("salary_max"))

        return NormalizedJob(
            external_id=str(raw_id),
            source=self.provider_name,
            title=title,
            company=company,
            location=location,
            description=self._strip_html(raw.get("description")),
            salary_text=salary_text,
            apply_url=apply_url,
            posted_at=self._parse_datetime(raw.get("created")),
        )

    @staticmethod
    def _format_salary(
        salary_min: float | int | None,
        salary_max: float | int | None,
    ) -> str | None:
        """Format salary only when the API explicitly provides numeric bounds."""
        has_min = salary_min is not None and float(salary_min) > 0
        has_max = salary_max is not None and float(salary_max) > 0
        if not has_min and not has_max:
            return None
        if has_min and has_max:
            lo = float(salary_min)
            hi = float(salary_max)
            if lo == hi:
                return f"{lo:,.0f}"
            return f"{lo:,.0f} - {hi:,.0f}"
        if has_min:
            return f"From {float(salary_min):,.0f}"
        return f"Up to {float(salary_max):,.0f}"
