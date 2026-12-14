from app.core.config import settings
from app.providers.adzuna import AdzunaProvider
from app.providers.base import JobProvider, ProviderError
from app.providers.jsearch import JSearchProvider

_PROVIDERS: dict[str, type[JobProvider]] = {
    "adzuna": AdzunaProvider,
    "jsearch": JSearchProvider,
}


def get_provider(provider_name: str | None = None) -> JobProvider:
    """Return the configured JobProvider instance based on JOB_API_PROVIDER."""
    name = (provider_name or settings.JOB_API_PROVIDER).strip().lower()
    provider_cls = _PROVIDERS.get(name)
    if provider_cls is None:
        supported = ", ".join(sorted(_PROVIDERS))
        raise ProviderError(
            f"Unsupported JOB_API_PROVIDER '{name}'. Expected one of: {supported}."
        )
    return provider_cls()
