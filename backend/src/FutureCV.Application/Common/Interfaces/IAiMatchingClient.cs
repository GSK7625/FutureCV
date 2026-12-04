using FutureCV.Application.Common.Models;
using FutureCV.Application.Features.AiMatching.DTOs;

namespace FutureCV.Application.Common.Interfaces;

/// <summary>
/// Application port for invoking the Python AI Matching Engine.
/// Provides stateless, inspectable Candidate–Job compatibility evaluation.
/// </summary>
public interface IAiMatchingClient
{
    Task<ServiceResult<AiMatchResultDto>> MatchAsync(
        AiMatchRequest request,
        string? correlationId = null,
        CancellationToken cancellationToken = default);

    Task<ServiceResult<AiCandidateRankResponse>> RankCandidatesAsync(
        AiCandidateRankRequest request,
        string? correlationId = null,
        CancellationToken cancellationToken = default);

    Task<ServiceResult<AiJobRecommendResponse>> RecommendJobsAsync(
        AiJobRecommendRequest request,
        string? correlationId = null,
        CancellationToken cancellationToken = default)
        => Task.FromResult(ServiceResult.Failure<AiJobRecommendResponse>(
            "Job recommendation endpoint is not implemented by this client.",
            ServiceErrorType.Infrastructure));

    Task<ServiceResult<AiMatchingConfigDto>> GetMatchingConfigAsync(
        string? correlationId = null,
        CancellationToken cancellationToken = default)
        => Task.FromResult(ServiceResult.Failure<AiMatchingConfigDto>(
            "Matching configuration endpoint is not implemented by this client.",
            ServiceErrorType.Infrastructure));
}

