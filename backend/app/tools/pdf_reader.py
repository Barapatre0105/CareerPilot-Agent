import logging

from langchain_core.tools import BaseTool, tool

from app.database.session import SessionLocal
from app.models.document import Document
from app.services import rag_service

logger = logging.getLogger(__name__)

MAX_READ_CHARS = 6000


def make_read_document_tool(user_id: int) -> BaseTool:
    """Create a read_document tool bound to the given user_id."""

    @tool
    def read_document(document_id: int) -> str:
        """Read the beginning text of an uploaded user document by its document_id."""
        db = SessionLocal()
        try:
            document = (
                db.query(Document)
                .filter(Document.id == document_id, Document.user_id == user_id)
                .first()
            )
            if document is None:
                return "Document not found or access denied."

            pages = rag_service.extract_text(document.file_path)
        except Exception as exc:
            logger.warning(
                "Failed to read document_id=%s for user_id=%s: %s",
                document_id,
                user_id,
                exc,
            )
            return f"Error reading document: {exc}"
        finally:
            db.close()

        if not pages:
            return "No readable text found in this document."

        combined = "\n\n".join(f"[Page {page}] {text}" for page, text in pages)
        if len(combined) > MAX_READ_CHARS:
            return combined[:MAX_READ_CHARS] + "\n...[truncated]"
        return combined

    return read_document
