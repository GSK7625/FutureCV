"""Deterministic JD-to-CV requirement evidence extraction with source and PDF verification."""

from collections.abc import Sequence
import re

from app.contracts.cv import StructuredCv
from app.contracts.matching import (
    CvPageReference,
    CvSourceType,
    EvidenceSourceSection,
    RequirementEvidenceItem,
    RequirementPriority,
)
from app.domain.cv.normalization import SKILL_ALIASES, normalize_skill

_REVERSE_ALIASES: dict[str, list[str]] = {}
for _alias, _canon in SKILL_ALIASES.items():
    _REVERSE_ALIASES.setdefault(_canon, []).append(_alias)

_EXTRA_PHRASE_SYNONYMS: dict[str, tuple[str, ...]] = {
    "fastapi": ("fast api",),
    "rest api": ("restful api", "restful", "rest"),
    "restful api": ("rest api", "restful"),
    "spring boot": ("springboot",),
    "postgresql": ("postgres", "psql"),
    ".net": ("dotnet", ".net core", "asp.net", "asp.net core"),
    "asp.net": ("asp.net core", "aspnet"),
    "react": ("reactjs", "react.js"),
    "node.js": ("nodejs", "node"),
    "next.js": ("nextjs",),
    "vue.js": ("vuejs",),
    "ci/cd": ("cicd", "ci cd"),
    "kubernetes": ("k8s",),
}

# Preserve dots inside dotted tokens and decimals when splitting prose sentences.
_PROTECTED_DOT_TOKEN_RE = re.compile(
    r"(?:\.(?:net|js|ts|py|cs|io)|(?:node|vue|next|nuxt|react|asp)\.js|asp\.net|e\.g\.|i\.e\.|(?<=\d)\.(?=\d))",
    re.IGNORECASE,
)
_SENTENCE_SPLIT_RE = re.compile(r"(?:\r?\n+|[;!?]+|\.(?=\s|$))")
_CONTRAST_SPLIT_RE = re.compile(
    r"(?:,\s*|\;\s*|\s+)(?:nhưng|tuy nhiên|however)\s+|(?:,\s*|\;\s*)but\s+|\s+but\s+",
    re.IGNORECASE,
)
_BULLET_PREFIX_RE = re.compile(r"^\s*(?:[-*•●▪◦+]|\d+[.)])\s+")
_BARE_LABEL_PREFIX_RE = re.compile(
    r"^\s*(?:công nghệ(?:\s+sử dụng)?|tech\s*stack|technologies|tools|skills|kỹ năng|ngôn ngữ|framework)\s*[:\-\u2013]",
    re.IGNORECASE,
)

_NEGATION_PATTERNS: tuple[re.Pattern[str], ...] = tuple(
    re.compile(p, re.IGNORECASE)
    for p in (
        r"\bchưa(?:\s+từng)?\s+(?:sử dụng|dùng|triển khai|áp dụng|làm(?:\s+việc)?(?:\s+với)?|có\s+kinh nghiệm)\b",
        r"\bchưa\s+biết\b",
        r"\bkhông(?:\s+cần)?\s+(?:sử dụng|dùng|có\s+kinh nghiệm)\b",
        r"\bchưa\s+từng\s+(?:dùng|tiếp xúc)\b",
        r"\b(?:no|without|lack(?:ing)?)\s+(?:practical\s+|real\s+)?experience(?:\s+(?:in|with|using))?\b",
        r"\b(?:never|not|haven't|have not|hasn't|has not|didn't|did not)\s+(?:used?|worked with|applied|deployed)\b",
        r"\bnot\s+familiar\s+with\b",
    )
)

_ACTION_PATTERNS: tuple[re.Pattern[str], ...] = tuple(
    re.compile(p, re.IGNORECASE)
    for p in (
        r"\bxây dựng\b",
        r"\bphát triển\b",
        r"\btriển khai\b",
        r"\bđóng gói\b",
        r"\bthiết kế\b",
        r"\btích hợp\b",
        r"\btối ưu\b",
        r"\bvận hành\b",
        r"\bquản lý\b",
        r"\bcấu hình\b",
        r"\bcài đặt\b",
        r"\bviết\b",
        r"\blập trình\b",
        r"\bxử lý\b",
        r"\bkiểm thử\b",
        r"\btự động hóa\b",
        r"\bbảo trì\b",
        r"\bnâng cấp\b",
        r"\bchuyển đổi\b",
        r"\bphân tích\b",
        r"\bhuấn luyện\b",
        r"\bkết nối\b",
        r"\bsử dụng\b",
        r"\báp dụng\b",
        r"\bdùng\b",
        r"\blàm việc\s+(?:trực tiếp\s+)?với\b",
        r"\bphụ trách\b",
        r"\btạo\b",
        r"\bchạy\b",
        r"\b(?:built|build|developed|develop|implemented|implement|deployed|deploy|designed|design)\b",
        r"\b(?:integrated|integrate|optimized|optimize|managed|manage|configured|configure)\b",
        r"\b(?:containerized|containerize|migrated|migrate|maintained|maintain|architected)\b",
        r"\b(?:created|create|wrote|write|automated|automate|tested|test|delivered|deliver)\b",
        r"\b(?:worked\s+with|working\s+with|used|using|applied|leveraged|orchestrated|scaled|monitored|refactored)\b",
    )
)

_PASSIVE_AWARENESS_RE = re.compile(
    r"^\s*(?:biết|từng\s+nghe|tìm hiểu|đang\s+tìm hiểu|có\s+kiến thức\s+cơ bản|quan tâm|"
    r"familiar\s+with|basic\s+knowledge)",
    re.IGNORECASE,
)


def _collapse_ws(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def _dedupe_requirements(
    required_skills: list[str],
    preferred_skills: list[str] | None,
) -> list[tuple[str, str, RequirementPriority]]:
    """Return deduplicated (canonical, display_name, priority) list preserving required precedence."""
    seen: set[str] = set()
    ordered: list[tuple[str, str, RequirementPriority]] = []
    sources: tuple[tuple[RequirementPriority, list[str]], ...] = (
        ("required", required_skills),
        ("preferred", preferred_skills or []),
    )

    for priority, source in sources:
        for raw in source:
            display = raw.strip()
            if not display:
                continue
            canon = normalize_skill(display)
            if not canon or canon in seen:
                continue
            seen.add(canon)
            ordered.append((canon, display, priority))

    return ordered


def _get_search_terms(display: str, canonical: str) -> list[str]:
    terms: list[str] = []
    seen: set[str] = set()

    for candidate in (
        display.strip(),
        canonical,
        *_REVERSE_ALIASES.get(canonical, ()),
        *_EXTRA_PHRASE_SYNONYMS.get(canonical, ()),
    ):
        clean = candidate.strip()
        if clean and clean.casefold() not in seen:
            seen.add(clean.casefold())
            terms.append(clean)

    return terms


def _build_term_pattern(term: str) -> re.Pattern[str]:
    escaped = re.escape(term)
    prefix = r"(?<![A-Za-z0-9_.])" if term.startswith(".") else r"(?<![A-Za-z0-9_])"
    suffix = r"(?![A-Za-z0-9_])" if term[-1] in "#+" else r"(?![A-Za-z0-9_+#])"

    # Prevent plain prose "ready to go" from false-matching the Go language; allow exact "Go" or "Golang".
    if term.casefold() == "go":
        return re.compile(r"(?<![A-Za-z0-9_])Go(?![A-Za-z0-9_+#])")

    return re.compile(f"{prefix}{escaped}{suffix}", re.IGNORECASE)


def _split_clauses(text: str) -> list[str]:
    if not text or not text.strip():
        return []

    placeholder_map: dict[str, str] = {}

    def _protect(match: re.Match[str]) -> str:
        token = f"__DOT_{len(placeholder_map)}__"
        placeholder_map[token] = match.group(0)
        return token

    protected = _PROTECTED_DOT_TOKEN_RE.sub(_protect, text)

    clauses: list[str] = []
    for raw_sentence in _SENTENCE_SPLIT_RE.split(protected):
        restored = raw_sentence
        for token, original in placeholder_map.items():
            restored = restored.replace(token, original)
        restored = _BULLET_PREFIX_RE.sub("", restored).strip()
        if not restored:
            continue
        for sub_clause in _CONTRAST_SPLIT_RE.split(restored):
            cleaned = sub_clause.strip(" \t\r\n-\u2013•*")
            if cleaned:
                clauses.append(cleaned)

    return clauses


def _find_skill_match_start(clause: str, terms: list[str]) -> int | None:
    earliest: int | None = None
    for term in terms:
        match = _build_term_pattern(term).search(clause)
        if match is not None and (earliest is None or match.start() < earliest):
            earliest = match.start()
    return earliest


def _is_negated(clause: str, match_start: int) -> bool:
    prefix = clause[:match_start]
    if not prefix.strip():
        return False
    return any(pattern.search(prefix) for pattern in _NEGATION_PATTERNS)


def _has_action_evidence(clause: str) -> bool:
    if _BARE_LABEL_PREFIX_RE.match(clause):
        return False
    has_action = any(pattern.search(clause) for pattern in _ACTION_PATTERNS)
    if _PASSIVE_AWARENESS_RE.match(clause) and not has_action:
        return False
    return has_action


def _bound_snippet(clause: str, max_len: int = 460) -> str:
    clean = _collapse_ws(clause)
    if len(clean) <= max_len:
        return clean
    return clean[: max_len - 3].rstrip() + "..."


def _verify_pdf_page(
    snippet: str | None,
    cv_source: CvSourceType,
    cv_pages: Sequence[CvPageReference] | None,
) -> tuple[int | None, bool]:
    if cv_source != "uploaded_cv" or not snippet or not cv_pages:
        return None, False

    needle = _collapse_ws(snippet).casefold()
    if not needle:
        return None, False

    for page in sorted(cv_pages, key=lambda p: p.page_number):
        haystack = _collapse_ws(page.text).casefold()
        if haystack and needle in haystack:
            return page.page_number, True

    return None, False


def _format_work_experience_location(job_title: str | None, company: str) -> str:
    role = job_title.strip() if job_title else ""
    comp = company.strip() if company else ""
    if role and comp:
        return f"Kinh nghiệm · {role} tại {comp}"
    if role:
        return f"Kinh nghiệm · {role}"
    if comp:
        return f"Kinh nghiệm · {comp}"
    return "Kinh nghiệm làm việc"


def _scan_descriptive_sources(
    cv: StructuredCv,
    terms: list[str],
) -> tuple[tuple[str, str, EvidenceSourceSection] | None, tuple[str, str, EvidenceSourceSection] | None, bool]:
    """
    Scan experience, project, and summary texts once with precedence:
    Returns (first_action_evidenced, first_passive_mention, saw_negation).
    """
    sources: list[tuple[str, str, EvidenceSourceSection]] = []

    for exp in cv.work_experience:
        if exp.description and exp.description.strip():
            sources.append(
                (
                    exp.description,
                    _format_work_experience_location(exp.job_title, exp.company),
                    "work_experience",
                )
            )

    for proj in cv.projects:
        if proj.description and proj.description.strip():
            sources.append(
                (
                    proj.description,
                    f"Dự án {proj.name.strip()}",
                    "projects",
                )
            )

    if cv.career_summary and cv.career_summary.strip():
        sources.append((cv.career_summary, "Giới thiệu bản thân", "career_summary"))

    evidenced_hit: tuple[str, str, EvidenceSourceSection] | None = None
    passive_hit: tuple[str, str, EvidenceSourceSection] | None = None
    saw_negation = False

    for text, location, section in sources:
        for clause in _split_clauses(text):
            match_start = _find_skill_match_start(clause, terms)
            if match_start is None:
                continue
            if _is_negated(clause, match_start):
                saw_negation = True
                continue
            snippet = _bound_snippet(clause)
            if section in ("work_experience", "projects") and _has_action_evidence(clause):
                if evidenced_hit is None:
                    evidenced_hit = (snippet, location, section)
                    return evidenced_hit, passive_hit, saw_negation
            elif passive_hit is None:
                passive_hit = (snippet, location, section)

    return evidenced_hit, passive_hit, saw_negation


def _find_listed_mention(
    cv: StructuredCv,
    canonical: str,
    terms: list[str],
) -> tuple[str, str, EvidenceSourceSection, str] | None:
    """Locate canonical skill/technology tags or certificate mentions when no action snippet exists."""
    for skill in cv.skills:
        clean = skill.strip()
        if clean and normalize_skill(clean) == canonical:
            return (
                clean,
                "Danh sách kỹ năng",
                "skills",
                "Chỉ liệt kê trong danh sách kỹ năng, phần kinh nghiệm hoặc dự án chưa mô tả việc áp dụng.",
            )

    for tech in cv.technologies:
        clean = tech.strip()
        if clean and normalize_skill(clean) == canonical:
            return (
                clean,
                "Danh sách công nghệ",
                "technologies",
                "Chỉ liệt kê trong danh sách công nghệ, chưa có mô tả ứng dụng cụ thể.",
            )

    for proj in cv.projects:
        for tech in proj.technologies:
            clean = tech.strip()
            if clean and normalize_skill(clean) == canonical:
                return (
                    clean,
                    f"Dự án {proj.name.strip()} (thẻ công nghệ)",
                    "projects",
                    "Chỉ gắn thẻ công nghệ trong dự án, phần mô tả chưa nêu rõ hành động triển khai.",
                )

    for cert in cv.certificates:
        clean = cert.strip()
        if clean and _find_skill_match_start(clean, terms) is not None:
            return (
                _bound_snippet(clean),
                "Chứng chỉ",
                "certificates",
                "Xuất hiện trong tên chứng chỉ, chưa có mô tả kinh nghiệm hoặc dự án thực tế.",
            )

    return None


def _compose_location(location: str | None, page: int | None, verified_from_pdf: bool) -> str | None:
    if not location:
        return None
    if verified_from_pdf and page is not None:
        return f"Trang {page} · {location}"
    return location


def extract_requirement_evidence(
    cv: StructuredCv,
    required_skills: list[str],
    preferred_skills: list[str] | None = None,
    scored_candidate_skills: list[str] | None = None,
    cv_source: CvSourceType = "unknown",
    cv_pages: Sequence[CvPageReference] | None = None,
) -> list[RequirementEvidenceItem]:
    """
    Map each JD required and preferred skill to verifiable evidence in the CV.

    Display-only MVP contract:
    - Does NOT alter match_score, matched_skills, or missing_skills.
    - Separates concrete action evidence ('evidenced') from bare tags/listings ('mentioned_only')
      and unverified/negated gaps ('missing').
    - Populates page and verified_from_pdf=True only when cv_source == 'uploaded_cv' and the
      snippet matches extracted page text.
    - Explicitly flags in_skill_score=False when a skill is evidenced only in free-text descriptions.
    """
    ordered_reqs = _dedupe_requirements(required_skills, preferred_skills)
    scored_set = {normalize_skill(s) for s in (scored_candidate_skills or []) if s and s.strip()}

    items: list[RequirementEvidenceItem] = []

    for canon, display, priority in ordered_reqs:
        terms = _get_search_terms(display, canon)
        in_skill_score = canon in scored_set

        evidenced_hit, passive_hit, saw_negation = _scan_descriptive_sources(cv, terms)

        if evidenced_hit is not None:
            snippet, raw_loc, section = evidenced_hit
            page, verified = _verify_pdf_page(snippet, cv_source, cv_pages)
            note = "Tìm thấy trong mô tả, chưa được tính vào điểm kỹ năng." if not in_skill_score else None
            items.append(
                RequirementEvidenceItem(
                    requirement=display,
                    priority=priority,
                    status="evidenced",
                    snippet=snippet,
                    location=_compose_location(raw_loc, page, verified),
                    page=page,
                    source_section=section,
                    cv_source=cv_source,
                    verified_from_pdf=verified,
                    in_skill_score=in_skill_score,
                    note=note,
                )
            )
            continue

        listed = _find_listed_mention(cv, canon, terms)
        if listed is not None:
            snippet, raw_loc, section, default_note = listed
            page, verified = _verify_pdf_page(snippet, cv_source, cv_pages)
            note = default_note if in_skill_score else "Tìm thấy trong hồ sơ, chưa được tính vào điểm kỹ năng."
            items.append(
                RequirementEvidenceItem(
                    requirement=display,
                    priority=priority,
                    status="mentioned_only",
                    snippet=snippet,
                    location=_compose_location(raw_loc, page, verified),
                    page=page,
                    source_section=section,
                    cv_source=cv_source,
                    verified_from_pdf=verified,
                    in_skill_score=in_skill_score,
                    note=note,
                )
            )
            continue

        if passive_hit is not None:
            snippet, raw_loc, section = passive_hit
            page, verified = _verify_pdf_page(snippet, cv_source, cv_pages)
            note = (
                "Có nhắc đến trong mô tả nhưng chưa nêu rõ hành động triển khai cụ thể."
                if in_skill_score
                else "Tìm thấy trong mô tả, chưa được tính vào điểm kỹ năng."
            )
            items.append(
                RequirementEvidenceItem(
                    requirement=display,
                    priority=priority,
                    status="mentioned_only",
                    snippet=snippet,
                    location=_compose_location(raw_loc, page, verified),
                    page=page,
                    source_section=section,
                    cv_source=cv_source,
                    verified_from_pdf=verified,
                    in_skill_score=in_skill_score,
                    note=note,
                )
            )
            continue

        items.append(
            RequirementEvidenceItem(
                requirement=display,
                priority=priority,
                status="missing",
                snippet=None,
                location=None,
                page=None,
                source_section=None,
                cv_source=cv_source,
                verified_from_pdf=False,
                in_skill_score=in_skill_score,
                note="CV nêu rõ chưa sử dụng kỹ năng này." if saw_negation else None,
            )
        )

    return items
