from typing import Any

from app.core.config import settings
from app.providers.base import JobProvider, ProviderError
from app.schemas.job import NormalizedJob


class JSearchProvider(JobProvider):
    """Job API provider backed by RapidAPI JSearch."""

    provider_name = "jsearch"
    base_url = "https://jsearch.p.rapidapi.com/search"

    def __init__(self, api_key: str | None = None) -> None:
        self.api_key = (api_key if api_key is not None else settings.JSEARCH_API_KEY).strip()

    def search(
        self,
        role: str,
        location: str | None = None,
        filters: dict[str, Any] | None = None,
    ) -> list[NormalizedJob]:
        """Search JSearch job listings and return NormalizedJob records."""
        if not self.api_key:
            raise ProviderError("JSearch API key (JSEARCH_API_KEY) is not configured.")

        filters = filters or {}
        query_parts = [role.strip()]
        if location and location.strip():
            query_parts.append(f"in {location.strip()}")
        if filters.get("experience"):
            query_parts.append(str(filters["experience"]).strip())

        params: dict[str, Any] = {
            "query": " ".join(query_parts),
            "page": str(filters.get("page", 1)),
            "num_pages": "1",
        }
        if filters.get("remote"):
            params["remote_jobs_only"] = "true"

        headers = {
            "X-RapidAPI-Key": self.api_key,
            "X-RapidAPI-Host": "jsearch.p.rapidapi.com",
        }

        payload = self._get_json(self.base_url, params=params, headers=headers)
        raw_results = payload.get("data") or []

        jobs: list[NormalizedJob] = []
        for raw in raw_results:
            normalized = self._map_result(raw)
            if normalized is not None:
                jobs.append(normalized)
        return jobs

    def _map_result(self, raw: dict[str, Any]) -> NormalizedJob | None:
        """Convert one raw JSearch job dictionary into a NormalizedJob."""
        raw_id = raw.get("job_id")
        title = (raw.get("job_title") or "").strip()
        apply_url = (raw.get("job_apply_link") or "").strip()
        if not raw_id or not title or not apply_url:
            return None

        company = (raw.get("employer_name") or "Unknown Company").strip()
        loc_parts = [
            part.strip()
            for part in (
                raw.get("job_city") or "",
                raw.get("job_state") or "",
                raw.get("job_country") or "",
            )
            if part and part.strip()
        ]
        location = ", ".join(loc_parts) if loc_parts else ("Remote" if raw.get("job_is_remote") else None)

        salary_text = self._format_salary(
            raw.get("job_min_salary"),
            raw.get("job_max_salary"),
            raw.get("job_salary_currency"),
            raw.get("job_salary_period"),
        )

        return NormalizedJob(
            external_id=str(raw_id),
            source=self.provider_name,
            title=title,
            company=company,
            location=location,
            description=(raw.get("job_description") or "").strip(),
            salary_text=salary_text,
            apply_url=apply_url,
            posted_at=self._parse_datetime(raw.get("job_posted_at_datetime_utc")),
        )

    @staticmethod
    def _format_salary(
        salary_min: float | int | None,
        salary_max: float | int | None,
        currency: str | None,
        period: str | None,
    ) -> str | None:
        """Format salary only when JSearch provides numeric bounds."""
        has_min = salary_min is not None and float(salary_min) > 0
        has_max = salary_max is not None and float(salary_max) > 0
        if not has_min and not has_max:
            return None

        prefix = f"{currency.strip()} " if currency and currency.strip() else ""
        suffix = f" / {period.strip().lower()}" if period and period.strip() else ""

        if has_min and has_max:
            lo = float(salary_min)
            hi = float(salary_max)
            span = f"{lo:,.0f}" if lo == hi else f"{lo:,.0f} - {hi:,.0f}"
        elif has_min:
            span = f"From {float(salary_min):,.0f}"
        else:
            span = f"Up to {float(salary_max):,.0f}"

        return f"{prefix}{span}{suffix}"
