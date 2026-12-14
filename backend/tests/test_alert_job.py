import os
import sys
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault("SECRET_KEY", "test-secret-key-for-pytest")
os.environ.setdefault("GOOGLE_API_KEY", "test-google-api-key")
os.environ.setdefault("GEMINI_MODEL", "gemini-2.5-flash")
os.environ.setdefault("EMBEDDING_MODEL", "text-embedding-004")
os.environ.setdefault("CHROMA_PATH", tempfile.mkdtemp(prefix="chroma_test_"))

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.models.job_alert import JobAlert
from app.models.notification import Notification
from app.models.resume import Resume
from app.models.user import User
from app.scheduler.alert_job import run_all_alerts
from app.schemas.job import NormalizedJob
from app.services import job_service


@pytest.fixture()
def db_session():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


def test_alert_threshold_and_no_duplicate_notifications(db_session) -> None:
    user = User(name="Neha", email="neha@example.com", hashed_password="x")
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)

    resume = Resume(
        user_id=user.id,
        filename="neha.pdf",
        file_path="uploads/resumes/neha.pdf",
        extracted_text="Python SQL",
        skills=["python", "sql"],
        is_active=True,
    )
    alert = JobAlert(
        user_id=user.id,
        role="Data Analyst",
        location="Nagpur",
        min_score=70,
        is_active=True,
    )
    db_session.add_all([resume, alert])
    db_session.commit()

    def fake_search_raw(session, role, location=None):
        now = datetime.now(timezone.utc)
        return job_service.upsert_jobs(
            session,
            [
                NormalizedJob(
                    external_id="above-threshold",
                    source="adzuna",
                    title="Python SQL Analyst",
                    company="Acme",
                    location="Nagpur",
                    description="Python and SQL required.",
                    apply_url="https://example.com/high",
                    posted_at=now,
                ),
                NormalizedJob(
                    external_id="below-threshold",
                    source="adzuna",
                    title="Analyst",
                    company="Beta",
                    location="Nagpur",
                    description="Python, Docker, Kubernetes, AWS required.",
                    apply_url="https://example.com/low",
                    posted_at=now,
                ),
            ],
        )

    with patch("app.scheduler.alert_job.job_service.search_raw", side_effect=fake_search_raw):
        first_count = run_all_alerts(db=db_session)
        second_count = run_all_alerts(db=db_session)

    assert first_count == 1
    assert second_count == 0

    notifications = (
        db_session.query(Notification)
        .filter(Notification.user_id == user.id)
        .all()
    )
    assert len(notifications) == 1
    assert "Python SQL Analyst" in notifications[0].message


def test_one_failing_alert_does_not_stop_the_rest(db_session) -> None:
    user = User(name="Rohan", email="rohan@example.com", hashed_password="x")
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)

    resume = Resume(
        user_id=user.id,
        filename="rohan.pdf",
        file_path="uploads/resumes/rohan.pdf",
        extracted_text="FastAPI Python",
        skills=["fastapi", "python"],
        is_active=True,
    )
    failing_alert = JobAlert(
        user_id=user.id,
        role="Failing Search",
        location="Pune",
        min_score=50,
        is_active=True,
    )
    healthy_alert = JobAlert(
        user_id=user.id,
        role="Python Developer",
        location="Pune",
        min_score=50,
        is_active=True,
    )
    db_session.add_all([resume, failing_alert, healthy_alert])
    db_session.commit()

    def fake_search_raw(session, role, location=None):
        if role == "Failing Search":
            raise RuntimeError("Simulated provider error")
        return job_service.upsert_jobs(
            session,
            [
                NormalizedJob(
                    external_id="ok-job-1",
                    source="adzuna",
                    title="FastAPI Developer",
                    company="Gamma",
                    location="Pune",
                    description="FastAPI and Python.",
                    apply_url="https://example.com/ok-1",
                    posted_at=datetime.now(timezone.utc),
                )
            ],
        )

    with patch("app.scheduler.alert_job.job_service.search_raw", side_effect=fake_search_raw):
        created = run_all_alerts(db=db_session)

    assert created == 1
    db_session.refresh(failing_alert)
    db_session.refresh(healthy_alert)
    assert failing_alert.last_checked_at is None
    assert healthy_alert.last_checked_at is not None
