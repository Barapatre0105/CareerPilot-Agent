from functools import lru_cache
import json
from pathlib import Path
import re

_DATA_DIR = Path(__file__).resolve().parents[1] / "data"
_EXPERIENCE_RE = re.compile(r"(\d+)\+?\s*years?", re.IGNORECASE)
_WHITESPACE_RE = re.compile(r"\s+")


def _boundary_pattern(term: str) -> re.Pattern[str]:
    """Compile a case-insensitive non-alphanumeric boundary regex for a skill term."""
    return re.compile(rf"(?<![a-z0-9]){re.escape(term)}(?![a-z0-9])")


@lru_cache(maxsize=1)
def _load_skills_catalog() -> tuple[
    list[str],
    dict[str, str],
    list[tuple[str, re.Pattern[str]]],
    list[tuple[str, str, re.Pattern[str]]],
    dict[str, re.Pattern[str]],
]:
    """Load and precompile known skills and synonyms from JSON data files."""
    known_path = _DATA_DIR / "known_skills.json"
    synonyms_path = _DATA_DIR / "synonyms.json"

    known_raw: list[str] = json.loads(known_path.read_text(encoding="utf-8"))
    synonyms_raw: dict[str, str] = json.loads(synonyms_path.read_text(encoding="utf-8"))

    known_skills = [s.strip().lower() for s in known_raw if s and s.strip()]
    synonyms = {
        k.strip().lower(): v.strip().lower()
        for k, v in synonyms_raw.items()
        if k and k.strip() and v and v.strip()
    }

    skill_patterns = [(skill, _boundary_pattern(skill)) for skill in known_skills]
    synonym_patterns = [
        (alias, canonical, _boundary_pattern(alias))
        for alias, canonical in synonyms.items()
    ]

    # Combined pattern per canonical skill (canonical term + all its aliases) for weighted counting.
    aliases_by_canonical: dict[str, list[str]] = {skill: [skill] for skill in known_skills}
    for alias, canonical in synonyms.items():
        aliases_by_canonical.setdefault(canonical, [canonical]).append(alias)

    combined_patterns: dict[str, re.Pattern[str]] = {}
    for canonical, terms in aliases_by_canonical.items():
        # Match longest terms first so multi-word aliases are not shadowed.
        ordered = sorted(set(terms), key=len, reverse=True)
        joined = "|".join(re.escape(term) for term in ordered)
        combined_patterns[canonical] = re.compile(
            rf"(?<![a-z0-9])(?:{joined})(?![a-z0-9])"
        )

    return known_skills, synonyms, skill_patterns, synonym_patterns, combined_patterns


def clean_text(text: str | None) -> str:
    """Lowercase and normalize whitespace in arbitrary text."""
    if not text:
        return ""
    return _WHITESPACE_RE.sub(" ", text.lower()).strip()


def normalize_skill(skill: str) -> str:
    """Normalize a single skill string using lowercase, trim, and synonym mapping."""
    _, synonyms, _, _, _ = _load_skills_catalog()
    cleaned = clean_text(skill)
    return synonyms.get(cleaned, cleaned)


def normalize_skills(skills: list[str]) -> list[str]:
    """Normalize and deduplicate a list of skills while preserving order."""
    seen: set[str] = set()
    result: list[str] = []
    for raw in skills:
        norm = normalize_skill(raw)
        if norm and norm not in seen:
            seen.add(norm)
            result.append(norm)
    return result


def extract_skills(text: str | None) -> list[str]:
    """Extract normalized canonical skills from text using known skills and synonyms."""
    cleaned = clean_text(text)
    if not cleaned:
        return []

    _, _, skill_patterns, synonym_patterns, _ = _load_skills_catalog()
    found: list[str] = []
    seen: set[str] = set()

    for skill, pattern in skill_patterns:
        if pattern.search(cleaned) and skill not in seen:
            seen.add(skill)
            found.append(skill)

    for _, canonical, pattern in synonym_patterns:
        if pattern.search(cleaned) and canonical not in seen:
            seen.add(canonical)
            found.append(canonical)

    return found


def extract_skills_weighted(title: str | None, description: str | None) -> dict[str, int]:
    """Extract required skills with weight=2 if in title or repeated >2 times, else 1."""
    clean_title = clean_text(title)
    clean_desc = clean_text(description)
    combined_text = f"{clean_title} {clean_desc}".strip()
    if not combined_text:
        return {}

    _, _, _, _, combined_patterns = _load_skills_catalog()
    weights: dict[str, int] = {}

    for canonical, pattern in combined_patterns.items():
        total_count = len(pattern.findall(combined_text))
        if total_count == 0:
            continue
        in_title = bool(clean_title and pattern.search(clean_title))
        weights[canonical] = 2 if (in_title or total_count > 2) else 1

    return weights


def extract_experience_years(text: str | None) -> int | None:
    """Extract the highest plausible years-of-experience integer (0..40) from text."""
    if not text:
        return None
    matches = [int(val) for val in _EXPERIENCE_RE.findall(text)]
    plausible = [val for val in matches if 0 <= val <= 40]
    return max(plausible) if plausible else None
