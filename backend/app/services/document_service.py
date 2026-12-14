import logging
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.database import vector_store
from app.models.document import Document
from app.models.user import User
from app.services import rag_service

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = {".pdf", ".docx", ".doc", ".txt", ".md", ".csv", ".json", ".log"}
UPLOAD_ROOT = Path("uploads")


def save_upload(db: Session, user: User, file: UploadFile) -> Document:
    """Validate, store, and index an uploaded document for the user."""
    original_name = Path(file.filename or "").name
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        allowed_label = ", ".join(sorted(e.lstrip(".") for e in ALLOWED_EXTENSIONS))
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type. Allowed types: {allowed_label}.",
        )

    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    file.file.seek(0)
    content = file.file.read(max_bytes + 1)
    if len(content) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_MB} MB.",
        )

    user_dir = UPLOAD_ROOT / f"user_{user.id}"
    user_dir.mkdir(parents=True, exist_ok=True)
    # Use a generated UUID filename on disk so user-supplied filenames cannot traverse paths.
    safe_filename = f"{uuid.uuid4().hex}{ext}"
    dest_path = user_dir / safe_filename
    dest_path.write_bytes(content)

    document = Document(
        user_id=user.id,
        filename=original_name or safe_filename,
        file_path=str(dest_path),
        status="processing",
        chunk_count=0,
    )
    db.add(document)
    db.commit()
    db.refresh(document)

    try:
        chunk_count = rag_service.index_document(user.id, document)
        document.status = "ready"
        document.chunk_count = chunk_count
    except Exception:
        logger.exception("Failed to index document id=%s for user_id=%s", document.id, user.id)
        document.status = "failed"

    db.commit()
    db.refresh(document)
    return document


def list_documents(db: Session, user: User) -> list[Document]:
    """Return the user's documents ordered newest first."""
    return (
        db.query(Document)
        .filter(Document.user_id == user.id)
        .order_by(Document.created_at.desc(), Document.id.desc())
        .all()
    )


def delete_document(db: Session, user: User, doc_id: int) -> None:
    """Verify ownership and delete the document's vectors, disk file, and DB row."""
    document = (
        db.query(Document)
        .filter(Document.id == doc_id, Document.user_id == user.id)
        .first()
    )
    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )

    vector_store.delete_document(user.id, document.id)
    Path(document.file_path).unlink(missing_ok=True)
    db.delete(document)
    db.commit()
