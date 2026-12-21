"""Endpoints for Job Matching and Candidate Ranking."""

import hashlib
import json
from typing import Literal

from fastapi import APIRouter, Depends, status

from app.api.deps import get_matching_service, get_ranking_service, verify_internal_api_key
from app.application.matching_service import MatchingService
from app.application.ranking_service import RankingService
from app.contracts.matching import (
    MATCH_RESULT_CONTRACT_VERSION,
    CandidateRankRequest,
    CandidateRankResponse,
    JobRecommendRequest,
    JobRecommendResponse,
    MatchingConfigResponse,
    MatchRequest,
    MatchResult,
)
from app.domain.matching.scoring import (
    EDUCATION_WEIGHT,
    EXPERIENCE_WEIGHT,
    SKILL_WEIGHT,
    V1_EDUCATION_WEIGHT,
    V1_EXPERIENCE_WEIGHT,
    V1_PROJECT_WEIGHT,
    V1_SEMANTIC_WEIGHT,
    V1_SKILL_WEIGHT,
)

SemanticModeLiteral = Literal["disabled", "advisory", "integrated"]

router = APIRouter(
    tags=["Matching Engine"],
    dependencies=[Depends(verify_internal_api_key)],
)


def _normalize_semantic_mode(mode: str) -> SemanticModeLiteral:
    if mode == "disabled":
        return "disabled"
    if mode == "integrated":
        return "integrated"
    return "advisory"


def _compute_scoring_config_version(service: MatchingService) -> str:
    """Build a compact deterministic fingerprint of active matching scoring configuration."""
    use_embeddings = service.should_compute_embeddings(for_ranking=False) and service.embedding_provider is not None
    embedding_provider = service.embedding_provider
    payload = {
        "contract_version": MATCH_RESULT_CONTRACT_VERSION,
        "effective_algorithm": service.effective_scoring_algorithm,
        "configured_algorithm": service.algorithm_variant,
        "semantic_mode": service.semantic_mode,
        "embedding_provider": embedding_provider.provider_name if use_embeddings and embedding_provider else None,
        "embedding_model": embedding_provider.model_name if use_embeddings and embedding_provider else None,
        "standard_weights": [SKILL_WEIGHT, EXPERIENCE_WEIGHT, EDUCATION_WEIGHT],
        "semantic_weights": [
            V1_SKILL_WEIGHT,
            V1_EXPERIENCE_WEIGHT,
            V1_EDUCATION_WEIGHT,
            V1_PROJECT_WEIGHT,
            V1_SEMANTIC_WEIGHT,
        ],
    }
    serialized = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
    return hashlib.sha256(serialized).hexdigest()[:16]


@router.get(
    "/matching/config",
    response_model=MatchingConfigResponse,
    status_code=status.HTTP_200_OK,
    summary="Return active matching scoring configuration fingerprint",
)
async def get_matching_config(
    service: MatchingService = Depends(get_matching_service),
) -> MatchingConfigResponse:
    """Expose active scoring algorithm, semantic mode, and config hash for downstream cache invalidation."""
    return MatchingConfigResponse(
        algorithm_version=service.effective_scoring_algorithm,
        algorithm_variant=service.algorithm_variant,
        semantic_mode=_normalize_semantic_mode(service.semantic_mode),
        scoring_config_version=_compute_scoring_config_version(service),
    )


@router.post(
    "/job/match",
    response_model=MatchResult,
    status_code=status.HTTP_200_OK,
    summary="Match a single structured CV against a Job Description",
)
async def match_cv_to_job(
    req: MatchRequest,
    service: MatchingService = Depends(get_matching_service),
) -> MatchResult:
    """
    Evaluate compatibility between a candidate CV and a job description.
    Uses inspectable multi-criteria scoring (skills, experience, education).
    """
    return await service.match(
        cv=req.cv,
        job=req.job,
        generate_explanation=req.generate_explanation,
        cv_source=req.cv_source,
        cv_pages=req.cv_pages,
    )


@router.post(
    "/candidates/rank",
    response_model=CandidateRankResponse,
    status_code=status.HTTP_200_OK,
    summary="Rank multiple candidates for a single Job using the shared Matching Engine",
)
async def rank_candidates(
    req: CandidateRankRequest,
    service: RankingService = Depends(get_ranking_service),
) -> CandidateRankResponse:
    """
    Rank a pool of candidates against a job posting.
    Reuses the single Matching Engine under bounded concurrency, sorted descending by match score.
    """
    return await service.rank_candidates(req)


@router.post(
    "/jobs/recommend",
    response_model=JobRecommendResponse,
    status_code=status.HTTP_200_OK,
    summary="Recommend and rank multiple Jobs for a single CV using the shared Matching Engine",
)
async def recommend_jobs(
    req: JobRecommendRequest,
    service: RankingService = Depends(get_ranking_service),
) -> JobRecommendResponse:
    """
    Evaluate and rank a pool of job postings for a single candidate CV.
    Reuses the single Matching Engine under bounded concurrency, sorted descending by match score.
    """
    return await service.recommend_jobs(req)
