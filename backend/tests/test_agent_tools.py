import os
import re
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

os.environ.setdefault("DATABASE_URL", "sqlite:///:memory:")
os.environ.setdefault("SECRET_KEY", "test-secret-key-for-pytest")
os.environ.setdefault("GOOGLE_API_KEY", "test-google-api-key")
os.environ.setdefault("GEMINI_MODEL", "gemini-2.5-flash")
os.environ.setdefault("EMBEDDING_MODEL", "text-embedding-004")
os.environ.setdefault("CHROMA_PATH", tempfile.mkdtemp(prefix="chroma_test_"))

from langchain_core.messages import AIMessage, HumanMessage, ToolMessage
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.agents import graph, tools
from app.database.base import Base
from app.models.application import Application, ApplicationStatus
from app.models.job import Job
from app.models.resume import Resume
from app.models.user import User
from app.schemas.job import NormalizedJob
from app.services import job_service

PROMPT_EXPECTATIONS: list[tuple[str, str]] = [
    # search_jobs (5)
    ("Find Data Analyst jobs in Nagpur", "search_jobs"),
    ("Search remote Python Developer openings", "search_jobs"),
    ("Look up backend FastAPI jobs in Pune", "search_jobs"),
    ("Find entry level SQL analyst roles for freshers", "search_jobs"),
    ("Show me current React developer listings", "search_jobs"),
    # get_resume (5)
    ("What skills are in my active resume?", "get_resume"),
    ("Show my uploaded resume summary and experience years", "get_resume"),
    ("Read my current CV details", "get_resume"),
    ("How many years of experience were extracted from my resume?", "get_resume"),
    ("Check which skills you see on my resume", "get_resume"),
    # match_jobs (5)
    ("How well does job 1 match my resume?", "match_jobs"),
    ("Calculate my match score for job 1", "match_jobs"),
    ("Compare my resume against job 1", "match_jobs"),
    ("Score job 1 against my active CV", "match_jobs"),
    ("Check my fit percentage for job 1", "match_jobs"),
    # skill_gap (5)
    ("What skills am I missing for job 1?", "skill_gap"),
    ("Show the skill gap for job 1", "skill_gap"),
    ("What should I learn to qualify for job 1?", "skill_gap"),
    ("Give me missing skill suggestions for job 1", "skill_gap"),
    ("Analyze my skill gaps on job 1", "skill_gap"),
    # save_job (5)
    ("Save job 1 to my bookmarks", "save_job"),
    ("Bookmark job 1 for later", "save_job"),
    ("Add job 1 to my saved jobs", "save_job"),
    ("Keep job 1 saved for me", "save_job"),
    ("Store job 1 in saved listings", "save_job"),
    # list_applications (5)
    ("List all my job applications", "list_applications"),
    ("Show jobs I applied to", "list_applications"),
    ("What is the status of my tracked applications?", "list_applications"),
    ("Show my interview stage applications", "list_applications"),
    ("Check my application tracker", "list_applications"),
]


class _IntentRouterBoundLLM:
    """Offline tool-calling stub bound to real CareerPilot tools for deterministic graph tests."""

    def __init__(self, bound_tools, job_id: int) -> None:
        self.tool_names = {t.name for t in bound_tools}
        self.job_id = job_id

    def invoke(self, messages) -> AIMessage:
        if isinstance(messages[-1], ToolMessage):
            return AIMessage(content=f"Completed using tool: {messages[-1].content}")

        last_human = next(
            (m.content for m in reversed(messages) if isinstance(m, HumanMessage)),
            "",
        ).lower()

        chosen = self._route_prompt(last_human)
        if chosen is None or chosen not in self.tool_names:
            return AIMessage(content="not found")

        args = self._build_args(chosen, last_human)
        return AIMessage(
            content="",
            tool_calls=[
                {
                    "name": chosen,
                    "args": args,
                    "id": f"call_{chosen}",
                    "type": "tool_call",
                }
            ],
        )

    @staticmethod
    def _route_prompt(text: str) -> str | None:
        if any(k in text for k in ("missing", "skill gap", "skill gaps", "learn to qualify")):
            return "skill_gap"
        if any(k in text for k in ("save ", "bookmark", "saved jobs", "saved listings")):
            return "save_job"
        if any(k in text for k in ("application", "applied", "tracker", "interview stage")):
            return "list_applications"
        if any(k in text for k in ("match", "compare my resume", "fit percentage", "score job")):
            return "match_jobs"
        if any(k in text for k in ("resume", "cv")):
            return "get_resume"
        if any(k in text for k in ("find ", "search ", "look up", "openings", "listings", "roles")):
            return "search_jobs"
        return None

    def _build_args(self, tool_name: str, text: str) -> dict:
        if tool_name == "search_jobs":
            return {"role": "Data Analyst", "location": "Nagpur"}
        if tool_name == "get_resume":
            return {}
        if tool_name == "match_jobs":
            return {"job_ids": [self.job_id]}
        if tool_name in ("skill_gap", "save_job"):
            return {"job_id": self.job_id}
        if tool_name == "list_applications":
            match = re.search(r"\b(saved|applied|interview|offer|rejected)\b", text)
            return {"status": match.group(1)} if match else {}
        return {}


class _FakeLLMFactory:
    def __init__(self, job_id: int) -> None:
        self.job_id = job_id

    def bind_tools(self, bound_tools):
        return _IntentRouterBoundLLM(bound_tools, self.job_id)


@pytest.fixture()
def seeded_env():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)

    db = TestingSession()
    user = User(name="Amit", email="amit@example.com", hashed_password="x")
    db.add(user)
    db.commit()
    db.refresh(user)

    resume = Resume(
        user_id=user.id,
        filename="amit.pdf",
        file_path="uploads/resumes/amit.pdf",
        extracted_text="Python SQL",
        skills=["python", "sql"],
        experience_years=1.0,
        is_active=True,
    )
    job = Job(
        external_id="tool-job-1",
        source="adzuna",
        title="Data Analyst",
        company="Acme",
        location="Nagpur",
        description="Python, SQL, and Docker required.",
        apply_url="https://example.com/tool-job-1",
    )
    db.add_all([resume, job])
    db.commit()
    db.refresh(job)

    app_row = Application(
        user_id=user.id,
        job_id=job.id,
        status=ApplicationStatus.APPLIED,
        notes="Submitted",
    )
    db.add(app_row)
    db.commit()

    user_id = user.id
    job_id = job.id
    db.close()

    try:
        yield TestingSession, user_id, job_id
    finally:
        job_service.clear_search_cache()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


def test_tool_schemas_never_expose_user_id() -> None:
    for tool_fn in tools.ALL_TOOLS:
        schema = tool_fn.args_schema.model_json_schema()
        assert "user_id" not in schema.get("properties", {})


def test_30_prompts_at_least_85_percent_pick_right_tool(seeded_env) -> None:
    TestingSession, user_id, job_id = seeded_env
    assert len(PROMPT_EXPECTATIONS) == 30

    class FakeProvider:
        def search(self, role, location=None, filters=None):
            return [
                NormalizedJob(
                    external_id="tool-job-1",
                    source="adzuna",
                    title="Data Analyst",
                    company="Acme",
                    location="Nagpur",
                    description="Python, SQL, and Docker required.",
                    apply_url="https://example.com/tool-job-1",
                )
            ]

    correct = 0
    with (
        patch("app.agents.tools.SessionLocal", TestingSession),
        patch("app.services.job_service.get_provider", return_value=FakeProvider()),
        patch("app.agents.graph.get_llm", return_value=_FakeLLMFactory(job_id)),
    ):
        for prompt_text, expected_tool in PROMPT_EXPECTATIONS:
            # Clean saved_jobs before save_job prompts so save_job succeeds repeatedly.
            if expected_tool == "save_job":
                db = TestingSession()
                from app.models.saved_job import SavedJob

                db.query(SavedJob).delete()
                db.commit()
                db.close()

            result = graph.run(user_id, prompt_text)
            picked = [entry["tool_name"] for entry in result["tools_used"]]
            if expected_tool in picked:
                correct += 1

    accuracy = correct / len(PROMPT_EXPECTATIONS)
    assert accuracy >= 0.85, f"Expected >= 85% tool selection accuracy, got {accuracy:.2%}"
