using FutureCV.Application.Common.Interfaces;
using FutureCV.Application.Common.Models;
using FutureCV.Application.Features.Admin.DTOs;
using FutureCV.Application.Features.AiMatching.DTOs;
using FutureCV.Application.Features.JobApplication.DTOs;
using FutureCV.Application.Features.JobApplication.Services;
using FutureCV.Domain.Entities;
using FutureCV.Domain.Enums;
using FutureCV.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace FutureCV.Domain.Tests.ContractTests;

public sealed class RecruiterDashboardAndEmailTests
{
    private sealed class DictionaryIdentityService(IReadOnlyDictionary<Guid, string?> emails) : IIdentityService
    {
        public Task<string?> GetUserEmailAsync(Guid userId, CancellationToken cancellationToken = default)
            => Task.FromResult(emails.GetValueOrDefault(userId));

        public Task<IReadOnlyDictionary<Guid, string?>> GetUserEmailsAsync(
            IEnumerable<Guid> userIds, CancellationToken cancellationToken = default)
        {
            IReadOnlyDictionary<Guid, string?> result = userIds
                .Where(id => id != Guid.Empty)
                .Distinct()
                .ToDictionary(id => id, id => emails.GetValueOrDefault(id));
            return Task.FromResult(result);
        }

        public Task<PagedResult<IdentityUserInfo>> GetUsersAsync(
            UserQueryFilter filter, CancellationToken cancellationToken = default)
            => Task.FromResult(new PagedResult<IdentityUserInfo>([], 0, 1, 10));

        public Task<ServiceResult<bool>> LockUserAsync(Guid targetUserId, CancellationToken cancellationToken = default)
            => Task.FromResult(ServiceResult.Success(true));

        public Task<ServiceResult<bool>> UnlockUserAsync(Guid targetUserId, CancellationToken cancellationToken = default)
            => Task.FromResult(ServiceResult.Success(true));

        public Task<AdminUserStatsDto> GetUserStatsAsync(CancellationToken cancellationToken = default)
            => Task.FromResult(new AdminUserStatsDto(0, 0, 0, 0, 0));
    }

    private sealed class NoopAiMatchingClient : IAiMatchingClient
    {
        public Task<ServiceResult<AiMatchResultDto>> MatchAsync(
            AiMatchRequest request, string? correlationId = null, CancellationToken cancellationToken = default)
            => Task.FromResult(ServiceResult.Failure<AiMatchResultDto>("Not configured"));

        public Task<ServiceResult<AiCandidateRankResponse>> RankCandidatesAsync(
            AiCandidateRankRequest request, string? correlationId = null, CancellationToken cancellationToken = default)
            => Task.FromResult(ServiceResult.Failure<AiCandidateRankResponse>("Not configured"));
    }

    private static ApplicationDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
            .Options;
        return new ApplicationDbContext(options);
    }

    [Fact]
    public async Task RecruiterEndpoints_PopulateCandidateEmail()
    {
        using var db = CreateDbContext();
        var employerUserId = Guid.NewGuid();
        var companyId = Guid.NewGuid();
        var jobId = Guid.NewGuid();
        var candidateUser1 = Guid.NewGuid();
        var candidateUser2 = Guid.NewGuid();
        var candidateId1 = Guid.NewGuid();
        var candidateId2 = Guid.NewGuid();
        var cvId1 = Guid.NewGuid();
        var cvId2 = Guid.NewGuid();
        var appId1 = Guid.NewGuid();
        var appId2 = Guid.NewGuid();

        db.Companies.Add(new Company { Id = companyId, Name = "Acme", TaxCode = "0101" });
        db.Employers.Add(new Employer { Id = Guid.NewGuid(), UserId = employerUserId, FullName = "HR One", CompanyId = companyId });
        db.Jobs.Add(new Job
        {
            Id = jobId,
            CompanyId = companyId,
            PostedById = employerUserId,
            Title = "Backend Engineer",
            Description = "Build APIs",
            IsActive = true,
            ApprovalStatus = JobApprovalStatus.Approved
        });
        db.Candidates.AddRange(
            new Candidate { Id = candidateId1, UserId = candidateUser1, FullName = "Alice", Phone = "0901" },
            new Candidate { Id = candidateId2, UserId = candidateUser2, FullName = "Bob", Phone = "0902" });
        db.CandidateCvs.AddRange(
            new CandidateCv { Id = cvId1, CandidateId = candidateId1, Title = "Alice CV" },
            new CandidateCv { Id = cvId2, CandidateId = candidateId2, Title = "Bob CV" });
        db.Applications.AddRange(
            new JobApplication
            {
                Id = appId1,
                JobId = jobId,
                CandidateId = candidateId1,
                CvId = cvId1,
                Status = ApplicationStatus.Applied,
                MatchScore = 88,
                AppliedAt = DateTime.UtcNow.AddDays(-1)
            },
            new JobApplication
            {
                Id = appId2,
                JobId = jobId,
                CandidateId = candidateId2,
                CvId = cvId2,
                Status = ApplicationStatus.Screening,
                MatchScore = 72,
                AppliedAt = DateTime.UtcNow.AddDays(-2)
            });
        await db.SaveChangesAsync();

        var identity = new DictionaryIdentityService(new Dictionary<Guid, string?>
        {
            [candidateUser1] = "alice@example.com",
            [candidateUser2] = "bob@example.com"
        });
        var service = new ApplicationService(db, identity, new NoopAiMatchingClient(), null, NullLogger<ApplicationService>.Instance);

        var listResult = await service.GetJobApplicationsAsync(employerUserId, jobId, new RecruiterApplicationFilterRequest());
        Assert.True(listResult.IsSuccess);
        Assert.Equal("alice@example.com", listResult.Data!.Items.Single(x => x.Id == appId1).CandidateEmail);
        Assert.Equal("bob@example.com", listResult.Data.Items.Single(x => x.Id == appId2).CandidateEmail);

        var detailResult = await service.GetApplicationDetailAsync(employerUserId, appId1);
        Assert.True(detailResult.IsSuccess);
        Assert.Equal("alice@example.com", detailResult.Data!.CandidateEmail);

        var rankingResult = await service.GetJobCandidateRankingAsync(employerUserId, jobId, refreshWithAi: false);
        Assert.True(rankingResult.IsSuccess);
        Assert.Equal("alice@example.com", rankingResult.Data!.RankedCandidates.Single(x => x.ApplicationId == appId1).CandidateEmail);
        Assert.Equal("bob@example.com", rankingResult.Data.RankedCandidates.Single(x => x.ApplicationId == appId2).CandidateEmail);
    }

    [Fact]
    public async Task GetEmployerDashboardStatsAsync_AggregatesCompanyJobsAndApplicationsCorrectly()
    {
        using var db = CreateDbContext();
        var employerUserId = Guid.NewGuid();
        var companyId = Guid.NewGuid();
        var otherCompanyId = Guid.NewGuid();
        var candidateId = Guid.NewGuid();
        var cvId = Guid.NewGuid();

        var activeApprovedJob = Guid.NewGuid();
        var pendingInactiveJob = Guid.NewGuid();
        var deletedJob = Guid.NewGuid();
        var otherCompanyJob = Guid.NewGuid();

        db.Companies.AddRange(
            new Company { Id = companyId, Name = "Acme", TaxCode = "0101" },
            new Company { Id = otherCompanyId, Name = "Other", TaxCode = "0202" });
        db.Employers.Add(new Employer { Id = Guid.NewGuid(), UserId = employerUserId, FullName = "HR One", CompanyId = companyId });
        db.Candidates.Add(new Candidate { Id = candidateId, UserId = Guid.NewGuid(), FullName = "Candidate One" });
        db.CandidateCvs.Add(new CandidateCv { Id = cvId, CandidateId = candidateId, Title = "Main CV" });

        db.Jobs.AddRange(
            new Job { Id = activeApprovedJob, CompanyId = companyId, PostedById = employerUserId, Title = "J1", Description = "D", IsActive = true, ApprovalStatus = JobApprovalStatus.Approved },
            new Job { Id = pendingInactiveJob, CompanyId = companyId, PostedById = employerUserId, Title = "J2", Description = "D", IsActive = false, ApprovalStatus = JobApprovalStatus.Pending },
            new Job { Id = deletedJob, CompanyId = companyId, PostedById = employerUserId, Title = "J3", Description = "D", IsActive = true, ApprovalStatus = JobApprovalStatus.Approved, IsDeleted = true },
            new Job { Id = otherCompanyJob, CompanyId = otherCompanyId, PostedById = Guid.NewGuid(), Title = "J4", Description = "D", IsActive = true, ApprovalStatus = JobApprovalStatus.Approved });

        var now = DateTime.UtcNow;
        db.Applications.AddRange(
            new JobApplication { Id = Guid.NewGuid(), JobId = activeApprovedJob, CandidateId = candidateId, CvId = cvId, Status = ApplicationStatus.Applied, AppliedAt = now.AddDays(-1) },
            new JobApplication { Id = Guid.NewGuid(), JobId = activeApprovedJob, CandidateId = candidateId, CvId = cvId, Status = ApplicationStatus.Screening, AppliedAt = now.AddDays(-3) },
            new JobApplication { Id = Guid.NewGuid(), JobId = pendingInactiveJob, CandidateId = candidateId, CvId = cvId, Status = ApplicationStatus.Hired, AppliedAt = now.AddDays(-20) },
            // Excluded: Withdrawn, Deleted application, Application on deleted job, Application on other company's job
            new JobApplication { Id = Guid.NewGuid(), JobId = activeApprovedJob, CandidateId = candidateId, CvId = cvId, Status = ApplicationStatus.Withdrawn, AppliedAt = now.AddDays(-1) },
            new JobApplication { Id = Guid.NewGuid(), JobId = activeApprovedJob, CandidateId = candidateId, CvId = cvId, Status = ApplicationStatus.Applied, AppliedAt = now.AddDays(-1), IsDeleted = true },
            new JobApplication { Id = Guid.NewGuid(), JobId = deletedJob, CandidateId = candidateId, CvId = cvId, Status = ApplicationStatus.Applied, AppliedAt = now.AddDays(-1) },
            new JobApplication { Id = Guid.NewGuid(), JobId = otherCompanyJob, CandidateId = candidateId, CvId = cvId, Status = ApplicationStatus.Applied, AppliedAt = now.AddDays(-1) });

        await db.SaveChangesAsync();

        var service = new ApplicationService(
            db,
            new DictionaryIdentityService(new Dictionary<Guid, string?>()),
            new NoopAiMatchingClient(),
            null,
            NullLogger<ApplicationService>.Instance);

        var result = await service.GetEmployerDashboardStatsAsync(employerUserId);

        Assert.True(result.IsSuccess);
        var stats = result.Data!;
        Assert.Equal(2, stats.TotalJobs);
        Assert.Equal(1, stats.ActiveJobs);
        Assert.Equal(1, stats.PendingJobs);
        Assert.Equal(1, stats.ApprovedJobs);
        Assert.Equal(3, stats.TotalApplications);
        Assert.Equal(2, stats.NewApplicationsLast7Days);
        Assert.Equal(1, stats.UnreviewedApplications);

        var breakdown = stats.StageBreakdown.ToDictionary(x => x.Stage, x => x.Count);
        Assert.Equal(6, stats.StageBreakdown.Count);
        Assert.Equal(1, breakdown["Applied"]);
        Assert.Equal(1, breakdown["Screening"]);
        Assert.Equal(0, breakdown["Interview"]);
        Assert.Equal(0, breakdown["Offer"]);
        Assert.Equal(1, breakdown["Hired"]);
        Assert.Equal(0, breakdown["Rejected"]);
    }
}
