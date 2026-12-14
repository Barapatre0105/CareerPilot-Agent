import logging

from langchain_core.tools import tool
from tavily import TavilyClient

from app.core.config import settings

logger = logging.getLogger(__name__)

MAX_RESULTS = 5
SNIPPET_LIMIT = 400


@tool
def web_search(query: str) -> str:
    """Search the public web for up-to-date information, news, or external facts."""
    if not settings.TAVILY_API_KEY:
        return "Web search is unavailable because TAVILY_API_KEY is not configured."

    try:
        client = TavilyClient(api_key=settings.TAVILY_API_KEY)
        response = client.search(query=query, max_results=MAX_RESULTS)
    except Exception as exc:
        logger.warning("Tavily web_search failed for query=%r: %s", query, exc)
        return f"Web search error: {exc}"

    results = response.get("results") or []
    if not results:
        return "No web search results found."

    lines: list[str] = []
    for idx, item in enumerate(results[:MAX_RESULTS], start=1):
        title = item.get("title") or "Untitled"
        url = item.get("url") or ""
        snippet = (item.get("content") or "").strip()[:SNIPPET_LIMIT]
        lines.append(f"{idx}. {title}\nURL: {url}\nSnippet: {snippet}")
    return "\n\n".join(lines)
