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
from app.services import profile_service, resume_service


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
    original_photo_root = profile_service.PROFILE_PHOTO_UPLOAD_ROOT
    with tempfile.TemporaryDirectory() as tmpdir:
        resume_service.RESUME_UPLOAD_ROOT = Path(tmpdir) / "resumes"
        profile_service.PROFILE_PHOTO_UPLOAD_ROOT = Path(tmpdir) / "profile_photos"
        try:
            with TestClient(app) as client:
                yield client
        finally:
            resume_service.RESUME_UPLOAD_ROOT = original_upload_root
            profile_service.PROFILE_PHOTO_UPLOAD_ROOT = original_photo_root
            app.dependency_overrides.clear()
            Base.metadata.drop_all(bind=engine)
            engine.dispose()


def _register_and_login(
    client: TestClient, name: str, email: str, password: str = "password123"
) -> dict[str, str]:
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
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def _login(client: TestClient, email: str, password: str = "password123") -> dict[str, str]:
    login = client.post("/api/auth/login", json={"email": email, "password": password})
    assert login.status_code == 200
    return {"Authorization": f"Bearer {login.json()['access_token']}"}


def _make_docx_bytes(lines: list[str]) -> io.BytesIO:
    buf = io.BytesIO()
    doc = DocxDocument()
    for line in lines:
        doc.add_paragraph(line)
    doc.save(buf)
    buf.seek(0)
    return buf


def test_unauthenticated_profile_access_rejected(env: TestClient) -> None:
    assert env.get("/api/profile/me").status_code == 401
    assert env.get("/api/profile/completion").status_code == 401
    assert env.put("/api/profile/me", json={"headline": "Test"}).status_code == 401


def test_legacy_profile_endpoint_compatibility(env: TestClient) -> None:
    headers = _register_and_login(env, "Legacy User", "legacy@example.com")
    res = env.get("/api/profile", headers=headers)
    assert res.status_code == 200
    assert res.json()["skills"] == []

    updated = env.put(
        "/api/profile",
        json={
            "skills": ["Python", "SQL"],
            "experience_years": 2.0,
            "preferred_location": "Nagpur",
            "preferred_roles": ["Python Developer"],
        },
        headers=headers,
    )
    assert updated.status_code == 200
    body = updated.json()
    assert body["skills"] == ["python", "sql"]
    assert body["preferred_location"] == "Nagpur"


def test_complete_profile_crud_completion_and_persistence(
    env: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.agents import llm_factory

    def _offline_llm():
        raise RuntimeError("offline test mode")

    monkeypatch.setattr(llm_factory, "get_llm", _offline_llm)
    headers = _register_and_login(env, "Aarav Sharma", "aarav@example.com")

    # Initial completion must be 0% (default user name/email alone do not count)
    comp = env.get("/api/profile/completion", headers=headers).json()
    assert comp["percentage"] == 0
    assert len(comp["pending_sections"]) == 10

    # Empty/whitespace headline & summary must not count toward completion
    env.put(
        "/api/profile/me",
        json={"headline": "   ", "profile_summary": "short", "visibility": "private"},
        headers=headers,
    )
    comp = env.get("/api/profile/completion", headers=headers).json()
    assert comp["percentage"] == 0

    # 1. Personal Details (+10%)
    pd_res = env.put(
        "/api/profile/personal-details",
        json={
            "full_name": "Aarav Sharma",
            "email": "aarav@example.com",
            "mobile": "+91 9876543210",
            "current_city": "Nagpur",
            "state": "Maharashtra",
            "country": "India",
            "pincode": "440001",
            "linkedin_url": "https://linkedin.com/in/aarav",
            "show_contact_to_recruiters": True,
        },
        headers=headers,
    )
    assert pd_res.status_code == 200
    assert env.get("/api/profile/completion", headers=headers).json()["percentage"] == 10

    # 2. Resume Upload (+15%) + parsing + review/apply + download
    docx_buf = _make_docx_bytes(
        [
            "Aarav Sharma",
            "Email: aarav@example.com | +91 9876543210",
            "M.Sc. Electronics - RTM Nagpur University 2022 - 2024",
            "Python Developer at DataCraft Labs 2024 - Present",
            "Skills: Python, SQL, FastAPI, Power BI, Machine Learning",
        ]
    )
    up = env.post(
        "/api/profile/resume",
        files={
            "file": (
                "aarav_resume.docx",
                docx_buf,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
        headers=headers,
    )
    assert up.status_code == 201
    resume_id = up.json()["id"]
    assert up.json()["parsed_data"]["email"] == "aarav@example.com"
    assert "python" in up.json()["skills"]

    dl = env.get("/api/profile/resume/download", headers=headers)
    assert dl.status_code == 200
    assert len(dl.content) > 100

    # Apply reviewed parsed info (creates skills, education, employment)
    applied = env.post(
        f"/api/profile/resume/{resume_id}/apply-parsed",
        json={
            "name": "Aarav Sharma",
            "email": "aarav@example.com",
            "phone": "+91 9876543210",
            "skills": ["Python", "SQL"],
            "experience_years": 1,
            "education": [],
            "experience": [],
        },
        headers=headers,
    )
    assert applied.status_code == 200
    # Personal Details (10) + Resume (15) + Key Skills (10) = 35%
    assert env.get("/api/profile/completion", headers=headers).json()["percentage"] == 35

    # 3. Resume Headline (+10% -> 45%) & validation > 250 chars
    bad_hl = env.put("/api/profile/me", json={"headline": "x" * 251}, headers=headers)
    assert bad_hl.status_code == 422
    hl_res = env.put(
        "/api/profile/me",
        json={
            "headline": "Electronics Postgraduate | Python Developer | SQL | Machine Learning",
            "visibility": "public",
        },
        headers=headers,
    )
    assert hl_res.status_code == 200
    assert env.get("/api/profile/completion", headers=headers).json()["percentage"] == 45

    # 4. Key Skills CRUD
    s_add = env.post("/api/profile/skills", json={"skills": ["FastAPI", "Power BI"]}, headers=headers)
    assert s_add.status_code == 201
    skill_id = s_add.json()[0]["id"]
    assert env.put(f"/api/profile/skills/{skill_id}", json={"name": "Python 3"}, headers=headers).status_code == 200
    assert env.get("/api/profile/skills/suggestions?q=py", headers=headers).status_code == 200

    # 5. Employment CRUD (+10% -> 55%) & chronological ordering
    e1 = env.post(
        "/api/profile/employment",
        json={
            "company_name": "Old Corp",
            "job_title": "Junior Analyst",
            "employment_type": "Full-time",
            "joining_date": "2022-01-01",
            "leaving_date": "2023-06-01",
            "is_current": False,
            "skills_used": ["SQL", "Excel"],
        },
        headers=headers,
    )
    assert e1.status_code == 201
    e2 = env.post(
        "/api/profile/employment",
        json={
            "company_name": "Current AI Labs",
            "job_title": "Python Developer",
            "employment_type": "Full-time",
            "joining_date": "2024-02-01",
            "is_current": True,
            "skills_used": ["Python", "FastAPI"],
        },
        headers=headers,
    )
    assert e2.status_code == 201
    emp_list = env.get("/api/profile/employment", headers=headers).json()
    assert emp_list[0]["company_name"] == "Current AI Labs"
    assert env.get("/api/profile/completion", headers=headers).json()["percentage"] == 55

    # 6. Education CRUD (+10% -> 65%)
    edu = env.post(
        "/api/profile/education",
        json={
            "education_level": "Post Graduation",
            "degree": "M.Sc.",
            "specialization": "Electronics",
            "institution": "RTM Nagpur University",
            "start_year": 2022,
            "end_year": 2024,
            "grading_system": "CGPA (Scale 10)",
            "score": "8.8",
        },
        headers=headers,
    )
    assert edu.status_code == 201
    assert env.get("/api/profile/completion", headers=headers).json()["percentage"] == 65

    # 7. IT Skills CRUD (+10% -> 75%)
    it = env.post(
        "/api/profile/it-skills",
        json={
            "name": "Python",
            "version": "3.11",
            "last_used_year": 2026,
            "experience_years": 1,
            "experience_months": 6,
            "proficiency": "Intermediate",
        },
        headers=headers,
    )
    assert it.status_code == 201
    assert env.get("/api/profile/completion", headers=headers).json()["percentage"] == 75

    # 8. Projects CRUD (+10% -> 85%)
    proj = env.post(
        "/api/profile/projects",
        json={
            "title": "CareerPilot Job Assistant",
            "description": "AI job matching and resume parser.",
            "role": "Developer",
            "technologies": ["FastAPI", "React"],
            "project_type": "Personal",
        },
        headers=headers,
    )
    assert proj.status_code == 201
    assert env.get("/api/profile/completion", headers=headers).json()["percentage"] == 85

    # 9. Profile Summary (+10% -> 95%) & grounded summary generation
    gen = env.post("/api/profile/summary/generate", headers=headers)
    assert gen.status_code == 200
    assert gen.json()["source"] == "template"
    assert "Current AI Labs" in gen.json()["summary"]

    class _FakeResp:
        content = "Python Developer at Current AI Labs skilled in FastAPI and Power BI."

    class _FakeLLM:
        def invoke(self, _prompt: str):
            return _FakeResp()

    monkeypatch.setattr(llm_factory, "get_llm", lambda: _FakeLLM())
    gen_ai = env.post("/api/profile/summary/generate", headers=headers)
    assert gen_ai.status_code == 200
    assert gen_ai.json()["source"] == "ai"
    assert "Current AI Labs" in gen_ai.json()["summary"]
    sum_res = env.put(
        "/api/profile/me",
        json={
            "profile_summary": "Electronics postgraduate and Python developer experienced in SQL, FastAPI, and Power BI."
        },
        headers=headers,
    )
    assert sum_res.status_code == 200
    assert env.get("/api/profile/completion", headers=headers).json()["percentage"] == 95

    # 10. Accomplishments (+5% -> 100%)
    cert = env.post(
        "/api/profile/accomplishments/certifications",
        json={"name": "AWS Cloud Practitioner", "issuing_organization": "AWS"},
        headers=headers,
    )
    assert cert.status_code == 201
    assert env.get("/api/profile/completion", headers=headers).json()["percentage"] == 100

    # Also test remaining accomplishments, career preferences, and additional sections
    assert (
        env.post(
            "/api/profile/accomplishments/achievements",
            json={"title": "Best Hackathon Project"},
            headers=headers,
        ).status_code
        == 201
    )
    assert (
        env.post(
            "/api/profile/accomplishments/publications",
            json={"title": "ML in Embedded Systems", "publisher": "IEEE"},
            headers=headers,
        ).status_code
        == 201
    )
    assert (
        env.post(
            "/api/profile/accomplishments/patents",
            json={"title": "Smart Sensor Array", "status": "Filed"},
            headers=headers,
        ).status_code
        == 201
    )
    assert (
        env.post(
            "/api/profile/accomplishments/trainings",
            json={"name": "Data Analytics Bootcamp", "organization": "NPTEL", "duration": "8 Weeks"},
            headers=headers,
        ).status_code
        == 201
    )
    assert (
        env.put(
            "/api/profile/career-preferences",
            json={
                "current_industry": "IT Services & Consulting",
                "department": "Engineering - Software & QA",
                "role_category": "Backend Development",
                "job_role": "Python Developer",
                "desired_job_type": "Full-time",
                "desired_employment_type": "Permanent",
                "preferred_job_roles": ["Python Developer", "Backend Developer"],
                "preferred_work_locations": ["Nagpur", "Pune", "Remote"],
                "preferred_salary_min": 4,
                "preferred_salary_max": 6,
                "preferred_shift": "Day Shift",
                "work_mode": "Hybrid",
                "career_level": "Entry Level",
                "willing_to_relocate": True,
            },
            headers=headers,
        ).status_code
        == 200
    )
    assert env.post("/api/profile/languages", json={"language": "English", "proficiency": "Proficient"}, headers=headers).status_code == 201
    assert env.post("/api/profile/internships", json={"company_name": "TechStart", "role": "ML Intern"}, headers=headers).status_code == 201
    assert env.post("/api/profile/freelance", json={"client_name": "Local Biz", "role": "BI Consultant"}, headers=headers).status_code == 201
    assert env.post("/api/profile/volunteer", json={"organization": "CodeClub", "role": "Mentor"}, headers=headers).status_code == 201
    assert env.post("/api/profile/memberships", json={"organization": "IEEE"}, headers=headers).status_code == 201
    assert env.post("/api/profile/references", json={"name": "Dr. Rao", "organization": "RTMNU"}, headers=headers).status_code == 201
    assert env.post("/api/profile/career-breaks", json={"reason": "Higher Studies"}, headers=headers).status_code == 201

    # Re-login and verify persistence in /api/profile/me
    fresh_headers = _login(env, "aarav@example.com")
    me = env.get("/api/profile/me", headers=fresh_headers)
    assert me.status_code == 200
    payload = me.json()
    assert payload["completion"]["percentage"] == 100
    assert payload["profile"]["headline"].startswith("Electronics Postgraduate")
    assert len(payload["employments"]) == 2
    assert len(payload["educations"]) == 1
    assert len(payload["it_skills"]) == 1
    assert len(payload["projects"]) == 1
    assert len(payload["accomplishments"]["certifications"]) == 1
    assert payload["career_preferences"]["work_mode"] == "Hybrid"
    assert payload["personal_details"]["current_city"] == "Nagpur"
    assert len(payload["languages"]) == 1


def test_resume_validation_and_cross_user_isolation(env: TestClient) -> None:
    headers_a = _register_and_login(env, "User A", "usera@example.com")
    headers_b = _register_and_login(env, "User B", "userb@example.com")

    # Unsupported extension rejected
    bad_ext = env.post(
        "/api/profile/resume",
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
        headers=headers_b,
    )
    assert bad_ext.status_code == 400

    # File > 5 MB rejected
    oversized = env.post(
        "/api/profile/resume",
        files={"file": ("big.pdf", b"a" * (5 * 1024 * 1024 + 10), "application/pdf")},
        headers=headers_b,
    )
    assert oversized.status_code == 413

    # Seed User B data
    docx_buf = _make_docx_bytes(["User B Python SQL Developer"])
    up_b = env.post(
        "/api/profile/resume",
        files={
            "file": (
                "b_cv.docx",
                docx_buf,
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
        headers=headers_b,
    )
    assert up_b.status_code == 201
    resume_b_id = up_b.json()["id"]

    emp_b_id = env.post(
        "/api/profile/employment",
        json={"company_name": "Secret Corp", "job_title": "Engineer"},
        headers=headers_b,
    ).json()["id"]

    proj_b_id = env.post(
        "/api/profile/projects",
        json={"title": "Secret Project"},
        headers=headers_b,
    ).json()["id"]

    # User A cannot download, update, or delete User B's resources
    assert env.get(f"/api/profile/resume/{resume_b_id}/download", headers=headers_a).status_code == 404
    assert env.delete(f"/api/profile/resume/{resume_b_id}", headers=headers_a).status_code == 404
    assert (
        env.put(
            f"/api/profile/employment/{emp_b_id}",
            json={"company_name": "Hacked", "job_title": "Hacked"},
            headers=headers_a,
        ).status_code
        == 404
    )
    assert env.delete(f"/api/profile/employment/{emp_b_id}", headers=headers_a).status_code == 404
    assert env.delete(f"/api/profile/projects/{proj_b_id}", headers=headers_a).status_code == 404
    assert env.get("/api/profile/me", headers=headers_a).json()["employments"] == []


def test_career_preferences_validation_persistence_and_isolation(env: TestClient) -> None:
    headers_a = _register_and_login(env, "Pref User A", "prefa@example.com")
    headers_b = _register_and_login(env, "Pref User B", "prefb@example.com")

    valid_payload = {
        "current_industry": "FinTech",
        "department": "Data Science & Analytics",
        "role_category": "Data Analytics / Business Intelligence",
        "job_role": "Data Analyst",
        "desired_job_type": "Full-time",
        "desired_employment_type": "Permanent",
        "preferred_job_roles": [
            "Python Developer",
            "Backend Developer",
            "Data Analyst",
        ],
        "preferred_work_locations": [
            "Nagpur",
            "Pune",
            "Mumbai",
            "Bengaluru",
            "Hyderabad",
            "Chennai",
            "Delhi",
            "Noida",
            "Gurgaon",
            "Remote",
        ],
        "preferred_salary_min": 4.0,
        "preferred_salary_max": 6.5,
        "preferred_shift": "Flexible Shift",
    }

    # Initial GET returns default empty structure
    initial_get = env.get("/api/profile/career-preferences", headers=headers_a)
    assert initial_get.status_code == 200
    assert initial_get.json()["preferred_job_roles"] == []
    assert initial_get.json()["preferred_work_locations"] == []

    # Missing required fields rejected
    assert env.post("/api/profile/career-preferences", json={}, headers=headers_a).status_code == 422

    # More than 3 preferred job roles rejected
    too_many_roles = {
        **valid_payload,
        "preferred_job_roles": [
            "Python Developer",
            "Backend Developer",
            "Data Analyst",
            "AI Engineer",
        ],
    }
    assert env.put("/api/profile/career-preferences", json=too_many_roles, headers=headers_a).status_code == 422

    # More than 10 preferred work locations rejected
    too_many_locations = {
        **valid_payload,
        "preferred_work_locations": [*valid_payload["preferred_work_locations"], "Kolkata"],
    }
    assert env.put("/api/profile/career-preferences", json=too_many_locations, headers=headers_a).status_code == 422

    # Min salary exceeding max salary rejected
    bad_salary = {
        **valid_payload,
        "preferred_salary_min": 10,
        "preferred_salary_max": 6,
    }
    assert env.put("/api/profile/career-preferences", json=bad_salary, headers=headers_a).status_code == 422

    # Negative salary rejected
    neg_salary = {**valid_payload, "preferred_salary_min": -1}
    assert env.put("/api/profile/career-preferences", json=neg_salary, headers=headers_a).status_code == 422

    # Invalid enum values rejected
    bad_shift = {**valid_payload, "preferred_shift": "Midnight"}
    assert env.put("/api/profile/career-preferences", json=bad_shift, headers=headers_a).status_code == 422

    # POST creates preferences
    created = env.post("/api/profile/career-preferences", json=valid_payload, headers=headers_a)
    assert created.status_code == 200
    created_data = created.json()
    assert created_data["current_industry"] == "FinTech"
    assert created_data["preferred_job_roles"] == valid_payload["preferred_job_roles"]
    assert len(created_data["preferred_work_locations"]) == 10
    assert created_data["preferred_salary_min"] == 4.0
    assert created_data["preferred_salary_max"] == 6.5

    # PUT updates preferences (including custom industry + custom city)
    updated_payload = {
        **valid_payload,
        "current_industry": "CleanTech Robotics",
        "department": "Engineering - Software & QA",
        "role_category": "AI / Machine Learning",
        "job_role": "AI Engineer",
        "desired_job_type": "Contract",
        "desired_employment_type": "Contractual",
        "preferred_job_roles": ["AI Engineer", "Machine Learning Engineer"],
        "preferred_work_locations": ["Nagpur", "Amravati", "Remote"],
        "preferred_salary_min": 8,
        "preferred_salary_max": 12,
        "preferred_shift": "Day Shift",
    }
    updated = env.put("/api/profile/career-preferences", json=updated_payload, headers=headers_a)
    assert updated.status_code == 200
    assert updated.json()["current_industry"] == "CleanTech Robotics"
    assert updated.json()["expected_ctc"] == "8 LPA - 12 LPA"

    # Re-login and verify persistence on both endpoints
    fresh_headers_a = _login(env, "prefa@example.com")
    fetched = env.get("/api/profile/career-preferences", headers=fresh_headers_a)
    assert fetched.status_code == 200
    fetched_data = fetched.json()
    assert fetched_data["current_industry"] == "CleanTech Robotics"
    assert fetched_data["department"] == "Engineering - Software & QA"
    assert fetched_data["role_category"] == "AI / Machine Learning"
    assert fetched_data["job_role"] == "AI Engineer"
    assert fetched_data["desired_job_type"] == "Contract"
    assert fetched_data["desired_employment_type"] == "Contractual"
    assert fetched_data["preferred_job_roles"] == ["AI Engineer", "Machine Learning Engineer"]
    assert fetched_data["preferred_work_locations"] == ["Nagpur", "Amravati", "Remote"]
    assert fetched_data["preferred_salary_min"] == 8.0
    assert fetched_data["preferred_salary_max"] == 12.0
    assert fetched_data["preferred_shift"] == "Day Shift"

    me_data = env.get("/api/profile/me", headers=fresh_headers_a).json()
    assert me_data["career_preferences"]["job_role"] == "AI Engineer"

    # Cross-user isolation: User B still has empty preferences
    user_b_prefs = env.get("/api/profile/career-preferences", headers=headers_b).json()
    assert user_b_prefs["current_industry"] is None
    assert user_b_prefs["preferred_job_roles"] == []


def test_profile_photo_upload_replace_remove_visibility_and_isolation(env: TestClient) -> None:
    assert env.get("/api/profile/photo").status_code == 401

    headers_a = _register_and_login(env, "Photo User A", "photoa@example.com")
    headers_b = _register_and_login(env, "Photo User B", "photob@example.com")

    # Initially no photo exists
    me_initial = env.get("/api/profile/me", headers=headers_a).json()
    user_a_id = me_initial["user_id"]
    assert me_initial["profile"]["profile_photo_url"] is None
    assert env.get("/api/profile/photo", headers=headers_a).status_code == 404

    # Invalid extension rejected
    assert (
        env.post(
            "/api/profile/photo",
            files={"file": ("avatar.gif", b"GIF89a...", "image/gif")},
            headers=headers_a,
        ).status_code
        == 400
    )

    # Corrupt/spoofed magic bytes rejected
    assert (
        env.post(
            "/api/profile/photo",
            files={"file": ("fake.png", b"not-a-real-png", "image/png")},
            headers=headers_a,
        ).status_code
        == 400
    )

    # Oversized (> 2 MB) rejected
    oversized_png = b"\x89PNG\r\n\x1a\n" + (b"0" * (2 * 1024 * 1024 + 10))
    assert (
        env.post(
            "/api/profile/photo",
            files={"file": ("huge.png", oversized_png, "image/png")},
            headers=headers_a,
        ).status_code
        == 413
    )

    # Upload valid PNG photo
    valid_png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDRfake-png-body"
    up_res = env.post(
        "/api/profile/photo",
        files={"file": ("avatar.png", valid_png, "image/png")},
        headers=headers_a,
    )
    assert up_res.status_code == 201
    assert up_res.json()["profile_photo_url"].startswith("/api/profile/photo")

    photo_get = env.get("/api/profile/photo", headers=headers_a)
    assert photo_get.status_code == 200
    assert photo_get.content == valid_png

    # Replace existing photo with valid JPG and verify previous file cleaned up
    valid_jpg = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01fake-jpg-body"
    rep_res = env.put(
        "/api/profile/photo",
        files={"file": ("avatar.jpg", valid_jpg, "image/jpeg")},
        headers=headers_a,
    )
    assert rep_res.status_code == 200
    user_a_dir = profile_service.PROFILE_PHOTO_UPLOAD_ROOT / f"user_{user_a_id}"
    stored_files = [p for p in user_a_dir.iterdir() if p.is_file()]
    assert len(stored_files) == 1
    assert stored_files[0].suffix == ".jpg"

    # Re-login and verify persistence
    fresh_headers_a = _login(env, "photoa@example.com")
    me_after = env.get("/api/profile/me", headers=fresh_headers_a).json()
    assert me_after["profile"]["profile_photo_url"] is not None
    assert env.get("/api/profile/photo", headers=fresh_headers_a).content == valid_jpg

    # Recruiter view when profile is public exposes photo
    recruiter_public = env.get(f"/api/profile/recruiter/{user_a_id}", headers=headers_b)
    assert recruiter_public.status_code == 200
    assert recruiter_public.json()["profile_photo_url"] == f"/api/profile/recruiter/{user_a_id}/photo"
    assert env.get(f"/api/profile/recruiter/{user_a_id}/photo", headers=headers_b).status_code == 200

    # Recruiter view when profile is private hides profile & photo, while owner still sees own photo
    assert (
        env.put("/api/profile/me", json={"visibility": "private"}, headers=fresh_headers_a).status_code
        == 200
    )
    assert env.get(f"/api/profile/recruiter/{user_a_id}", headers=headers_b).status_code == 403
    assert env.get(f"/api/profile/recruiter/{user_a_id}/photo", headers=headers_b).status_code == 403
    assert env.get("/api/profile/photo", headers=fresh_headers_a).status_code == 200

    # Cross-user isolation: User B cannot view or delete User A's photo via /api/profile/photo
    assert env.get("/api/profile/photo", headers=headers_b).status_code == 404
    assert env.delete("/api/profile/photo", headers=headers_b).status_code == 404
    assert env.get("/api/profile/photo", headers=fresh_headers_a).status_code == 200

    # Remove photo
    del_res = env.delete("/api/profile/photo", headers=fresh_headers_a)
    assert del_res.status_code == 200
    assert [p for p in user_a_dir.iterdir() if p.is_file()] == []
    assert env.get("/api/profile/photo", headers=fresh_headers_a).status_code == 404
    assert env.get("/api/profile/me", headers=fresh_headers_a).json()["profile"]["profile_photo_url"] is None
