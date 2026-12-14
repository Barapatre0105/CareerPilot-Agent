import io
import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault("SECRET_KEY", "test-secret-key-for-pytest")
os.environ.setdefault("GOOGLE_API_KEY", "test-google-api-key")
os.environ.setdefault("GEMINI_MODEL", "gemini-2.5-flash")
os.environ.setdefault("EMBEDDING_MODEL", "text-embedding-004")
os.environ.setdefault("CHROMA_PATH", tempfile.mkdtemp(prefix="chroma_test_"))

from docx import Document as DocxDocument
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.database.session import get_db
from app.main import app
from app.models.job import Job
from app.models.notification import Notification
from app.services import resume_service


@pytest.fixture()
def env():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    original_upload_root = resume_service.RESUME_UPLOAD_ROOT
    with tempfile.TemporaryDirectory() as tmpdir:
        resume_service.RESUME_UPLOAD_ROOT = Path(tmpdir)
        try:
            with TestClient(app) as client:
                yield client, TestingSession
        finally:
            resume_service.RESUME_UPLOAD_ROOT = original_upload_root
            app.dependency_overrides.clear()
            Base.metadata.drop_all(bind=engine)
            engine.dispose()


def _register_and_login(client: TestClient, name: str, email: str) -> dict[str, str]:
    reg = client.post(
        "/api/auth/register",
        json={"name": name, "email": email, "password": "password123"},
    )
    assert reg.status_code == 201
    login = client.post(
        "/api/auth/login",
        json={"email": email, "password": "password123"},
    )
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def _upload_sample_resume(client: TestClient, headers: dict[str, str]) -> int:
    buf = io.BytesIO()
    doc = DocxDocument()
    doc.add_paragraph("Python Developer with 2 years experience in SQL and FastAPI.")
    doc.save(buf)
    buf.seek(0)
    resp = client.post(
        "/api/resume/upload",
        files={
            "file": (
                "cv.docx",
                buf,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
        headers=headers,
    )
    assert resp.status_code == 201
    return resp.json()["id"]


def test_user_a_cannot_access_user_b_resources(env) -> None:
    client, TestingSession = env
    headers_a = _register_and_login(client, "User A", "a@example.com")
    headers_b = _register_and_login(client, "User B", "b@example.com")

    # Seed shared job and User B's resume, application, alert, and notification.
    resume_b_id = _upload_sample_resume(client, headers_b)

    db = TestingSession()
    job = Job(
        external_id="own-1",
        source="adzuna",
        title="Python Developer",
        company="Acme",
        description="Python and SQL",
        apply_url="https://example.com/own-1",
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    job_id = job.id

    user_b_id = client.get("/api/auth/me", headers=headers_b).json()["id"]
    notif_b = Notification(user_id=user_b_id, job_id=job_id, message="Secret match")
    db.add(notif_b)
    db.commit()
    db.refresh(notif_b)
    notif_b_id = notif_b.id
    db.close()

    app_b = client.post(
        "/api/applications",
        json={"job_id": job_id, "status": "applied"},
        headers=headers_b,
    )
    assert app_b.status_code == 201
    app_b_id = app_b.json()["id"]

    alert_b = client.post(
        "/api/alerts",
        json={"role": "Python Developer", "min_score": 70},
        headers=headers_b,
    )
    assert alert_b.status_code == 201
    alert_b_id = alert_b.json()["id"]

    # 1. Resume ownership checks
    assert client.get("/api/resume", headers=headers_a).json() == []
    assert client.patch(f"/api/resume/{resume_b_id}/activate", headers=headers_a).status_code in (403, 404)
    assert client.patch(
        f"/api/resume/{resume_b_id}/skills",
        json={"skills": ["python"]},
        headers=headers_a,
    ).status_code in (403, 404)
    assert client.delete(f"/api/resume/{resume_b_id}", headers=headers_a).status_code in (403, 404)

    # 2. Match ownership check using User B's resume_id
    assert client.post(
        "/api/jobs/match",
        json={"job_ids": [job_id], "resume_id": resume_b_id},
        headers=headers_a,
    ).status_code in (403, 404)

    # 3. Application ownership checks
    assert client.get("/api/applications", headers=headers_a).json() == []
    assert client.patch(
        f"/api/applications/{app_b_id}",
        json={"status": "offer"},
        headers=headers_a,
    ).status_code in (403, 404)

    # 4. Alert ownership checks
    assert client.get("/api/alerts", headers=headers_a).json() == []
    assert client.patch(f"/api/alerts/{alert_b_id}", headers=headers_a).status_code in (403, 404)
    assert client.delete(f"/api/alerts/{alert_b_id}", headers=headers_a).status_code in (403, 404)

    # 5. Notification ownership checks
    assert client.get("/api/notifications", headers=headers_a).json() == []
    assert client.patch(f"/api/notifications/{notif_b_id}/read", headers=headers_a).status_code in (403, 404)
