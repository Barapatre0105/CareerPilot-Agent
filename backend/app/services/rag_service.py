from pathlib import Path
from typing import Any
from docx import Document as DocxDocument
from pypdf import PdfReader
from app.agents.llm_factory import get_embeddings
from app.database import vector_store
from app.models.document import Document
EMBED_BATCH_SIZE = 50
_SEPARATORS = ("\n\n", "\n", ". ", "! ", "? ", "; ", ", ", " ", "")
def _get_embeddings_model():
    return get_embeddings()
def _split_text(
    text: str,
    chunk_size: int,
    chunk_overlap: int,
    separators: tuple[str, ...] = _SEPARATORS,
) -> list[str]:
    """Recursively split text along sentence/word boundaries with overlap."""
    text = text.strip()
    if not text:
        return []
    if len(text) <= chunk_size:
        return [text]
    sep = ""
    remaining_seps: tuple[str, ...] = ()
    for idx, candidate in enumerate(separators):
        if candidate == "" or candidate in text:
            sep = candidate
            remaining_seps = separators[idx + 1 :]
            break
    if sep == "":
        step = max(1, chunk_size - chunk_overlap)
        return [text[i : i + chunk_size].strip() for i in range(0, len(text), step) if text[i : i + chunk_size].strip()]
    raw_parts = text.split(sep)
    pieces: list[str] = []
    for part in raw_parts:
        part = part.strip()
        if not part:
            continue
        if len(part) > chunk_size and remaining_seps:
            pieces.extend(_split_text(part, chunk_size, chunk_overlap, remaining_seps))
        else:
            pieces.append(part)
    chunks: list[str] = []
    current_parts: list[str] = []
    current_len = 0
    for piece in pieces:
        join_len = len(sep) if current_parts else 0
        if current_parts and current_len + join_len + len(piece) > chunk_size:
            chunks.append(sep.join(current_parts))
            # Retain trailing pieces up to chunk_overlap for context continuity.
            while current_parts and current_len > chunk_overlap:
                removed = current_parts.pop(0)
                current_len -= len(removed) + (len(sep) if current_parts else 0)
            # Always drop if the retained prefix would still overflow with the next piece.
            while current_parts and current_len + len(sep) + len(piece) > chunk_size:
                removed = current_parts.pop(0)
                current_len -= len(removed) + (len(sep) if current_parts else 0)
        current_parts.append(piece)
        current_len = len(sep.join(current_parts))
    if current_parts:
        chunks.append(sep.join(current_parts))
    return chunks
def extract_text(file_path: str | Path) -> list[tuple[int, str]]:
    """Extract text from PDF, DOCX, or TXT files as a list of (page, text) tuples."""
    path = Path(file_path)
    ext = path.suffix.lower()
    if ext == ".pdf":
        reader = PdfReader(str(path))
        pages: list[tuple[int, str]] = []
        for page_num, page in enumerate(reader.pages, start=1):
            text = (page.extract_text() or "").strip()
            if text:
                pages.append((page_num, text))
        return pages
    if ext == ".docx":
        doc = DocxDocument(str(path))
        paragraphs = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
        combined = "\n".join(paragraphs)
        return [(1, combined)] if combined else []
    if ext == ".doc":
        from app.services.resume_service import _extract_text_from_doc

        text = _extract_text_from_doc(path)
        return [(1, text)] if text else []
    if ext in {".txt", ".md", ".csv", ".json", ".log"}:
        text = path.read_text(encoding="utf-8", errors="ignore").strip()
        return [(1, text)] if text else []
    raise ValueError(f"Unsupported file extension: {ext}")
def chunk_text(
    pages: list[tuple[int, str]],
    chunk_size: int = 800,
    chunk_overlap: int = 100,
) -> list[dict[str, Any]]:
    """Split extracted pages into ~800-character overlapping chunks respecting sentence boundaries."""
    chunks: list[dict[str, Any]] = []
    chunk_index = 0
    for page_num, text in pages:
        for piece in _split_text(text, chunk_size=chunk_size, chunk_overlap=chunk_overlap):
            cleaned = piece.strip()
            if cleaned:
                chunks.append(
                    {
                        "page": page_num,
                        "chunk_index": chunk_index,
                        "text": cleaned,
                    }
                )
                chunk_index += 1
    return chunks
def embed(texts: list[str]) -> list[list[float]]:
    """Embed a list of texts in batches using the configured Gemini embedding model."""
    if not texts:
        return []
    model = _get_embeddings_model()
    vectors: list[list[float]] = []
    for start in range(0, len(texts), EMBED_BATCH_SIZE):
        batch = texts[start : start + EMBED_BATCH_SIZE]
        vectors.extend(model.embed_documents(batch))
    return vectors
def index_document(user_id: int, document: Document) -> int:
    """Extract, chunk, embed, and store a document's vectors in ChromaDB."""
    pages = extract_text(document.file_path)
    chunks = chunk_text(pages)
    if not chunks:
        return 0
    texts = [chunk["text"] for chunk in chunks]
    embeddings = embed(texts)
    metadatas = [
        {
            "document_id": document.id,
            "filename": document.filename,
            "page": chunk["page"],
            "chunk_index": chunk["chunk_index"],
        }
        for chunk in chunks
    ]
    vector_store.add_chunks(
        user_id=user_id,
        chunks=texts,
        metadatas=metadatas,
        embeddings=embeddings,
    )
    return len(chunks)
def search(user_id: int, question: str, top_k: int = 4) -> list[dict[str, Any]]:
    """Embed a question and return top matching document chunks with metadata and score."""
    query_embedding = _get_embeddings_model().embed_query(question)
    hits = vector_store.query(
        user_id=user_id,
        query_embedding=query_embedding,
        top_k=top_k,
    )
    results: list[dict[str, Any]] = []
    for hit in hits:
        meta = hit.get("metadata") or {}
        distance = hit.get("distance")
        score = round(1.0 / (1.0 + float(distance)), 4) if distance is not None else None
        results.append(
            {
                "text": hit["text"],
                "filename": meta.get("filename"),
                "page": meta.get("page"),
                "score": score,
            }
        )
    return results