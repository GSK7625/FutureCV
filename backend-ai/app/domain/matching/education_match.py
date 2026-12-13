"""Deterministic education comparison and ranking."""

from dataclasses import dataclass
import re

# Ordinal ranking of academic degrees:
# Rank 5: Doctorate / PhD (Tiến sĩ)
# Rank 4: Master / MBA (Thạc sĩ)
# Rank 3: Bachelor / Engineering / University (Cử nhân, Kỹ sư, Đại học)
# Rank 2: Associate / Vocational (Cao đẳng)
# Rank 1: High School / Secondary (THPT)

DEGREE_PATTERNS: list[tuple[int, list[str]]] = [
    (
        5,
        [
            r"\bdoctorate\b",
            r"\bdoctoral\b",
            r"\bph\.?d\.?\b",
            r"\btiến sĩ\b",
            r"\btien si\b",
            r"\bdoctor of philosophy\b",
        ],
    ),
    (
        4,
        [
            r"\bmaster(?:'s)?\b",
            r"\bmsc\b",
            r"\bm\.sc\.?\b",
            r"\bms\b",
            r"\bm\.s\.?\b",
            r"\bmba\b",
            r"\bm\.b\.a\.?\b",
            r"\bthạc sĩ\b",
            r"\bthac si\b",
            r"\bmaster of science\b",
            r"\bmaster of arts\b",
            r"\bmaster of business administration\b",
        ],
    ),
    (
        3,
        [
            r"\bbachelor(?:'s)?\b",
            r"\bbsc\b",
            r"\bb\.sc\.?\b",
            r"\bbs\b",
            r"\bb\.s\.?\b",
            r"\bbeng\b",
            r"\bb\.eng\.?\b",
            r"\bbe\b",
            r"\bb\.e\.?\b",
            r"\bcử nhân\b",
            r"\bcu nhan\b",
            r"\bkỹ sư\b",
            r"\bky su\b",
            r"\bđại học\b",
            r"\bdai hoc\b",
            r"\bbachelor of engineering\b",
            r"\bbachelor of science\b",
            r"\bbachelor of arts\b",
            r"\bundergraduate\b",
        ],
    ),
    (
        2,
        [
            r"\bassociate(?:'s)?\b",
            r"\bcao đẳng\b",
            r"\bcao dang\b",
        ],
    ),
    (
        1,
        [
            r"\bhigh[ -]?school\b",
            r"\bthpt\b",
            r"\btrung học phổ thông\b",
            r"\btrung hoc pho thong\b",
            r"\bcấp 3\b",
            r"\bcap 3\b",
        ],
    ),
]


@dataclass(frozen=True)
class EducationMatchResult:
    """Outcome of education qualification comparison."""

    score: float
    comparison_text: str
    is_active: bool = True
    requirement_state: str = "required"


@dataclass(frozen=True)
class _ParsedDegree:
    rank: int
    in_progress: bool = False


CANONICAL_DEGREE_MAP: dict[str, tuple[int, bool, str]] = {
    "high_school": (1, False, "THPT"),
    "associate": (2, False, "Cao đẳng"),
    "undergraduate_in_progress": (3, True, "Sinh viên năm cuối / Đang theo học Đại học"),
    "bachelor": (3, False, "Đại học (Cử nhân / Kỹ sư)"),
    "master": (4, False, "Thạc sĩ"),
    "phd": (5, False, "Tiến sĩ"),
}

IMPLIED_UNDERGRAD_IN_PROGRESS_PATTERNS: tuple[str, ...] = (
    r"\bsinh viên năm cuối\b",
    r"\bsinh vien nam cuoi\b",
    r"\bsv năm cuối\b",
    r"\bsv nam cuoi\b",
    r"\bfinal[ -]?year\b",
    r"\bundergraduate_in_progress\b",
)

IN_PROGRESS_MODIFIER_PATTERNS: tuple[str, ...] = (
    r"\bnăm cuối\b",
    r"\bnam cuoi\b",
    r"\bđang theo học\b",
    r"\bdang theo hoc\b",
    r"\bđang học\b",
    r"\bdang hoc\b",
    r"\bsắp tốt nghiệp\b",
    r"\bsap tot nghiep\b",
    r"\bchờ bằng\b",
    r"\bcho bang\b",
    r"\bpursuing\b",
    r"\bexpected\b",
    r"\bdự kiến\b",
    r"\bdu kien\b",
    r"\bin[ -]?progress\b",
    r"\bongoing\b",
    r"\bpresent\b",
    r"\bhiện tại\b",
    r"\bhien tai\b",
)

_NOT_REQUIRED_VALUES: frozenset[str] = frozenset(
    {
        "not_required",
        "none",
        "no_requirement",
        "không yêu cầu",
        "khong yeu cau",
        "không cần bằng cấp",
        "khong can bang cap",
    }
)


def format_education_requirement_label(raw: str) -> str:
    """Map lowercase canonical requirement code to a readable label, preserving free-text values."""
    cleaned = raw.strip()
    canonical = CANONICAL_DEGREE_MAP.get(cleaned)
    return canonical[2] if canonical else cleaned


def _is_not_required_text(text: str) -> bool:
    return text.strip().lower() in _NOT_REQUIRED_VALUES


def _get_degree_rank(degree_str: str | None) -> int | None:
    """
    Extract standard ordinal rank for an academic degree description.

    Returns:
        - 5 for Doctorate / PhD
        - 4 for Master / MBA
        - 3 for Bachelor / Engineering
        - 2 for Associate / College diploma
        - 1 for High School / Secondary
        - None if degree is missing, blank, or unrecognized
    """
    if not degree_str:
        return None
    cleaned = degree_str.strip().lower()
    if not cleaned:
        return None

    canonical = CANONICAL_DEGREE_MAP.get(cleaned)
    if canonical:
        return canonical[0]

    for rank, patterns in DEGREE_PATTERNS:
        for pattern in patterns:
            if re.search(pattern, cleaned, re.IGNORECASE):
                return rank

    return None


def _parse_degree(degree_str: str | None) -> _ParsedDegree | None:
    """Extract ordinal rank and whether the academic qualification is still in progress."""
    if not degree_str:
        return None
    cleaned = degree_str.strip().lower()
    if not cleaned:
        return None

    canonical = CANONICAL_DEGREE_MAP.get(cleaned)
    if canonical:
        return _ParsedDegree(rank=canonical[0], in_progress=canonical[1])

    base_rank = _get_degree_rank(cleaned)
    if any(re.search(pattern, cleaned, re.IGNORECASE) for pattern in IMPLIED_UNDERGRAD_IN_PROGRESS_PATTERNS):
        return _ParsedDegree(rank=base_rank if base_rank is not None else 3, in_progress=True)

    if base_rank is None:
        return None

    is_in_progress = any(re.search(pattern, cleaned, re.IGNORECASE) for pattern in IN_PROGRESS_MODIFIER_PATTERNS)
    return _ParsedDegree(rank=base_rank, in_progress=is_in_progress)


def calculate_education_match(
    candidate_degrees: list[str],
    required_education: str | None = None,
    requirement_state: str | None = None,
) -> EducationMatchResult:
    """
    Compare candidate degree levels with minimum required education level across 3 explicit states:
    required, not_required, and unspecified.

    Scoring Policy (when active / required):
    1. Candidate has no education when required: 50% baseline.
    2. Job requirement or candidate degree unrecognized: 50% conservative baseline.
    3. Graduated degree meets/exceeds requirement (or in-progress matches in-progress requirement): 100%.
    4. In-progress student (e.g. final-year undergraduate) against graduated Bachelor requirement: 85%.
    5. Candidate is 1 level below requirement: 75%.
    6. Candidate is 2+ levels below requirement: 50%.
    """
    normalized_state = requirement_state.strip().lower() if requirement_state and requirement_state.strip() else None

    if normalized_state == "not_required":
        return EducationMatchResult(
            score=100.0,
            comparison_text="Vị trí không yêu cầu bằng cấp học vấn.",
            is_active=False,
            requirement_state="not_required",
        )

    if normalized_state == "unspecified":
        return EducationMatchResult(
            score=100.0,
            comparison_text="Vị trí chưa xác định yêu cầu về bằng cấp học vấn.",
            is_active=False,
            requirement_state="unspecified",
        )

    if normalized_state is None:
        if not required_education or not required_education.strip():
            return EducationMatchResult(
                score=100.0,
                comparison_text="Vị trí không đặt yêu cầu bắt buộc về bằng cấp học vấn.",
                is_active=False,
                requirement_state="unspecified",
            )
        if _is_not_required_text(required_education):
            return EducationMatchResult(
                score=100.0,
                comparison_text="Vị trí không yêu cầu bằng cấp học vấn.",
                is_active=False,
                requirement_state="not_required",
            )

    if not required_education or not required_education.strip():
        return EducationMatchResult(
            score=50.0,
            comparison_text="Vị trí có yêu cầu học vấn nhưng chưa nêu rõ bậc bằng cấp.",
            is_active=True,
            requirement_state="required",
        )

    req_str = required_education.strip()
    req_label = format_education_requirement_label(req_str)
    clean_cand_degrees = [d.strip() for d in candidate_degrees if d and d.strip()]

    if not clean_cand_degrees:
        return EducationMatchResult(
            score=50.0,
            comparison_text=f"Ứng viên chưa cung cấp thông tin bằng cấp. Vị trí yêu cầu: {req_label}.",
            is_active=True,
            requirement_state="required",
        )

    req_parsed = _parse_degree(req_str)
    cand_parsed = [p for p in (_parse_degree(d) for d in clean_cand_degrees) if p is not None]
    best_cand: _ParsedDegree | None = (
        max(cand_parsed, key=lambda d: (d.rank, not d.in_progress)) if cand_parsed else None
    )
    cand_str = ", ".join(clean_cand_degrees)

    if req_parsed is None:
        if best_cand is None:
            return EducationMatchResult(
                score=50.0,
                comparison_text=(
                    f"Yêu cầu học vấn của vị trí ({req_label}) và bằng cấp của ứng viên ({cand_str}) "
                    "chưa được xác định theo khung chuẩn."
                ),
                is_active=True,
                requirement_state="required",
            )
        return EducationMatchResult(
            score=50.0,
            comparison_text=(
                f"Yêu cầu học vấn của vị trí ({req_label}) chưa được xác định theo khung văn bằng chuẩn. "
                f"Bằng cấp của ứng viên: {cand_str}."
            ),
            is_active=True,
            requirement_state="required",
        )

    if best_cand is None:
        return EducationMatchResult(
            score=50.0,
            comparison_text=(
                f"Bằng cấp của ứng viên ({cand_str}) chưa được xác định tương đương với yêu cầu vị trí ({req_label})."
            ),
            is_active=True,
            requirement_state="required",
        )

    if best_cand.rank > req_parsed.rank or (best_cand.rank == req_parsed.rank and not best_cand.in_progress):
        return EducationMatchResult(
            score=100.0,
            comparison_text=f"Học vấn của ứng viên đáp ứng hoặc vượt yêu cầu vị trí ({req_label}).",
            is_active=True,
            requirement_state="required",
        )

    if best_cand.rank == req_parsed.rank and best_cand.in_progress:
        if req_parsed.in_progress:
            return EducationMatchResult(
                score=100.0,
                comparison_text=f"Ứng viên đang theo học ở bậc tương ứng, đáp ứng yêu cầu vị trí ({req_label}).",
                is_active=True,
                requirement_state="required",
            )
        return EducationMatchResult(
            score=85.0,
            comparison_text=(
                f"Ứng viên đang theo học ở bậc tương ứng (chưa tốt nghiệp), gần đáp ứng yêu cầu vị trí ({req_label})."
            ),
            is_active=True,
            requirement_state="required",
        )

    if best_cand.rank == req_parsed.rank - 1:
        return EducationMatchResult(
            score=75.0,
            comparison_text=f"Bằng cấp của ứng viên gần tương đương yêu cầu ({req_label}).",
            is_active=True,
            requirement_state="required",
        )

    return EducationMatchResult(
        score=50.0,
        comparison_text=f"Bằng cấp của ứng viên thấp hơn mức yêu cầu của vị trí ({req_label}).",
        is_active=True,
        requirement_state="required",
    )
