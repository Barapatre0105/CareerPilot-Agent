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

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database.base import Base
from app.models.job import Job
from app.models.resume import Resume
from app.models.user import User
from app.services import match_service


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


def _seed_user_and_resume(db, skills: list[str]) -> tuple[User, Resume]:
    user = User(name="Tester", email="tester@example.com", hashed_password="x")
    db.add(user)
    db.commit()
    db.refresh(user)

    resume = Resume(
        user_id=user.id,
        filename="cv.pdf",
        file_path="uploads/resumes/cv.pdf",
        extracted_text=" ".join(skills),
        skills=skills,
        is_active=True,
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)
    return user, resume


def test_full_match(db_session) -> None:
    user, resume = _seed_user_and_resume(db_session, ["python", "sql", "power bi"])
    job = Job(
        external_id="full-1",
        source="adzuna",
        title="Data Analyst",
        company="Acme",
        description="Requires Python, SQL, and PowerBI.",
        apply_url="https://example.com/1",
    )
    db_session.add(job)
    db_session.commit()
    db_session.refresh(job)

    result = match_service.match_job(db_session, user, resume, job)
    assert result["match_score"] == 100.0
    assert set(result["matched_skills"]) == {"python", "sql", "power bi"}
    assert result["missing_skills"] == []
    assert result["note"] is None


def test_partial_match_and_weights(db_session) -> None:
    # Title skill ("python") has weight 2; "docker" repeated >2 times has weight 2; "sql" weight 1.
    # Total weight = 5; resume has python (2) + sql (1) = 3 -> 60.0%.
    user, resume = _seed_user_and_resume(db_session, ["python", "sql"])
    job = Job(
        external_id="part-1",
        source="adzuna",
        title="Python Engineer",
        company="Beta",
        description="Use SQL with Docker. Docker knowledge and docker deployments required.",
        apply_url="https://example.com/2",
    )
    db_session.add(job)
    db_session.commit()
    db_session.refresh(job)

    result = match_service.match_job(db_session, user, resume, job)
    assert result["match_score"] == 60.0
    assert set(result["matched_skills"]) == {"python", "sql"}
    assert result["missing_skills"] == ["docker"]


def test_no_skills_case_and_sorting(db_session) -> None:
    user, resume = _seed_user_and_resume(db_session, ["python", "sql"])
    job_no_skills = Job(
        external_id="none-1",
        source="adzuna",
        title="Office Coordinator",
        company="Gamma",
        description="Coordinate meetings, schedules, and office supplies.",
        apply_url="https://example.com/3",
    )
    job_half = Job(
        external_id="half-1",
        source="adzuna",
        title="Analyst",
        company="Delta",
        description="Needs Python and Tableau.",
        apply_url="https://example.com/4",
    )
    job_full = Job(
        external_id="full-2",
        source="adzuna",
        title="SQL Analyst",
        company="Epsilon",
        description="Needs SQL.",
        apply_url="https://example.com/5",
    )
    db_session.add_all([job_no_skills, job_half, job_full])
    db_session.commit()

    none_res = match_service.match_job(db_session, user, resume, job_no_skills)
    assert none_res["match_score"] is None
    assert none_res["note"] == "Not enough information"

    sorted_pairs = match_service.match_many(
        db_session, user, resume, [job_no_skills, job_half, job_full]
    )
    assert [j.external_id for j, _ in sorted_pairs] == ["full-2", "half-1", "none-1"]
