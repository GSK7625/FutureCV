using System.Text.Json;
using FutureCV.Application.Common.Interfaces;
using FutureCV.Application.Common.Models;
using FutureCV.Application.Features.AiMatching.DTOs;
using FutureCV.Application.Features.Candidate.DTOs;
using FutureCV.Application.Features.JobApplication.DTOs;
using FutureCV.Application.Features.JobApplication.Services;
using FutureCV.Domain.Entities;
using FutureCV.Domain.Enums;
using FutureCV.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace FutureCV.Domain.Tests.IntegrationTests;

public class JobRecommendationIntegrationTests
{
    private sealed class TestAiMatchingClient : IAiMatchingClient
    {
        public int RecommendCallCount { get; private set; }
        public AiJobRecommendRequest? LastRecommendRequest { get; private set; }
        public Func<AiJobRecommendRequest, Task<ServiceResult<AiJobRecommendResponse>>>? RecommendHandler { get; set; }

        public Task<ServiceResult<AiMatchResultDto>> MatchAsync(
            AiMatchRequest request,
            string? correlationId = null,
            CancellationToken cancellationToken = default)
            => Task.FromResult(ServiceResult.Failure<AiMatchResultDto>("Not used", ServiceErrorType.Infrastructure));

        public Task<ServiceResult<AiCandidateRankResponse>> RankCandidatesAsync(
            AiCandidateRankRequest request,
            string? correlationId = null,
            CancellationToken cancellationToken = default)
            => Task.FromResult(ServiceResult.Failure<AiCandidateRankResponse>("Not used", ServiceErrorType.Infrastructure));

        public async Task<ServiceResult<AiJobRecommendResponse>> RecommendJobsAsync(
            AiJobRecommendRequest request,
            string? correlationId = null,
            CancellationToken cancellationToken = default)
        {
            RecommendCallCount++;
            LastRecommendRequest = request;

            if (RecommendHandler != null)
            {
                return await RecommendHandler(request);
            }

            var items = request.Jobs
                .Select((j, idx) => new AiRecommendedJobItemDto(
                    Rank: idx + 1,
                    JobId: j.JobId,
                    MatchResult: new AiMatchResultDto(
                        MatchScore: j.Job.Title.Contains("React", StringComparison.OrdinalIgnoreCase) ? 91 : 42,
                        MatchedSkills: j.Job.Title.Contains("React", StringComparison.OrdinalIgnoreCase) ? ["React", "TypeScript"] : [],
                        MissingSkills: j.Job.Title.Contains("React", StringComparison.OrdinalIgnoreCase) ? ["Docker"] : ["Java"],
                        MatchExplanation: j.Job.Title.Contains("React", StringComparison.OrdinalIgnoreCase)
                            ? "Phù hợp cao với kỹ năng React và TypeScript."
                            : "Độ phù hợp thấp do thiếu kỹ năng cốt lõi."
                    )))
                .ToList();

            return ServiceResult.Success(new AiJobRecommendResponse(
                TotalEvaluated: items.Count,
                RecommendedJobs: items
            ));
        }
    }

    private sealed class TestIdentityService : IIdentityService
    {
        public Task<string?> GetUserEmailAsync(Guid userId, CancellationToken cancellationToken = default)
            => Task.FromResult<string?>("cand@example.com");

        public Task<IReadOnlyDictionary<Guid, string?>> GetUserEmailsAsync(IEnumerable<Guid> userIds, CancellationToken cancellationToken = default)
            => Task.FromResult<IReadOnlyDictionary<Guid, string?>>(
                userIds.Where(id => id != Guid.Empty).Distinct().ToDictionary(id => id, _ => (string?)"cand@example.com"));

        public Task<PagedResult<IdentityUserInfo>> GetUsersAsync(
            FutureCV.Application.Features.Admin.DTOs.UserQueryFilter filter, CancellationToken cancellationToken = default)
            => Task.FromResult(new PagedResult<IdentityUserInfo>([], 0, 1, 10));

        public Task<ServiceResult<bool>> LockUserAsync(Guid targetUserId, CancellationToken cancellationToken = default)
            => Task.FromResult(ServiceResult.Success(true));

        public Task<ServiceResult<bool>> UnlockUserAsync(Guid targetUserId, CancellationToken cancellationToken = default)
            => Task.FromResult(ServiceResult.Success(true));

        public Task<FutureCV.Application.Features.Admin.DTOs.AdminUserStatsDto> GetUserStatsAsync(CancellationToken cancellationToken = default)
            => Task.FromResult(new FutureCV.Application.Features.Admin.DTOs.AdminUserStatsDto(0, 0, 0, 0, 0));
    }

    private static ApplicationDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: $"FutureCv_JobRecommend_{Guid.NewGuid()}")
            .Options;
        return new ApplicationDbContext(options);
    }

    private static async Task<(Guid UserId, Guid PrimaryCvId, Guid HanoiId, Guid HcmId)> SeedAsync(
        ApplicationDbContext context,
        bool includeParsedCv = true)
    {
        var userId = Guid.NewGuid();
        var hanoi = new Location { Id = Guid.NewGuid(), Name = "Hà Nội" };
        var hcm = new Location { Id = Guid.NewGuid(), Name = "TP. HCM" };
        var company = new Company { Id = Guid.NewGuid(), Name = "Tech Corp", TaxCode = "TAX123" };
        var empType = new EmploymentType { Id = Guid.NewGuid(), Name = "Full-time" };
        var skillReact = new Skill { Id = Guid.NewGuid(), Name = "React" };

        var candidate = new Candidate
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            FullName = "Nguyen Van Secret",
            Phone = "0900111222"
        };
        candidate.Skills.Add(new CandidateSkill { CandidateId = candidate.Id, SkillId = skillReact.Id, Skill = skillReact });

        var cv = new CandidateCv
        {
            Id = Guid.NewGuid(),
            CandidateId = candidate.Id,
            Title = "Frontend CV",
            FileUrl = "https://res.cloudinary.com/demo/cv.pdf",
            Source = "Upload",
            IsPrimary = true,
            ParseStatus = includeParsedCv ? "Parsed" : "Pending"
        };

        var reactJob = new Job
        {
            Id = Guid.NewGuid(),
            CompanyId = company.Id,
            Company = company,
            Title = "React Developer",
            Description = "Build UI",
            LocationId = hanoi.Id,
            Location = hanoi,
            EmploymentTypeId = empType.Id,
            EmploymentType = empType,
            ApprovalStatus = JobApprovalStatus.Approved,
            IsActive = true,
            IsBanned = false
        };
        reactJob.JobSkills.Add(new JobSkill { JobId = reactJob.Id, SkillId = skillReact.Id, Skill = skillReact, IsRequired = true });

        var javaJob = new Job
        {
            Id = Guid.NewGuid(),
            CompanyId = company.Id,
            Company = company,
            Title = "Java Backend Developer",
            Description = "Build Java APIs",
            LocationId = hcm.Id,
            Location = hcm,
            EmploymentTypeId = empType.Id,
            EmploymentType = empType,
            ApprovalStatus = JobApprovalStatus.Approved,
            IsActive = true,
            IsBanned = false
        };

        var bannedJob = new Job
        {
            Id = Guid.NewGuid(),
            CompanyId = company.Id,
            Company = company,
            Title = "React Banned Scam Job",
            Description = "Should be excluded",
            LocationId = hanoi.Id,
            Location = hanoi,
            EmploymentTypeId = empType.Id,
            EmploymentType = empType,
            ApprovalStatus = JobApprovalStatus.Approved,
            IsActive = true,
            IsBanned = true
        };

        context.AddRange(hanoi, hcm, company, empType, skillReact, candidate, cv, reactJob, javaJob, bannedJob);

        if (includeParsedCv)
        {
            var structured = new StructuredCvDataDto(
                FullName: "Nguyen Van Secret",
                Email: "secret@example.com",
                Phone: "0900111222",
                Summary: "Frontend engineer",
                Skills: ["React", "TypeScript"],
                Experiences: [],
                Educations: [],
                Projects: []
            );
            context.CvParsers.Add(new CvParser
            {
                CvId = cv.Id,
                RawText = "raw",
                ParsedDataJson = JsonSerializer.Serialize(structured),
                ModelVersion = "AI-v1",
                ParsedAt = DateTime.UtcNow
            });
        }

        await context.SaveChangesAsync();
        return (userId, cv.Id, hanoi.Id, hcm.Id);
    }

    [Fact]
    public async Task GetJobSuggestionsAsync_UsesAiRecommendations_ExcludesBannedJobs_AndStripsPii()
    {
        using var context = CreateDbContext();
        var (userId, cvId, _, _) = await SeedAsync(context, includeParsedCv: true);
        var aiClient = new TestAiMatchingClient();
        var service = new ApplicationService(
            context,
            new TestIdentityService(),
            aiClient,
            null,
            NullLogger<ApplicationService>.Instance);

        var result = await service.GetJobSuggestionsAsync(userId, new JobSuggestionFilterRequest(PageIndex: 1, PageSize: 10));

        Assert.True(result.IsSuccess);
        Assert.NotNull(result.Data);
        Assert.Equal(1, aiClient.RecommendCallCount);
        Assert.NotNull(aiClient.LastRecommendRequest);
        // PII must be stripped
        Assert.Null(aiClient.LastRecommendRequest!.Cv.FullName);
        Assert.Null(aiClient.LastRecommendRequest.Cv.Email);
        Assert.Null(aiClient.LastRecommendRequest.Cv.Phone);
        // Banned job must be excluded
        Assert.Equal(2, result.Data!.TotalCount);
        Assert.DoesNotContain(result.Data.Items, j => j.Title.Contains("Banned"));
        // Sorted by AI match score descending
        Assert.Equal("React Developer", result.Data.Items[0].Title);
        Assert.Equal(91, result.Data.Items[0].MatchScore);
        Assert.True(result.Data.Items[0].IsAiRecommended);
        Assert.Equal(cvId, result.Data.Items[0].CvId);
        Assert.Equal("Frontend CV", result.Data.Items[0].CvTitle);
    }

    [Fact]
    public async Task GetJobSuggestionsAsync_FiltersByLocationId()
    {
        using var context = CreateDbContext();
        var (userId, _, hanoiId, _) = await SeedAsync(context, includeParsedCv: true);
        var aiClient = new TestAiMatchingClient();
        var service = new ApplicationService(
            context,
            new TestIdentityService(),
            aiClient,
            null,
            NullLogger<ApplicationService>.Instance);

        var result = await service.GetJobSuggestionsAsync(userId, new JobSuggestionFilterRequest(1, 10, LocationId: hanoiId));

        Assert.True(result.IsSuccess);
        Assert.Single(result.Data!.Items);
        Assert.Equal("React Developer", result.Data.Items[0].Title);
    }

    [Fact]
    public async Task GetJobSuggestionsAsync_FallsBackToRuleBased_WhenAiFailsOrNoParsedCv()
    {
        using var context1 = CreateDbContext();
        var (userId1, _, _, _) = await SeedAsync(context1, includeParsedCv: true);
        var failingAi = new TestAiMatchingClient
        {
            RecommendHandler = _ => Task.FromResult(
                ServiceResult.Failure<AiJobRecommendResponse>("AI down", ServiceErrorType.Infrastructure))
        };
        var service1 = new ApplicationService(
            context1,
            new TestIdentityService(),
            failingAi,
            null,
            NullLogger<ApplicationService>.Instance);

        var fallbackRes1 = await service1.GetJobSuggestionsAsync(userId1, new JobSuggestionFilterRequest(1, 10));
        Assert.True(fallbackRes1.IsSuccess);
        Assert.Equal(2, fallbackRes1.Data!.TotalCount);
        Assert.All(fallbackRes1.Data.Items, item => Assert.False(item.IsAiRecommended));

        using var context2 = CreateDbContext();
        var (userId2, _, _, _) = await SeedAsync(context2, includeParsedCv: false);
        var aiClient2 = new TestAiMatchingClient();
        var service2 = new ApplicationService(
            context2,
            new TestIdentityService(),
            aiClient2,
            null,
            NullLogger<ApplicationService>.Instance);

        var fallbackRes2 = await service2.GetJobSuggestionsAsync(userId2, new JobSuggestionFilterRequest(1, 10));
        Assert.True(fallbackRes2.IsSuccess);
        Assert.Equal(0, aiClient2.RecommendCallCount);
        Assert.All(fallbackRes2.Data!.Items, item => Assert.False(item.IsAiRecommended));
    }
}
