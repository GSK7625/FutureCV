"""Unit and endpoint tests for batch AI job recommendation (1 CV vs N Jobs)."""

from fastapi.testclient import TestClient
from pydantic import ValidationError
import pytest

from app.api.deps import verify_internal_api_key
from app.application.matching_service import MatchingService
from app.application.ranking_service import CANDIDATE_EMBEDDING_BATCH_SIZE, RankingService
from app.contracts.cv import StructuredCv
from app.contracts.job import StructuredJob
from app.contracts.matching import JobRecommendItem, JobRecommendRequest
from app.infrastructure.llm.providers.mock_provider import MockLlmProvider
from app.main import app
from app.ports.embeddings import EmbeddingPort


class SpyEmbeddingProvider(EmbeddingPort):
    """Spy embedding provider recording batch sizes and invocation counts."""

    def __init__(self, vector_dim: int = 4) -> None:
        self.vector_dim = vector_dim
        self.calls: list[list[str]] = []

    @property
    def provider_name(self) -> str:
        return "spy-embed"

    @property
    def model_name(self) -> str:
        return "spy-embed-v1"

    async def embed_texts(self, texts: list[str]) -> list[list[float]]:
        self.calls.append(list(texts))
        return [[1.0] * self.vector_dim for _ in texts]

    async def aclose(self) -> None:
        return


@pytest.mark.asyncio
async def test_recommend_jobs_sorts_descending_and_zero_llm_calls():
    """Verify jobs are ranked descending by match score with 1-based rank and zero LLM calls."""
    llm = MockLlmProvider()
    matching_service = MatchingService(llm=llm)
    ranking_service = RankingService(matching_service=matching_service)

    cv = StructuredCv(
        full_name="Nguyễn Văn Dev",
        skills=["React", "TypeScript", "JavaScript", "Docker"],
        work_experience=[{"job_title": "Frontend Developer", "years_of_experience": 3.0}],
    )

    job_high = StructuredJob(
        title="Senior Frontend Developer",
        required_skills=["React", "TypeScript", "JavaScript"],
        minimum_experience_years=2.0,
    )
    job_mid = StructuredJob(
        title="Fullstack Developer",
        required_skills=["React", "Node.js", "PostgreSQL"],
        minimum_experience_years=2.0,
    )
    job_low = StructuredJob(
        title="Accounting Specialist",
        required_skills=["Excel", "SAP", "CPA"],
        minimum_experience_years=3.0,
    )

    req = JobRecommendRequest(
        cv=cv,
        jobs=[
            JobRecommendItem(job_id="job-low", job=job_low),
            JobRecommendItem(job_id="job-high", job=job_high),
            JobRecommendItem(job_id="job-mid", job=job_mid),
        ],
    )

    response = await ranking_service.recommend_jobs(req)

    assert response.total_evaluated == 3
    assert [item.job_id for item in response.recommended_jobs] == ["job-high", "job-mid", "job-low"]
    assert [item.rank for item in response.recommended_jobs] == [1, 2, 3]
    scores = [item.match_result.match_score for item in response.recommended_jobs]
    assert scores == sorted(scores, reverse=True)
    assert response.meta.llm_invoked is False
    assert response.meta.explanation_mode == "deterministic"


def test_job_recommend_request_rejects_duplicates_and_empty_jobs():
    """Verify duplicate job_id and empty jobs list are rejected by Pydantic validators."""
    cv = StructuredCv(full_name="Candidate", skills=["Python"])
    job = StructuredJob(title="Backend Developer", required_skills=["Python"])

    with pytest.raises(ValidationError):
        JobRecommendRequest(cv=cv, jobs=[])

    with pytest.raises(ValidationError, match="Duplicate job_id"):
        JobRecommendRequest(
            cv=cv,
            jobs=[
                JobRecommendItem(job_id="same-id", job=job),
                JobRecommendItem(job_id="same-id", job=job),
            ],
        )


@pytest.mark.asyncio
async def test_recommend_jobs_embeds_cv_once_and_chunks_jobs():
    """Verify v1 semantic mode embeds candidate CV once and jobs in bounded batches."""
    llm = MockLlmProvider()
    spy_emb = SpyEmbeddingProvider()
    matching_service = MatchingService(
        llm=llm,
        embedding_provider=spy_emb,
        matching_algorithm="matching-v1-experimental",
        semantic_mode="integrated",
    )
    ranking_service = RankingService(matching_service=matching_service)

    cv = StructuredCv(full_name="Candidate", skills=["Python", "FastAPI"])
    job_count = CANDIDATE_EMBEDDING_BATCH_SIZE + 5
    jobs = [
        JobRecommendItem(
            job_id=f"job-{i}",
            job=StructuredJob(title=f"Engineer {i}", required_skills=["Python"]),
        )
        for i in range(job_count)
    ]

    req = JobRecommendRequest(cv=cv, jobs=jobs)
    response = await ranking_service.recommend_jobs(req)

    assert response.total_evaluated == job_count
    assert response.meta.semantic_available is True
    # Call 0: CV embedded once (len == 1)
    assert len(spy_emb.calls[0]) == 1
    # Remaining calls: jobs embedded in chunks <= CANDIDATE_EMBEDDING_BATCH_SIZE
    job_chunk_sizes = [len(call) for call in spy_emb.calls[1:]]
    assert job_chunk_sizes == [CANDIDATE_EMBEDDING_BATCH_SIZE, 5]


def test_recommend_jobs_endpoint_success_and_duplicate_422():
    """Verify POST /api/v1/jobs/recommend returns 200 on valid request and 422 on duplicate job_id."""
    app.dependency_overrides[verify_internal_api_key] = lambda: None
    try:
        client = TestClient(app)
        payload = {
            "cv": {
                "full_name": "Candidate A",
                "skills": ["React", "TypeScript"],
                "work_experience": [{"job_title": "Frontend Dev", "years_of_experience": 2.0}],
            },
            "jobs": [
                {"job_id": "j1", "job": {"title": "React Dev", "required_skills": ["React", "TypeScript"]}},
                {"job_id": "j2", "job": {"title": "Java Dev", "required_skills": ["Java", "Spring"]}},
            ],
        }
        resp = client.post("/api/v1/jobs/recommend", json=payload)
        assert resp.status_code == 200
        body = resp.json()
        assert body["total_evaluated"] == 2
        assert body["recommended_jobs"][0]["job_id"] == "j1"
        assert body["recommended_jobs"][0]["rank"] == 1
        assert body["meta"]["llm_invoked"] is False

        dup_payload = {
            "cv": {"full_name": "Candidate A", "skills": ["React"]},
            "jobs": [
                {"job_id": "dup", "job": {"title": "Job 1", "required_skills": ["React"]}},
                {"job_id": "dup", "job": {"title": "Job 2", "required_skills": ["React"]}},
            ],
        }
        dup_resp = client.post("/api/v1/jobs/recommend", json=dup_payload)
        assert dup_resp.status_code == 422
    finally:
        app.dependency_overrides.pop(verify_internal_api_key, None)
