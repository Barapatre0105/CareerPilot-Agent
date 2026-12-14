import logging
from pathlib import Path

from langchain_core.tools import BaseTool, tool

from app.database.session import SessionLocal
from app.models.document import Document
from app.services import rag_service

logger = logging.getLogger(__name__)


def _fallback_read_recent_documents(user_id: int) -> list[dict]:
    """Read text excerpts directly from user's uploaded documents if vector search returns empty."""
    db = SessionLocal()
    try:
        docs = (
            db.query(Document)
            .filter(Document.user_id == user_id)
            .order_by(Document.created_at.desc(), Document.id.desc())
            .limit(3)
            .all()
        )
        excerpts: list[dict] = []
        for doc in docs:
            path = Path(doc.file_path)
            if not path.is_file():
                continue
            try:
                pages = rag_service.extract_text(path)
            except Exception:
                continue
            for page_num, text in pages[:2]:
                excerpts.append(
                    {
                        "filename": doc.filename,
                        "page": page_num,
                        "text": text[:1500],
                    }
                )
        return excerpts
    finally:
        db.close()


def make_search_documents_tool(user_id: int) -> BaseTool:
    """Create a search_documents tool bound to the given user_id."""

    @tool
    def search_documents(question: str) -> str:
        """Search the user's uploaded documents for passages relevant to the question."""
        hits: list[dict] = []
        try:
            hits = rag_service.search(user_id=user_id, question=question, top_k=4)
        except Exception as exc:
            logger.warning("Document vector search failed for user_id=%s: %s", user_id, exc)

        if not hits:
            hits = _fallback_read_recent_documents(user_id)

        if not hits:
            return "No relevant information found in uploaded documents."

        formatted: list[str] = []
        for hit in hits:
            filename = hit.get("filename") or "unknown"
            page = hit.get("page") if hit.get("page") is not None else "?"
            formatted.append(f"[{filename}, page {page}] {hit['text']}")
        return "\n\n".join(formatted)

    return search_documents
