"""Ranking application service reusing MatchingService with bounded concurrency."""

import asyncio
import time

from app.application.matching_service import MatchingService
from app.application.semantic_representation import (
    build_cv_semantic_text,
    build_job_semantic_text,
)
from app.contracts.common import ResponseMeta
from app.contracts.matching import (
    MATCH_RESULT_CONTRACT_VERSION,
    CandidateItem,
    CandidateRankRequest,
    CandidateRankResponse,
    JobRecommendItem,
    JobRecommendRequest,
    JobRecommendResponse,
    MatchResult,
    RankedCandidateItem,
    RecommendedJobItem,
)
from app.core.exceptions import ProviderError
from app.observability.logging import correlation_id_ctx, get_logger

logger = get_logger(__name__)

# Maximum batch size when chunking candidate CV embedding requests
CANDIDATE_EMBEDDING_BATCH_SIZE = 20


class RankingService:
    """Orchestrates candidate ranking by reusing MatchingService with bounded concurrency."""

    def __init__(self, matching_service: MatchingService, concurrency_limit: int = 5) -> None:
        self.matching_service = matching_service
        self.semaphore = asyncio.Semaphore(concurrency_limit)

    async def _match_single_candidate(
        self,
        candidate: CandidateItem,
        req: CandidateRankRequest,
        precomputed_job_embedding: list[float] | None = None,
        precomputed_cv_embedding: list[float] | None = None,
        compute_semantic: bool | None = None,
    ) -> tuple[str, MatchResult]:
        """Evaluate a single candidate against the job posting under concurrency semaphore."""
        async with self.semaphore:
            # Candidate Ranking disables LLM explanation (generate_explanation=False) to ensure zero LLM calls
            result = await self.matching_service.match(
                cv=candidate.cv,
                job=req.job,
                generate_explanation=False,
                precomputed_job_embedding=precomputed_job_embedding,
                precomputed_cv_embedding=precomputed_cv_embedding,
                compute_semantic=compute_semantic,
                cv_source=candidate.cv_source,
                cv_pages=candidate.cv_pages,
            )
            return candidate.candidate_id, result

    async def _precompute_batch_embeddings(
        self,
        req: CandidateRankRequest,
    ) -> tuple[list[float] | None, list[list[float]] | None, bool]:
        """
        Precompute job and candidate embeddings for hybrid ranking modes.

        Embeds the target job once per request and chunks candidate CVs in bounded batches.
        In advisory semantic mode, failures degrade cleanly without falling back to per-candidate calls.
        """
        embedding_provider = self.matching_service.embedding_provider
        if embedding_provider is None:
            return None, None, False

        try:
            # Invariant: Job semantic representation is embedded once per request
            job_text = build_job_semantic_text(req.job)
            job_vectors = await embedding_provider.embed_texts([job_text])
            if len(job_vectors) != 1:
                raise ProviderError(
                    f"Embedding provider returned {len(job_vectors)} vectors for 1 requested job text",
                    provider=embedding_provider.provider_name,
                )
            job_embedding = job_vectors[0]

            # Embed candidate CVs in bounded chunks to respect provider request limits
            cv_texts = [build_cv_semantic_text(c.cv) for c in req.candidates]
            cv_embeddings: list[list[float]] = []
            for i in range(0, len(cv_texts), CANDIDATE_EMBEDDING_BATCH_SIZE):
                chunk = cv_texts[i : i + CANDIDATE_EMBEDDING_BATCH_SIZE]
                chunk_vectors = await embedding_provider.embed_texts(chunk)
                if len(chunk_vectors) != len(chunk):
                    raise ProviderError(
                        f"Embedding provider returned {len(chunk_vectors)} vectors for "
                        f"{len(chunk)} requested candidate texts",
                        provider=embedding_provider.provider_name,
                    )
                cv_embeddings.extend(chunk_vectors)

            return job_embedding, cv_embeddings, True
        except Exception as exc:
            if self.matching_service.semantic_mode == "advisory":
                logger.warning(
                    "Advisory ranking embedding precompute failed (%s: %s). "
                    "Degrading safely to deterministic scoring without per-candidate retries.",
                    exc.__class__.__name__,
                    exc,
                )
                return None, None, False
            raise

    async def rank_candidates(self, req: CandidateRankRequest) -> CandidateRankResponse:
        """
        Rank candidates for a given job posting:
        1. Hybrid semantic modes (integrated or advisory):
           - Embeds the target Job semantic text once per ranking request.
           - Embeds Candidate CV semantic texts in bounded batches (preserving candidate order).
           - Never re-embeds per candidate or degrades into per-candidate embedding retries.
        2. Deterministic baseline or semantic-disabled mode:
           - Makes zero embedding calls.
        3. Evaluates all candidates with generate_explanation=False (zero LLM calls).
        4. Sorts results descending by match_score and attaches authoritative scoring provenance.
        """
        start_time = time.perf_counter()
        correlation_id = correlation_id_ctx.get()

        if (
            self.matching_service.is_v1_active
            and self.matching_service.semantic_mode == "integrated"
            and self.matching_service.embedding_provider is None
        ):
            raise ProviderError(
                "Embedding provider is required for hybrid semantic integrated mode",
                provider="unconfigured",
            )

        job_embedding: list[float] | None = None
        cv_embeddings: list[list[float]] | None = None
        precompute_succeeded = False

        if self.matching_service.should_compute_embeddings(for_ranking=True):
            job_embedding, cv_embeddings, precompute_succeeded = await self._precompute_batch_embeddings(req)

        # Evaluate all candidates concurrently under semaphore
        tasks = [
            self._match_single_candidate(
                candidate=c,
                req=req,
                precomputed_job_embedding=job_embedding,
                precomputed_cv_embedding=cv_embeddings[idx] if cv_embeddings else None,
                compute_semantic=precompute_succeeded,
            )
            for idx, c in enumerate(req.candidates)
        ]
        evaluated = await asyncio.gather(*tasks)

        # Sort descending by match_score
        sorted_results = sorted(evaluated, key=lambda item: item[1].match_score, reverse=True)

        ranked_items: list[RankedCandidateItem] = []
        for index, (candidate_id, match_res) in enumerate(sorted_results, start=1):
            ranked_items.append(
                RankedCandidateItem(
                    rank=index,
                    candidate_id=candidate_id,
                    match_result=match_res,
                )
            )

        elapsed_ms = (time.perf_counter() - start_time) * 1000.0
        effective_algo = self.matching_service.effective_scoring_algorithm
        emb_prov = self.matching_service.embedding_provider
        semantic_mode_val = (
            self.matching_service.semantic_mode
            if (self.matching_service.is_v1_active and self.matching_service.semantic_mode != "disabled")
            else None
        )

        logger.info(
            "Ranked %d candidates for job '%s' (algorithm=%s, semantic_available=%s, llm=False, elapsed=%.2fms)",
            len(ranked_items),
            req.job.title,
            effective_algo,
            precompute_succeeded,
            elapsed_ms,
        )

        meta = ResponseMeta(
            contract_version=MATCH_RESULT_CONTRACT_VERSION,
            algorithm_version=effective_algo,
            algorithm_variant=effective_algo,
            schema_version="1.0.0",
            prompt_version="deterministic",
            provider=self.matching_service.llm.provider_name,
            model=self.matching_service.llm.model_name,
            embedding_provider=emb_prov.provider_name if precompute_succeeded and emb_prov else None,
            embedding_model=emb_prov.model_name if precompute_succeeded and emb_prov else None,
            semantic_mode=semantic_mode_val,
            semantic_available=precompute_succeeded,
            llm_invoked=False,
            explanation_mode="deterministic",
            processing_time_ms=round(elapsed_ms, 2),
            correlation_id=correlation_id,
        )

        return CandidateRankResponse(
            job_title=req.job.title,
            total_evaluated=len(ranked_items),
            ranked_candidates=ranked_items,
            meta=meta,
        )

    async def _match_single_job(
        self,
        job_item: JobRecommendItem,
        req: JobRecommendRequest,
        precomputed_cv_embedding: list[float] | None = None,
        precomputed_job_embedding: list[float] | None = None,
        compute_semantic: bool | None = None,
    ) -> tuple[str, MatchResult]:
        """Evaluate a single job posting against the candidate CV under concurrency semaphore."""
        async with self.semaphore:
            # Batch job recommendation disables LLM explanation (generate_explanation=False) for zero LLM calls
            result = await self.matching_service.match(
                cv=req.cv,
                job=job_item.job,
                generate_explanation=False,
                precomputed_job_embedding=precomputed_job_embedding,
                precomputed_cv_embedding=precomputed_cv_embedding,
                compute_semantic=compute_semantic,
                cv_source=req.cv_source,
                cv_pages=req.cv_pages,
            )
            return job_item.job_id, result

    async def _precompute_job_batch_embeddings(
        self,
        req: JobRecommendRequest,
    ) -> tuple[list[float] | None, list[list[float]] | None, bool]:
        """
        Precompute CV and job embeddings for hybrid batch job recommendation modes.

        Embeds the candidate CV once per request and chunks job postings in bounded batches.
        In advisory semantic mode, failures degrade cleanly without falling back to per-job calls.
        """
        embedding_provider = self.matching_service.embedding_provider
        if embedding_provider is None:
            return None, None, False

        try:
            # Invariant: CV semantic representation is embedded once per request
            cv_text = build_cv_semantic_text(req.cv)
            cv_vectors = await embedding_provider.embed_texts([cv_text])
            if len(cv_vectors) != 1:
                raise ProviderError(
                    f"Embedding provider returned {len(cv_vectors)} vectors for 1 requested CV text",
                    provider=embedding_provider.provider_name,
                )
            cv_embedding = cv_vectors[0]

            # Embed jobs in bounded chunks to respect provider request limits
            job_texts = [build_job_semantic_text(item.job) for item in req.jobs]
            job_embeddings: list[list[float]] = []
            for i in range(0, len(job_texts), CANDIDATE_EMBEDDING_BATCH_SIZE):
                chunk = job_texts[i : i + CANDIDATE_EMBEDDING_BATCH_SIZE]
                chunk_vectors = await embedding_provider.embed_texts(chunk)
                if len(chunk_vectors) != len(chunk):
                    raise ProviderError(
                        f"Embedding provider returned {len(chunk_vectors)} vectors for "
                        f"{len(chunk)} requested job texts",
                        provider=embedding_provider.provider_name,
                    )
                job_embeddings.extend(chunk_vectors)

            return cv_embedding, job_embeddings, True
        except Exception as exc:
            if self.matching_service.semantic_mode == "advisory":
                logger.warning(
                    "Advisory job recommendation embedding precompute failed (%s: %s). "
                    "Degrading safely to deterministic scoring without per-job retries.",
                    exc.__class__.__name__,
                    exc,
                )
                return None, None, False
            raise

    async def recommend_jobs(self, req: JobRecommendRequest) -> JobRecommendResponse:
        """
        Recommend and rank multiple job postings for a single candidate CV:
        1. Hybrid semantic modes (integrated or advisory):
           - Embeds the candidate CV semantic text once per recommendation request.
           - Embeds Job semantic texts in bounded batches (preserving job order).
        2. Deterministic baseline or semantic-disabled mode:
           - Makes zero embedding calls.
        3. Evaluates all jobs with generate_explanation=False (zero LLM calls).
        4. Sorts results descending by match_score and attaches authoritative scoring provenance.
        """
        start_time = time.perf_counter()
        correlation_id = correlation_id_ctx.get()

        if (
            self.matching_service.is_v1_active
            and self.matching_service.semantic_mode == "integrated"
            and self.matching_service.embedding_provider is None
        ):
            raise ProviderError(
                "Embedding provider is required for hybrid semantic integrated mode",
                provider="unconfigured",
            )

        cv_embedding: list[float] | None = None
        job_embeddings: list[list[float]] | None = None
        precompute_succeeded = False

        if self.matching_service.should_compute_embeddings(for_ranking=True):
            cv_embedding, job_embeddings, precompute_succeeded = await self._precompute_job_batch_embeddings(req)

        tasks = [
            self._match_single_job(
                job_item=item,
                req=req,
                precomputed_cv_embedding=cv_embedding,
                precomputed_job_embedding=job_embeddings[idx] if job_embeddings else None,
                compute_semantic=precompute_succeeded,
            )
            for idx, item in enumerate(req.jobs)
        ]
        evaluated = await asyncio.gather(*tasks)

        sorted_results = sorted(evaluated, key=lambda item: item[1].match_score, reverse=True)

        recommended_items: list[RecommendedJobItem] = []
        for index, (job_id, match_res) in enumerate(sorted_results, start=1):
            recommended_items.append(
                RecommendedJobItem(
                    rank=index,
                    job_id=job_id,
                    match_result=match_res,
                )
            )

        elapsed_ms = (time.perf_counter() - start_time) * 1000.0
        effective_algo = self.matching_service.effective_scoring_algorithm
        emb_prov = self.matching_service.embedding_provider
        semantic_mode_val = (
            self.matching_service.semantic_mode
            if (self.matching_service.is_v1_active and self.matching_service.semantic_mode != "disabled")
            else None
        )

        logger.info(
            "Recommended %d jobs for CV (algorithm=%s, semantic_available=%s, llm=False, elapsed=%.2fms)",
            len(recommended_items),
            effective_algo,
            precompute_succeeded,
            elapsed_ms,
        )

        meta = ResponseMeta(
            contract_version=MATCH_RESULT_CONTRACT_VERSION,
            algorithm_version=effective_algo,
            algorithm_variant=effective_algo,
            schema_version="1.0.0",
            prompt_version="deterministic",
            provider=self.matching_service.llm.provider_name,
            model=self.matching_service.llm.model_name,
            embedding_provider=emb_prov.provider_name if precompute_succeeded and emb_prov else None,
            embedding_model=emb_prov.model_name if precompute_succeeded and emb_prov else None,
            semantic_mode=semantic_mode_val,
            semantic_available=precompute_succeeded,
            llm_invoked=False,
            explanation_mode="deterministic",
            processing_time_ms=round(elapsed_ms, 2),
            correlation_id=correlation_id,
        )

        return JobRecommendResponse(
            total_evaluated=len(recommended_items),
            recommended_jobs=recommended_items,
            meta=meta,
        )
