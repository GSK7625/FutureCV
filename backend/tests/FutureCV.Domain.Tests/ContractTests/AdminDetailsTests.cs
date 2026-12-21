using System.Reflection;
using FutureCV.Api.Controllers;
using FutureCV.Application.Common.Interfaces;
using FutureCV.Application.Common.Models;
using FutureCV.Application.Features.Admin.DTOs;
using FutureCV.Application.Features.Admin.Services;
using FutureCV.Application.Features.Job.Services;
using FutureCV.Domain.Entities;
using FutureCV.Domain.Enums;
using FutureCV.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace FutureCV.Domain.Tests.ContractTests;

public sealed class AdminDetailsTests
{
    private static ApplicationDbContext CreateDbContext() => new(
        new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);

    [Fact]
    public async Task CompanyDetails_ReturnFullProfileAndOldestActiveEmployerContact()
    {
        using var db = CreateDbContext();
        var company = new Company
        {
            Name = "Future Company", TaxCode = "0101234567", Description = "Company introduction",
            WebsiteUrl = "https://example.com", Address = "Ha Noi", Industry = "Software", Scale = "50-100",
            VerifiedStatus = CompanyVerificationStatus.Verified, VerifiedAt = DateTimeOffset.UtcNow
        };
        var contact = new Employer { Company = company, UserId = Guid.NewGuid(), Phone = "0901234567", CreatedAt = DateTime.UtcNow.AddDays(-2) };
        db.Employers.AddRange(contact,
            new Employer { Company = company, UserId = Guid.NewGuid(), Phone = "newer", CreatedAt = DateTime.UtcNow.AddDays(-1) },
            new Employer { Company = company, UserId = Guid.NewGuid(), Phone = "deleted", IsDeleted = true, CreatedAt = DateTime.UtcNow.AddDays(-3) });
        await db.SaveChangesAsync();

        var result = await new AdminService(db, new TestIdentityService(contact.UserId)).GetCompanyByIdAsync(company.Id);

        Assert.True(result.IsSuccess);
        Assert.NotNull(result.Data);
        Assert.Equal(company.Name, result.Data.CompanyName);
        Assert.Equal(company.TaxCode, result.Data.TaxCode);
        Assert.Equal(company.Description, result.Data.Description);
        Assert.Equal(company.WebsiteUrl, result.Data.Website);
        Assert.Equal(company.Address, result.Data.Address);
        Assert.Equal(company.Industry, result.Data.Industry);
        Assert.Equal(company.Scale, result.Data.CompanySize);
        Assert.Equal(company.VerifiedAt, result.Data.VerifiedAt);
        Assert.Equal("Verified", result.Data.Status);
        Assert.Equal(contact.UserId, result.Data.UserId);
        Assert.Equal(contact.Phone, result.Data.PhoneNumber);
        Assert.Equal("hr@example.com", result.Data.Email);
        Assert.False(db.ChangeTracker.HasChanges());
    }

    [Fact]
    public async Task CompanyDetails_KeepCompanyVisibleWhenItHasNoActiveEmployer()
    {
        using var db = CreateDbContext();
        var company = new Company { Name = "Independent company" };
        db.Employers.Add(new Employer { Company = company, IsDeleted = true });
        await db.SaveChangesAsync();

        var result = await new AdminService(db, new TestIdentityService(Guid.Empty)).GetCompanyByIdAsync(company.Id);

        Assert.True(result.IsSuccess);
        Assert.Equal(company.Name, result.Data!.CompanyName);
        Assert.Equal(Guid.Empty, result.Data.UserId);
        Assert.Empty(result.Data.Email);
        Assert.Null(result.Data.PhoneNumber);
    }

    [Theory]
    [InlineData(JobApprovalStatus.Draft, false, false, false)]
    [InlineData(JobApprovalStatus.Pending, true, false, false)]
    [InlineData(JobApprovalStatus.Rejected, false, false, false)]
    [InlineData(JobApprovalStatus.Approved, true, false, false)]
    [InlineData(JobApprovalStatus.Approved, false, true, false)]
    [InlineData(JobApprovalStatus.Approved, false, false, true)]
    public async Task JobDetails_IncludeNonPublicJobsAndNeverIncrementViews(
        JobApprovalStatus status, bool active, bool expired, bool banned)
    {
        using var db = CreateDbContext();
        var job = new Job
        {
            Company = new Company { Name = "Future Company" }, Title = "Backend Engineer",
            Description = "Build APIs", Requirements = "Know C#", Benefits = "Training",
            SalaryMin = 0, SalaryMax = 20000000, ExperienceYearsMin = 0, ExperienceYearsMax = 2,
            EducationRequirementState = "required", EducationRequirement = "bachelor", PositionsCount = 3,
            ApprovalStatus = status, IsActive = active, IsExpired = expired, IsBanned = banned, ViewCount = 42,
            JobSkills = [new JobSkill { Skill = new Skill { Name = "C#", Category = "Technical" }, IsRequired = true }]
        };
        db.Jobs.Add(job);
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();

        var result = await new JobService(db).GetAdminJobByIdAsync(job.Id);

        Assert.True(result.IsSuccess);
        var detail = result.Data!;
        Assert.Equal(job.Title, detail.Title);
        Assert.Equal(job.Description, detail.Description);
        Assert.Equal(job.Requirements, detail.Requirements);
        Assert.Equal(job.Benefits, detail.Benefits);
        Assert.Equal(job.SalaryMin, detail.SalaryMin);
        Assert.Equal(job.SalaryMax, detail.SalaryMax);
        Assert.Equal(job.ExperienceYearsMin, detail.ExperienceYearsMin);
        Assert.Equal(job.EducationRequirement, detail.EducationRequirement);
        Assert.Equal(job.PositionsCount, detail.PositionsCount);
        Assert.Equal(status.ToString(), detail.ApprovalStatus);
        Assert.Equal(active, detail.IsActive);
        Assert.Equal(expired, detail.IsExpired);
        Assert.Equal("Future Company", detail.Company.Name);
        var skill = Assert.Single(detail.Skills);
        Assert.Equal("C#", skill.SkillName);
        Assert.True(skill.IsRequired);
        Assert.Equal(42, detail.ViewCount);
        Assert.Equal(42, (await db.Jobs.AsNoTracking().SingleAsync()).ViewCount);
        Assert.Empty(db.ChangeTracker.Entries());

        if (banned)
            Assert.Equal(ServiceErrorType.NotFound, (await new JobService(db).GetJobDetailAsync(job.Id)).ErrorType);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Details_ReturnNotFoundForMissingOrDeletedRecords(bool deleted)
    {
        using var db = CreateDbContext();
        var companyId = Guid.NewGuid();
        var jobId = Guid.NewGuid();
        if (deleted)
        {
            var company = new Company { Id = companyId, Name = "Deleted", IsDeleted = true };
            db.Jobs.Add(new Job { Id = jobId, Company = company, IsDeleted = true });
            await db.SaveChangesAsync();
        }

        Assert.Equal(ServiceErrorType.NotFound,
            (await new AdminService(db, new TestIdentityService(Guid.Empty)).GetCompanyByIdAsync(companyId)).ErrorType);
        Assert.Equal(ServiceErrorType.NotFound, (await new JobService(db).GetAdminJobByIdAsync(jobId)).ErrorType);
    }

    [Theory]
    [InlineData(nameof(AdminController.GetCompanyById), "companies/{id:guid}")]
    [InlineData(nameof(AdminController.GetJobById), "jobs/{id:guid}")]
    public void DetailEndpoints_RequireAdminRole(string methodName, string route)
    {
        var controller = typeof(AdminController);
        Assert.Contains(controller.GetCustomAttributes<AuthorizeAttribute>(), attribute => attribute.Roles == "Admin");
        var method = controller.GetMethod(methodName)!;
        Assert.Equal(route, method.GetCustomAttribute<HttpGetAttribute>()!.Template);
        Assert.Empty(controller.GetCustomAttributes<AllowAnonymousAttribute>());
        Assert.Empty(method.GetCustomAttributes<AllowAnonymousAttribute>());
    }

    private sealed class TestIdentityService(Guid contactUserId) : IIdentityService
    {
        public Task<string?> GetUserEmailAsync(Guid userId, CancellationToken cancellationToken = default)
            => Task.FromResult<string?>(userId == contactUserId ? "hr@example.com" : null);
        public Task<IReadOnlyDictionary<Guid, string?>> GetUserEmailsAsync(IEnumerable<Guid> userIds, CancellationToken cancellationToken = default)
            => throw new NotSupportedException();
        public Task<PagedResult<IdentityUserInfo>> GetUsersAsync(UserQueryFilter filter, CancellationToken cancellationToken = default)
            => throw new NotSupportedException();
        public Task<ServiceResult<bool>> LockUserAsync(Guid targetUserId, CancellationToken cancellationToken = default)
            => throw new NotSupportedException();
        public Task<ServiceResult<bool>> UnlockUserAsync(Guid targetUserId, CancellationToken cancellationToken = default)
            => throw new NotSupportedException();
        public Task<AdminUserStatsDto> GetUserStatsAsync(CancellationToken cancellationToken = default)
            => throw new NotSupportedException();
    }
}
