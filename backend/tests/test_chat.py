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

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.agents import research_agent
from app.database.base import Base
from app.database.session import get_db
from app.main import app


@pytest.fixture()
def client():
    """Provide a TestClient backed by an isolated in-memory SQLite database."""
    test_engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(bind=test_engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
        Base.metadata.drop_all(bind=test_engine)
        test_engine.dispose()


def _register_and_login(client: TestClient, name: str, email: str, password: str) -> dict[str, str]:
    reg = client.post(
        "/api/auth/register",
        json={"name": name, "email": email, "password": password},
    )
    assert reg.status_code == 201
    login = client.post(
        "/api/auth/login",
        json={"email": email, "password": password},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_unauthenticated_chat_and_history_return_401(client: TestClient) -> None:
    chat_resp = client.post("/api/chat", json={"message": "Hello"})
    assert chat_resp.status_code == 401

    history_resp = client.get("/api/conversations")
    assert history_resp.status_code == 401


def test_user_a_cannot_read_user_b_conversation(client: TestClient, monkeypatch) -> None:
    def fake_run_agent(user_id: int, message: str, history=None):
        return {
            "answer": f"Mock answer for: {message}",
            "tools_used": [],
            "steps_used": 1,
        }

    monkeypatch.setattr(research_agent, "run_agent", fake_run_agent)

    headers_a = _register_and_login(client, "User A", "usera@example.com", "password123")
    headers_b = _register_and_login(client, "User B", "userb@example.com", "password123")

    # User B starts a conversation.
    chat_b = client.post(
        "/api/chat",
        json={"message": "User B private research question"},
        headers=headers_b,
    )
    assert chat_b.status_code == 200
    conv_id_b = chat_b.json()["conversation_id"]

    # User B can read their own conversation.
    own_resp = client.get(f"/api/conversations/{conv_id_b}", headers=headers_b)
    assert own_resp.status_code == 200
    assert len(own_resp.json()) == 2

    # User A cannot read or delete User B's conversation.
    forbidden_read = client.get(f"/api/conversations/{conv_id_b}", headers=headers_a)
    assert forbidden_read.status_code == 404

    forbidden_delete = client.delete(f"/api/conversations/{conv_id_b}", headers=headers_a)
    assert forbidden_delete.status_code == 404


def test_chat_document_upload_and_search_fallback(client: TestClient, monkeypatch) -> None:
    from app.services import document_service, rag_service
    from app.tools import rag_search

    with tempfile.TemporaryDirectory() as tmpdir:
        monkeypatch.setattr(document_service, "UPLOAD_ROOT", Path(tmpdir))
        monkeypatch.setattr(
            rag_service,
            "index_document",
            lambda user_id, document: 1,
        )

        headers = _register_and_login(client, "Doc User", "docuser@example.com", "password123")

        # Empty file rejected
        empty_res = client.post(
            "/api/documents/upload",
            files={"file": ("empty.txt", b"", "text/plain")},
            headers=headers,
        )
        assert empty_res.status_code == 400

        # Unsupported extension rejected
        bad_res = client.post(
            "/api/documents/upload",
            files={"file": ("script.exe", b"MZ", "application/octet-stream")},
            headers=headers,
        )
        assert bad_res.status_code == 400

        # Upload markdown / text document
        up_res = client.post(
            "/api/documents/upload",
            files={"file": ("notes.md", b"# Career Notes\nTarget Python FastAPI roles in Nagpur.", "text/markdown")},
            headers=headers,
        )
        assert up_res.status_code == 201
        data = up_res.json()
        assert data["filename"] == "notes.md"
        assert data["status"] == "ready"

        # Verify search_documents tool fallback reads uploaded document when vector search returns empty
        me = client.get("/api/profile/me", headers=headers).json()
        user_id = me["user_id"]
        TestingSession = client.app.dependency_overrides[get_db]
        # Build a SessionLocal factory matching the override
        db_gen = TestingSession()
        session_obj = next(db_gen)
        bind = session_obj.get_bind()
        session_obj.close()
        LocalSession = sessionmaker(bind=bind, autoflush=False, autocommit=False)
        monkeypatch.setattr(rag_search, "SessionLocal", LocalSession)
        monkeypatch.setattr(rag_service, "search", lambda user_id, question, top_k=4: [])

        search_tool = rag_search.make_search_documents_tool(user_id)
        output = search_tool.invoke({"question": "What roles are in my notes?"})
        assert "notes.md" in output
        assert "Target Python FastAPI roles in Nagpur." in output
