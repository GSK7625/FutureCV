"""Deterministic CV quality scoring and structural evaluation."""

from dataclasses import dataclass, field
import re
from typing import Any

from app.domain.cv.normalization import normalize_skill

_SKILL_SCORE_CURVE: tuple[int, ...] = (0, 4, 7, 10, 13, 15, 17, 18, 19, 20)

_METRIC_RE = re.compile(
    r"\b\d+(?:[.,]\d+)?\s*(?:%|x|\+|"
    r"(?:k|m|triệu|nghìn|tỷ|ms|giây|giao dịch|người dùng|"
    r"users?|requests?|req/s|bản ghi|khách hàng|thành viên|nhóm|dự án)\b)",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class CvQualityEvaluation:
    """Outcome of deterministic CV structural scoring."""

    cv_score: int
    strengths: list[str] = field(default_factory=list)
    weaknesses: list[str] = field(default_factory=list)
    improvement_suggestions: list[str] = field(default_factory=list)
    missing_skills: list[str] = field(default_factory=list)


_TRACK_RECOMMENDATIONS: tuple[tuple[tuple[str, ...], tuple[str, ...]], ...] = (
    (
        ("react", "vue.js", "angular", "next.js", "frontend", "front-end", "tailwind", "typescript", "html", "css"),
        ("TypeScript", "Next.js", "Unit Testing", "Jest", "Tailwind CSS", "Docker", "Git", "CI/CD"),
    ),
    (
        (
            ".net",
            "asp.net",
            "c#",
            "java",
            "spring",
            "fastapi",
            "django",
            "node.js",
            "backend",
            "back-end",
            "go",
            "php",
        ),
        ("Docker", "Unit Testing", "Redis", "PostgreSQL", "REST API", "CI/CD", "Git", "Kubernetes"),
    ),
    (
        ("flutter", "react-native", "android", "ios", "kotlin", "swift", "mobile"),
        ("REST API", "Unit Testing", "Git", "CI/CD", "Firebase"),
    ),
    (
        ("pandas", "numpy", "tensorflow", "pytorch", "machine learning", "data science", "data engineer", "ai"),
        ("Python", "SQL", "Docker", "Git", "MLOps", "Airflow"),
    ),
    (
        ("qa", "tester", "testing", "selenium", "playwright", "cypress"),
        ("Automation Testing", "API Testing", "SQL", "Git", "CI/CD"),
    ),
)

_DEFAULT_MISSING_SKILLS: tuple[str, ...] = ("Git", "SQL", "Docker", "Unit Testing", "CI/CD")


def _suggest_missing_skills(cv_dict: dict[str, Any], limit: int = 5) -> list[str]:
    """Suggest domain-relevant complementary skills not already present in the CV."""
    raw_skills = list(cv_dict.get("skills") or []) + list(cv_dict.get("technologies") or [])
    for proj in cv_dict.get("projects") or []:
        raw_skills.extend(_list_field(proj, "technologies"))

    existing_norm: set[str] = set()
    for item in raw_skills:
        norm = normalize_skill(str(item or ""))
        if norm:
            existing_norm.add(norm)

    context_parts: list[str] = [str(cv_dict.get("career_summary") or "")]
    for exp in cv_dict.get("work_experience") or []:
        context_parts.append(_str_field(exp, "job_title"))
        context_parts.append(_str_field(exp, "description"))
    for proj in cv_dict.get("projects") or []:
        context_parts.append(_str_field(proj, "name"))
        context_parts.append(_str_field(proj, "description"))
    context_text = " ".join(context_parts).lower()

    candidates: list[str] = []
    seen_candidate: set[str] = set()

    def _add_candidates(items: tuple[str, ...]) -> None:
        for skill in items:
            norm = normalize_skill(skill)
            if norm and norm not in existing_norm and norm not in seen_candidate:
                seen_candidate.add(norm)
                candidates.append(skill)

    matched_any_track = False
    for triggers, recommended in _TRACK_RECOMMENDATIONS:
        if any(
            (normalize_skill(t) in existing_norm) or (t in context_text)
            for t in triggers
        ):
            matched_any_track = True
            _add_candidates(recommended)

    if not matched_any_track or len(candidates) < limit:
        _add_candidates(_DEFAULT_MISSING_SKILLS)

    return candidates[:limit]


def _str_field(item: Any, key: str) -> str:
    if isinstance(item, dict):
        return str(item.get(key) or "").strip()
    return str(getattr(item, key, None) or "").strip()


def _float_field(item: Any, key: str) -> float:
    raw = item.get(key) if isinstance(item, dict) else getattr(item, key, None)
    try:
        return float(raw or 0.0)
    except (TypeError, ValueError):
        return 0.0


def _list_field(item: Any, key: str) -> list[str]:
    raw = item.get(key) if isinstance(item, dict) else getattr(item, key, None)
    if not isinstance(raw, list):
        return []
    return [str(v).strip() for v in raw if str(v or "").strip()]


def _count_metrics(text: str) -> int:
    if not text:
        return 0
    return len(_METRIC_RE.findall(text))


def _score_contact(
    cv_dict: dict[str, Any],
    strengths: list[str],
    weaknesses: list[str],
    suggestions: list[str],
) -> int:
    contact_pts = 0
    if cv_dict.get("full_name"):
        contact_pts += 5
    if cv_dict.get("email"):
        contact_pts += 5
    if cv_dict.get("phone"):
        contact_pts += 5

    if contact_pts == 15:
        strengths.append("Thông tin liên hệ đầy đủ và rõ ràng (Họ tên, Email, Số điện thoại).")
    else:
        weaknesses.append("Thiếu một số thông tin liên hệ cơ bản.")
        suggestions.append("Bổ sung đầy đủ họ tên, email chuyên nghiệp và số điện thoại liên hệ.")
    return contact_pts


def _score_summary(
    cv_dict: dict[str, Any],
    strengths: list[str],
    weaknesses: list[str],
    suggestions: list[str],
) -> int:
    summary = str(cv_dict.get("career_summary") or "").strip()
    if not summary:
        weaknesses.append("Chưa có phần tóm tắt mục tiêu / tổng quan sự nghiệp (Career Summary).")
        suggestions.append(
            "Thêm phần Tóm tắt sự nghiệp (Professional Summary) ở đầu CV để gây ấn tượng với nhà tuyển dụng."
        )
        return 0

    pts = min(10, 4 + round(min(1.0, len(summary) / 90.0) * 6))
    if len(summary) >= 50:
        strengths.append("Có phần tóm tắt mục tiêu / tổng quan sự nghiệp súc tích và định hướng rõ ràng.")
    else:
        suggestions.append("Mở rộng phần tóm tắt sự nghiệp (khoảng 3-4 câu) để nêu bật thế mạnh và mục tiêu.")
    return pts


def _score_skills(
    cv_dict: dict[str, Any],
    strengths: list[str],
    weaknesses: list[str],
    suggestions: list[str],
) -> int:
    raw_skills = list(cv_dict.get("skills") or []) + list(cv_dict.get("technologies") or [])
    for proj in cv_dict.get("projects") or []:
        raw_skills.extend(_list_field(proj, "technologies"))

    seen: set[str] = set()
    unique_count = 0
    for item in raw_skills:
        cleaned = str(item or "").strip()
        lowered = cleaned.lower()
        if lowered and lowered not in seen:
            seen.add(lowered)
            unique_count += 1

    pts = _SKILL_SCORE_CURVE[min(unique_count, len(_SKILL_SCORE_CURVE) - 1)]
    if unique_count >= 7:
        strengths.append(f"Danh mục kỹ năng phong phú và đa dạng ({unique_count} kỹ năng được liệt kê).")
    elif unique_count >= 4:
        suggestions.append("Bổ sung thêm các công nghệ, công cụ hoặc kỹ năng mềm liên quan đến vị trí ứng tuyển.")
    elif unique_count >= 1:
        weaknesses.append("Số lượng kỹ năng liệt kê còn khá ít.")
        suggestions.append("Liệt kê chi tiết hơn các kỹ năng chuyên môn cốt lõi mà bạn thành thạo.")
    else:
        weaknesses.append("Chưa liệt kê danh sách kỹ năng chuyên môn.")
        suggestions.append("Tạo mục Kỹ năng (Skills) rõ ràng để hệ thống và nhà tuyển dụng dễ dàng đánh giá.")
    return pts


def _score_experience(
    cv_dict: dict[str, Any],
    strengths: list[str],
    weaknesses: list[str],
    suggestions: list[str],
) -> tuple[int, int]:
    experiences = [
        e
        for e in (cv_dict.get("work_experience") or [])
        if _str_field(e, "company") or _str_field(e, "job_title") or _str_field(e, "description")
    ]
    if not experiences:
        weaknesses.append("Chưa có hoặc chưa liệt kê rõ ràng kinh nghiệm làm việc.")
        suggestions.append("Liệt kê các công việc, dự án thực tập hoặc hoạt động đã tham gia theo thứ tự thời gian.")
        return 0, 0

    descriptions = [_str_field(e, "description") for e in experiences]
    total_desc_chars = sum(len(d) for d in descriptions)
    roles_with_desc = sum(1 for d in descriptions if len(d) >= 10)
    metric_hits = sum(_count_metrics(d) for d in descriptions)
    max_years = max((_float_field(e, "years_of_experience") for e in experiences), default=0.0)

    if len(experiences) == 1:
        item = experiences[0]
        has_header = bool(_str_field(item, "company") and _str_field(item, "job_title"))
        has_period = bool(_str_field(item, "duration") or _str_field(item, "start_date") or max_years > 0.0)
        depth_pts = min(6, round(min(1.0, total_desc_chars / 220.0) * 6))
        tenure_pts = 2 if (max_years >= 2.0 or total_desc_chars >= 150) else 0
        raw_pts = (
            11
            + (1 if has_header else 0)
            + (1 if has_period else 0)
            + depth_pts
            + tenure_pts
            + min(3, metric_hits)
        )
        pts = min(24, raw_pts)
        strengths.append("Có kinh nghiệm làm việc thực tế được trình bày cụ thể.")
    else:
        extra_roles = min(2, len(experiences) - 2)
        role_desc_pts = 2 if roles_with_desc >= 2 else (1 if roles_with_desc == 1 else 0)
        depth_pts = min(4, round(min(1.0, total_desc_chars / 200.0) * 4))
        raw_pts = 16 + extra_roles + role_desc_pts + depth_pts + min(3, metric_hits)
        pts = min(25, raw_pts)
        strengths.append("Lịch sử làm việc phong phú với nhiều kinh nghiệm thực tế liên quan.")

    if total_desc_chars < 60:
        suggestions.append("Mô tả chi tiết hơn trách nhiệm công việc, công nghệ sử dụng và kết quả đạt được.")

    return pts, metric_hits


def _score_education(
    cv_dict: dict[str, Any],
    strengths: list[str],
    weaknesses: list[str],
    suggestions: list[str],
) -> int:
    education = [
        e
        for e in (cv_dict.get("education") or [])
        if _str_field(e, "institution") or _str_field(e, "degree") or _str_field(e, "field_of_study")
    ]
    if not education:
        weaknesses.append("Thiếu thông tin về học vấn hoặc bằng cấp.")
        suggestions.append("Bổ sung thông tin trường đại học/cao đẳng, chuyên ngành và năm tốt nghiệp.")
        return 0

    has_school = any(_str_field(e, "institution") for e in education)
    has_degree = any(_str_field(e, "degree") or _str_field(e, "field_of_study") for e in education)
    has_year = any(_str_field(e, "graduation_year") for e in education)
    pts = 10 + (2 if has_school else 0) + (2 if has_degree else 0) + (1 if has_year else 0)
    strengths.append("Thông tin học vấn và bằng cấp được trình bày đầy đủ.")
    return min(15, pts)


def _score_projects_and_certs(
    cv_dict: dict[str, Any],
    exp_metric_hits: int,
    strengths: list[str],
    suggestions: list[str],
) -> int:
    projects = [p for p in (cv_dict.get("projects") or []) if _str_field(p, "name") or _str_field(p, "description")]
    certs = [str(c).strip() for c in (cv_dict.get("certificates") or []) if str(c or "").strip()]

    proj_desc_chars = sum(len(_str_field(p, "description")) for p in projects)
    proj_metric_hits = sum(_count_metrics(_str_field(p, "description")) for p in projects)
    has_proj_tech = any(_list_field(p, "technologies") for p in projects)

    proj_pts = 0
    if len(projects) >= 2:
        proj_pts = 7 + min(2, round(min(1.0, proj_desc_chars / 120.0) * 2)) + (1 if has_proj_tech else 0)
        strengths.append("Có các dự án thực tế tiêu biểu minh chứng cho năng lực thực hành.")
    elif len(projects) == 1:
        proj_pts = 4 + min(3, round(min(1.0, proj_desc_chars / 150.0) * 3)) + (1 if has_proj_tech else 0)
        suggestions.append("Mô tả thêm 1-2 dự án tiêu biểu kèm kết quả định lượng đạt được.")
    else:
        suggestions.append("Bổ sung 1-2 dự án nổi bật (công nghệ áp dụng và kết quả) để tăng tính thuyết phục.")

    cert_pts = 0
    if len(certs) >= 2:
        cert_pts = 5
        strengths.append("Có chứng chỉ nghề nghiệp / ngoại ngữ bổ trợ giá trị.")
    elif len(certs) == 1:
        cert_pts = 4
        strengths.append("Có chứng chỉ nghề nghiệp / ngoại ngữ bổ trợ giá trị.")
    else:
        suggestions.append("Cập nhật các chứng chỉ công nghệ hoặc ngoại ngữ (nếu có) để tăng tính cạnh tranh.")

    total_metrics = exp_metric_hits + proj_metric_hits
    if total_metrics >= 1:
        strengths.append("Có số liệu định lượng cụ thể giúp minh chứng rõ tác động công việc.")
    elif cv_dict.get("work_experience") or projects:
        suggestions.append(
            "Bổ sung số liệu định lượng (%, số lượng giao dịch, người dùng, thời gian tối ưu) cho kinh nghiệm/dự án."
        )

    return min(15, proj_pts + cert_pts)


def evaluate_cv_quality(cv_dict: dict[str, Any]) -> CvQualityEvaluation:
    """
    Compute explainable, continuous structural and depth score (0-100) for a CV.

    Scoring rubric (continuous curves replacing rigid step buckets):
    - Contact information completeness: up to 15 pts
    - Career summary depth & clarity: up to 10 pts
    - Skills & project technologies curve: up to 20 pts
    - Work experience history, detail & quantified impact: up to 25 pts
    - Educational qualifications completeness: up to 15 pts
    - Projects detail & certifications: up to 15 pts
    """
    strengths: list[str] = []
    weaknesses: list[str] = []
    suggestions: list[str] = []

    contact_pts = _score_contact(cv_dict, strengths, weaknesses, suggestions)
    summary_pts = _score_summary(cv_dict, strengths, weaknesses, suggestions)
    skills_pts = _score_skills(cv_dict, strengths, weaknesses, suggestions)
    exp_pts, exp_metric_hits = _score_experience(cv_dict, strengths, weaknesses, suggestions)
    edu_pts = _score_education(cv_dict, strengths, weaknesses, suggestions)
    proj_cert_pts = _score_projects_and_certs(cv_dict, exp_metric_hits, strengths, suggestions)

    final_score = max(0, min(100, contact_pts + summary_pts + skills_pts + exp_pts + edu_pts + proj_cert_pts))
    missing_skills = _suggest_missing_skills(cv_dict)

    return CvQualityEvaluation(
        cv_score=final_score,
        strengths=strengths,
        weaknesses=weaknesses,
        improvement_suggestions=suggestions,
        missing_skills=missing_skills,
    )
