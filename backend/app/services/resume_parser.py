import re
from typing import Any

from app.services.skill_extractor import extract_experience_years, extract_skills

_EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}")
_PHONE_RE = re.compile(
    r"(?:\+?\d{1,3}[\s\-]?)?(?:\(?\d{2,5}\)?[\s\-]?)?\d{3,5}[\s\-]?\d{4,6}"
)
_YEAR_RANGE_RE = re.compile(r"\b(19\d{2}|20\d{2})\s*[-–to]+\s*(19\d{2}|20\d{2}|present|current)\b", re.I)
_SINGLE_YEAR_RE = re.compile(r"\b(19\d{2}|20\d{2})\b")

_EDUCATION_KEYWORDS = (
    "b.tech",
    "b.e",
    "bachelor",
    "m.tech",
    "m.e",
    "master",
    "m.sc",
    "b.sc",
    "bca",
    "mca",
    "mba",
    "bba",
    "ph.d",
    "phd",
    "diploma",
    "university",
    "college",
    "institute of technology",
    "higher secondary",
    "12th",
    "10th",
)

_EXPERIENCE_KEYWORDS = (
    "developer",
    "engineer",
    "analyst",
    "intern",
    "consultant",
    "manager",
    "architect",
    "scientist",
    "lead",
    "specialist",
    "associate",
)


def _extract_candidate_name(lines: list[str], email: str | None) -> str | None:
    """Heuristically pick the candidate name from top resume lines."""
    for line in lines[:6]:
        cleaned = line.strip(" |:-•\t")
        if not cleaned or len(cleaned) > 60:
            continue
        lower = cleaned.lower()
        if email and email.lower() in lower:
            continue
        if any(
            skip in lower
            for skip in (
                "resume",
                "curriculum vitae",
                "cv",
                "http",
                "linkedin",
                "github",
                "@",
                "phone",
                "mobile",
                "email",
                "address",
                "summary",
                "objective",
            )
        ):
            continue
        if sum(ch.isdigit() for ch in cleaned) > 0:
            continue
        words = [w for w in cleaned.split() if w.isalpha() or w.replace(".", "").isalpha()]
        if 1 <= len(words) <= 4:
            return cleaned
    return None


def _extract_education_entries(lines: list[str]) -> list[dict[str, Any]]:
    """Extract plausible education entries from resume lines."""
    entries: list[dict[str, Any]] = []
    seen: set[str] = set()
    for line in lines:
        lower = line.lower()
        if not any(kw in lower for kw in _EDUCATION_KEYWORDS):
            continue
        if len(line) > 180:
            continue
        key = lower[:80]
        if key in seen:
            continue
        seen.add(key)

        years = [int(y) for y in _SINGLE_YEAR_RE.findall(line) if 1970 <= int(y) <= 2035]
        start_year = years[0] if len(years) >= 2 else None
        end_year = years[-1] if years else None

        level = "Graduation"
        if any(k in lower for k in ("m.tech", "m.e", "master", "m.sc", "mca", "mba")):
            level = "Post Graduation"
        elif any(k in lower for k in ("ph.d", "phd", "doctorate")):
            level = "Doctorate"
        elif "diploma" in lower:
            level = "Diploma"
        elif any(k in lower for k in ("12th", "higher secondary")):
            level = "Class XII"
        elif "10th" in lower:
            level = "Class X"

        parts = [p.strip() for p in re.split(r"\s*[|,\-–]\s*", line) if p.strip()]
        degree = parts[0][:255] if parts else line[:255]
        institution = parts[1][:255] if len(parts) > 1 else ""
        entries.append(
            {
                "education_level": level,
                "degree": degree,
                "specialization": None,
                "institution": institution,
                "start_year": start_year,
                "end_year": end_year,
            }
        )
        if len(entries) >= 4:
            break
    return entries


def _extract_experience_entries(lines: list[str]) -> list[dict[str, Any]]:
    """Extract plausible employment entries from resume lines."""
    entries: list[dict[str, Any]] = []
    seen: set[str] = set()
    for line in lines:
        lower = line.lower()
        if len(line) > 160 or len(line) < 6:
            continue
        has_role = any(kw in lower for kw in _EXPERIENCE_KEYWORDS)
        has_dates = bool(_YEAR_RANGE_RE.search(line))
        if not (has_role and (has_dates or " at " in lower or "|" in line or " - " in line)):
            continue
        key = lower[:80]
        if key in seen:
            continue
        seen.add(key)

        # Strip trailing year ranges before splitting title/company
        stripped = _YEAR_RANGE_RE.sub("", line).strip(" |,-–")
        if " at " in stripped.lower():
            idx = stripped.lower().index(" at ")
            job_title = stripped[:idx].strip()[:255]
            company = stripped[idx + 4 :].strip()[:255]
        else:
            parts = [p.strip() for p in re.split(r"\s*[|,–\-]\s*", stripped) if p.strip()]
            job_title = parts[0][:255] if parts else stripped[:255]
            company = parts[1][:255] if len(parts) > 1 else ""

        if job_title:
            entries.append(
                {
                    "company_name": company or "Not specified",
                    "job_title": job_title,
                    "employment_type": "Internship" if "intern" in lower else "Full-time",
                    "location": None,
                    "description": None,
                }
            )
        if len(entries) >= 5:
            break
    return entries


def parse_resume_text(text: str) -> dict[str, Any]:
    """Extract structured candidate fields from raw resume text."""
    lines = [ln.strip() for ln in (text or "").splitlines() if ln.strip()]
    email_match = _EMAIL_RE.search(text or "")
    email = email_match.group(0) if email_match else None

    phone = None
    for match in _PHONE_RE.finditer(text or ""):
        digits = "".join(ch for ch in match.group(0) if ch.isdigit())
        if 10 <= len(digits) <= 13:
            phone = match.group(0).strip()
            break

    skills = extract_skills(text)
    experience_years = extract_experience_years(text)
    name = _extract_candidate_name(lines, email)
    education = _extract_education_entries(lines)
    experience = _extract_experience_entries(lines)

    return {
        "name": name,
        "email": email,
        "phone": phone,
        "skills": skills,
        "experience_years": float(experience_years) if experience_years is not None else None,
        "education": education,
        "experience": experience,
    }
