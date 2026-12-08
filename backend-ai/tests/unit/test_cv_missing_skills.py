"""Unit and endpoint tests for missing_skills suggestions in AI CV Analyzer."""

from typing import TypeVar

from fastapi.testclient import TestClient
from pydantic import BaseModel
import pytest

from app.api.deps import verify_internal_api_key
from app.application.cv_analyzer import CvAnalyzerService, CvQualitativeFeedback
from app.contracts.cv import StructuredCv
from app.domain.cv.scoring import evaluate_cv_quality
from app.infrastructure.documents.pdf_parser import PyMuPdfDocumentParser
from app.infrastructure.llm.providers.mock_provider import MockLlmProvider
from app.main import app

T = TypeVar("T", bound=BaseModel)


class CustomFeedbackLlm(MockLlmProvider):
    """Test LLM returning controlled qualitative feedback or failing on Stage 3."""

    def __init__(self, feedback: CvQualitativeFeedback | None = None, fail_feedback: bool = False) -> None:
        self._feedback = feedback
        self._fail_feedback = fail_feedback

    async def generate_structured(
        self,
        prompt: str,
        response_model: type[T],
        system_prompt: str | None = None,
        temperature: float = 0.1,
    ) -> T:
        if response_model.__name__ == "CvQualitativeFeedback":
            if self._fail_feedback:
                raise RuntimeError("Stage 3 LLM unavailable")
            if self._feedback is not None:
                return response_model.model_validate(self._feedback.model_dump())
        return await super().generate_structured(prompt, response_model, system_prompt, temperature)


def test_deterministic_missing_skills_are_domain_relevant_and_alias_aware():
    """Verify evaluate_cv_quality suggests track-relevant skills and excludes aliases already in CV."""
    frontend_cv = {
        "career_summary": "Frontend Developer building modern web apps",
        "skills": ["ReactJS", "JS", "TypeScript"],
    }
    res = evaluate_cv_quality(frontend_cv)
    lowered = {s.lower() for s in res.missing_skills}
    assert len(res.missing_skills) > 0
    assert "react" not in lowered
    assert "reactjs" not in lowered
    assert "typescript" not in lowered
    assert "javascript" not in lowered
    assert "next.js" in lowered or "unit testing" in lowered


@pytest.mark.asyncio
async def test_cv_analyzer_filters_existing_skills_and_falls_back_on_llm_failure():
    """Verify CvAnalyzerService strips skills already in CV (even aliases) and falls back cleanly."""
    parser = PyMuPdfDocumentParser()
    cv_text = "Nguyen Van A\nEmail: a@example.com\nSKILLS\nReactJS, Docker, JavaScript, TypeScript"

    llm_with_dup = CustomFeedbackLlm(
        feedback=CvQualitativeFeedback(
            strengths=["Có kinh nghiệm ReactJS"],
            weaknesses=["Thiếu thông tin testing"],
            improvement_suggestions=["Thêm Unit Testing"],
            missing_skills=["React", "docker", "Next.js", "Unit Testing"],
        )
    )
    service = CvAnalyzerService(parser=parser, llm=llm_with_dup)
    resp = await service.analyze_text(cv_text)

    assert "React" not in resp.missing_skills
    assert "docker" not in [s.lower() for s in resp.missing_skills]
    assert "Next.js" in resp.missing_skills
    assert "Unit Testing" in resp.missing_skills
    assert len(resp.missing_skills) <= 6

    # When Stage 3 LLM fails, deterministic missing_skills still populate
    failing_llm = CustomFeedbackLlm(fail_feedback=True)
    fallback_service = CvAnalyzerService(parser=parser, llm=failing_llm)
    fallback_resp = await fallback_service.analyze_text(cv_text)

    assert len(fallback_resp.missing_skills) > 0
    assert "docker" not in [s.lower() for s in fallback_resp.missing_skills]
    assert "react" not in [s.lower() for s in fallback_resp.missing_skills]


def test_analyze_text_endpoint_returns_missing_skills():
    """Verify POST /api/v1/cv/analyze-text exposes missing_skills list in response JSON."""
    app.dependency_overrides[verify_internal_api_key] = lambda: None
    try:
        client = TestClient(app)
        resp = client.post(
            "/api/v1/cv/analyze-text",
            json={"raw_text": "Nguyen Van B\nEmail: b@example.com\nSKILLS\nReact, TypeScript"},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert "missing_skills" in body
        assert isinstance(body["missing_skills"], list)
        assert len(body["missing_skills"]) > 0
    finally:
        app.dependency_overrides.pop(verify_internal_api_key, None)


def test_structured_cv_import_sanity():
    """Ensure test module uses valid StructuredCv model."""
    cv = StructuredCv(full_name="Test", skills=["Python"])
    assert cv.skills == ["Python"]
