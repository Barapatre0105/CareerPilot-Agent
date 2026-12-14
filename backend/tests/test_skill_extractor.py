import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.skill_extractor import (
    extract_experience_years,
    extract_skills,
    extract_skills_weighted,
)

SAMPLE_RESUMES = [
    (
        "Fresher Data Analyst skilled in Python, SQL, MS Excel, and PowerBI. 0 years experience.",
        {"python", "sql", "excel", "power bi"},
    ),
    (
        "Software Developer with 3+ years building REST APIs using FastAPI, PostgreSQL, Docker, and Git.",
        {"rest api", "fastapi", "postgresql", "docker", "git"},
    ),
    (
        "Frontend Engineer proficient in ReactJS, TypeScript, Tailwind, HTML, and CSS.",
        {"react", "typescript", "tailwind css", "html", "css"},
    ),
    (
        "BI Analyst experienced with Tableau, SQL, R, Statistics, and Data Visualization.",
        {"tableau", "sql", "r", "statistics", "data visualization"},
    ),
    (
        "Full-Stack Engineer working with Node.js, Express, MongoDB, Next.js, and AWS.",
        {"node.js", "express", "mongodb", "next.js", "aws"},
    ),
    (
        "ML Engineer with 4 years in Python, Pandas, NumPy, Scikit-Learn, PyTorch, and LangChain.",
        {"python", "pandas", "numpy", "scikit-learn", "pytorch", "langchain"},
    ),
    (
        "Data Engineer skilled in PySpark, Airflow, Snowflake, dbt, and BigQuery.",
        {"pyspark", "airflow", "snowflake", "dbt", "bigquery"},
    ),
    (
        "DevOps Engineer managing Kubernetes, Terraform, Linux, CI/CD, and GitHub Actions.",
        {"kubernetes", "terraform", "linux", "ci/cd", "github actions"},
    ),
    (
        "Backend Python Developer using Django, Redis, MySQL, Pytest, and GraphQL.",
        {"python", "django", "redis", "mysql", "pytest", "graphql"},
    ),
    (
        "Cloud Architect with Google Cloud Platform, Microsoft Azure, Java, and Elasticsearch.",
        {"gcp", "azure", "java", "elasticsearch"},
    ),
]


def test_10_sample_resumes_at_least_85_percent_skills_found() -> None:
    total_expected = 0
    total_found = 0

    for text, expected_skills in SAMPLE_RESUMES:
        extracted = set(extract_skills(text))
        total_expected += len(expected_skills)
        total_found += len(expected_skills & extracted)

    recall = total_found / total_expected
    assert recall >= 0.85, f"Expected >= 85% recall, got {recall:.2%}"


def test_word_boundary_r_vs_react_and_java_vs_javascript() -> None:
    react_skills = extract_skills("Built SPAs with React, TypeScript, and JavaScript.")
    assert "react" in react_skills
    assert "r" not in react_skills
    assert "javascript" in react_skills
    assert "java" not in react_skills

    r_skills = extract_skills("Statistical modeling in R, Python, and SQL.")
    assert "r" in r_skills
    assert "react" not in r_skills


def test_weighted_skills_and_experience_years() -> None:
    weights = extract_skills_weighted(
        "Python Developer",
        "Work with SQL, SQL, SQL and Docker containers.",
    )
    assert weights == {"python": 2, "sql": 2, "docker": 1}

    assert extract_experience_years("2 years in QA and 5+ years in Python") == 5
    assert extract_experience_years("50 years of company history, 1 year internship") == 1
    assert extract_experience_years("No duration mentioned") is None
