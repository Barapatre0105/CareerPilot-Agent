import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

# Ensure Settings can initialize even when tests run without a .env file.
os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault("SECRET_KEY", "test-secret-key-for-pytest")
os.environ.setdefault("GOOGLE_API_KEY", "test-google-api-key")
os.environ.setdefault("GEMINI_MODEL", "gemini-2.5-flash")
os.environ.setdefault("EMBEDDING_MODEL", "text-embedding-004")
os.environ.setdefault("CHROMA_PATH", tempfile.mkdtemp(prefix="chroma_test_"))

from app.tools import web_search as web_search_module
from app.tools.calculator import calculate
from app.tools.web_search import web_search


def test_calculator_valid_expressions() -> None:
    assert calculate.invoke({"expression": "2 + 3 * 4"}) == "14"
    assert calculate.invoke({"expression": "(10 - 2) / 4"}) == "2"
    assert calculate.invoke({"expression": "2 ** 5"}) == "32"
    assert calculate.invoke({"expression": "-5 + 2.5"}) == "-2.5"


def test_calculator_rejects_unsafe_and_invalid_input() -> None:
    unsafe_call = calculate.invoke({"expression": "__import__('os').system('echo hacked')"})
    assert unsafe_call.startswith("Calculation error:")

    builtin_call = calculate.invoke({"expression": "open('secret.txt').read()"})
    assert builtin_call.startswith("Calculation error:")

    bool_input = calculate.invoke({"expression": "True + 1"})
    assert bool_input.startswith("Calculation error:")

    div_zero = calculate.invoke({"expression": "10 / 0"})
    assert div_zero == "Calculation error: division by zero."


def test_web_search_handles_api_error(monkeypatch) -> None:
    class FailingTavilyClient:
        def __init__(self, api_key: str) -> None:
            self.api_key = api_key

        def search(self, query: str, max_results: int = 5):
            raise RuntimeError("Tavily service unavailable")

    monkeypatch.setattr(web_search_module.settings, "TAVILY_API_KEY", "fake-tavily-key")
    monkeypatch.setattr(web_search_module, "TavilyClient", FailingTavilyClient)

    result = web_search.invoke({"query": "LangGraph documentation"})
    assert result.startswith("Web search error:")
    assert "Tavily service unavailable" in result


def test_web_search_missing_api_key(monkeypatch) -> None:
    monkeypatch.setattr(web_search_module.settings, "TAVILY_API_KEY", "")
    result = web_search.invoke({"query": "LangGraph documentation"})
    assert "TAVILY_API_KEY is not configured" in result
