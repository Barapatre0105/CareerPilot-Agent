import uuid
from typing import Any

import chromadb

from app.core.config import settings

client = chromadb.PersistentClient(path=settings.CHROMA_PATH)


def get_collection(user_id: int | str) -> chromadb.Collection:
    """Return or create the per-user ChromaDB collection."""
    return client.get_or_create_collection(name=f"user_{user_id}_docs")


def add_chunks(
    user_id: int | str,
    chunks: list[str],
    metadatas: list[dict[str, Any]],
    embeddings: list[list[float]],
) -> None:
    """Store document text chunks, metadata, and embeddings in the user's collection."""
    if not chunks:
        return

    if not (len(chunks) == len(metadatas) == len(embeddings)):
        raise ValueError("chunks, metadatas, and embeddings must have the same length.")

    collection = get_collection(user_id)
    ids = [str(uuid.uuid4()) for _ in chunks]
    collection.add(
        ids=ids,
        documents=chunks,
        metadatas=metadatas,
        embeddings=embeddings,
    )


def query(
    user_id: int | str,
    query_embedding: list[float],
    top_k: int = 4,
) -> list[dict[str, Any]]:
    """Return the closest matching chunks and their metadata for the user."""
    if top_k <= 0:
        return []

    collection = get_collection(user_id)
    count = collection.count()
    if count == 0:
        return []

    # Cap n_results to existing item count so Chroma does not reject small collections.
    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=min(top_k, count),
        include=["documents", "metadatas", "distances"],
    )

    documents = (results.get("documents") or [[]])[0]
    metadatas = (results.get("metadatas") or [[]])[0]
    distances = (results.get("distances") or [[]])[0]

    return [
        {"text": doc, "metadata": meta, "distance": dist}
        for doc, meta, dist in zip(documents, metadatas, distances)
    ]


def delete_document(user_id: int | str, document_id: int | str) -> None:
    """Delete all chunks from the user's collection matching document_id."""
    collection = get_collection(user_id)
    collection.delete(where={"document_id": document_id})
