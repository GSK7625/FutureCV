using System.Reflection;
using System.Text.Json;
using FutureCV.Api.Controllers;
using FutureCV.Application.Common.Models;
using FutureCV.Application.Features.Job.DTOs;
using FutureCV.Application.Features.Job.Services;
using FutureCV.Application.Features.Settings.DTOs;
using FutureCV.Application.Features.Settings.Services;
using FutureCV.Application.Features.Settings.Validators;
using FutureCV.Domain.Entities;
using FutureCV.Domain.Enums;
using FutureCV.Infrastructure.Persistence;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace FutureCV.Domain.Tests.ContractTests;

public sealed class SystemSettingsTests
{
    private static DbContextOptions<ApplicationDbContext> Options() => new DbContextOptionsBuilder<ApplicationDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
    private static SystemSettingsService Service(ApplicationDbContext db) => new(db, new UpdateSystemSettingsValidator());
    private static UpdateSystemSettingsRequest Request(long version = 0, string name = "FutureCV Careers")
        => new(name, "Kết nối việc làm", "support@example.com", "+84 901 234 567", "Hà Nội", true, version);

    [Fact]
    public async Task Read_DefaultsDoNotWriteAndPublicResponseContainsOnlyDisplayFields()
    {
        using var db = new ApplicationDbContext(Options());
        var settings = await Service(db).GetAsync();
        var publicSettings = await Service(db).GetPublicAsync();
        Assert.Equal("FutureCV", settings.SiteName);
        Assert.False(settings.RequireApprovalForVerifiedCompanies);
        Assert.Equal(0, settings.Version);
        Assert.Empty(db.ChangeTracker.Entries());
        using var json = JsonDocument.Parse(JsonSerializer.Serialize(publicSettings));
        Assert.Equal(5, json.RootElement.EnumerateObject().Count());
        Assert.False(json.RootElement.TryGetProperty("Version", out _));
        Assert.False(json.RootElement.TryGetProperty("RequireApprovalForVerifiedCompanies", out _));
    }

    [Fact]
    public async Task Update_PersistsTrimmedValuesAndAuditTogether()
    {
        var options = Options();
        var adminId = Guid.NewGuid();
        using (var db = new ApplicationDbContext(options))
        {
            var result = await Service(db).UpdateAsync(adminId, Request() with { SiteName = "  FutureCV Careers  ", ContactAddress = "  Hà Nội  " }, "127.0.0.1");
            Assert.True(result.IsSuccess);
            Assert.Equal(1, result.Data!.Version);
        }
        using var verify = new ApplicationDbContext(options);
        var saved = await Service(verify).GetAsync();
        Assert.Equal("FutureCV Careers", saved.SiteName);
        Assert.Equal("Hà Nội", saved.ContactAddress);
        Assert.True(saved.RequireApprovalForVerifiedCompanies);
        var audit = await verify.AuditLogs.SingleAsync();
        Assert.Equal(adminId, audit.UserId);
        Assert.Equal("127.0.0.1", audit.IpAddress);
        Assert.Equal("UpdateSystemSettings", audit.Action);
        using var payload = JsonDocument.Parse(audit.PayloadJson!);
        Assert.Equal("FutureCV", payload.RootElement.GetProperty("Before").GetProperty("SiteName").GetString());
        Assert.Equal("FutureCV Careers", payload.RootElement.GetProperty("After").GetProperty("SiteName").GetString());
        Assert.Equal(saved.SiteName, (await Service(verify).GetPublicAsync()).SiteName);
    }

    [Theory]
    [InlineData("name")]
    [InlineData("email")]
    [InlineData("phone")]
    [InlineData("description")]
    [InlineData("address")]
    [InlineData("version")]
    public async Task InvalidUpdate_DoesNotChangeSettingsOrWriteAudit(string field)
    {
        using var db = new ApplicationDbContext(Options());
        var request = field switch
        {
            "name" => Request() with { SiteName = " " },
            "email" => Request() with { SupportEmail = "support@example.com\r\nBcc: hidden@example.com" },
            "phone" => Request() with { SupportPhone = "javascript:alert(1)" },
            "description" => Request() with { SiteDescription = new string('x', 501) },
            "address" => Request() with { ContactAddress = new string('x', 501) },
            _ => Request(-1)
        };
        var result = await Service(db).UpdateAsync(Guid.NewGuid(), request, null);
        Assert.Equal(ServiceErrorType.Validation, result.ErrorType);
        Assert.Equal("FutureCV", (await Service(db).GetAsync()).SiteName);
        Assert.Empty(await db.AuditLogs.ToListAsync());
        Assert.False(db.ChangeTracker.HasChanges());
    }

    [Fact]
    public async Task NoChange_DoesNotIncrementVersionOrCreateAudit()
    {
        using var db = new ApplicationDbContext(Options());
        var settings = await Service(db).GetAsync();
        var request = new UpdateSystemSettingsRequest(settings.SiteName, settings.SiteDescription, settings.SupportEmail,
            settings.SupportPhone, settings.ContactAddress, settings.RequireApprovalForVerifiedCompanies, settings.Version);
        var result = await Service(db).UpdateAsync(Guid.NewGuid(), request, null);
        Assert.True(result.IsSuccess);
        Assert.Equal(0, result.Data!.Version);
        Assert.Empty(await db.AuditLogs.ToListAsync());
        Assert.False(db.ChangeTracker.HasChanges());
    }

    [Fact]
    public async Task StaleVersion_RejectsOverwriteAndKeepsFirstChange()
    {
        using var db = new ApplicationDbContext(Options());
        Assert.True((await Service(db).UpdateAsync(Guid.NewGuid(), Request(), null)).IsSuccess);
        var stale = await Service(db).UpdateAsync(Guid.NewGuid(), Request(name: "Stale change"), null);
        Assert.Equal(ServiceErrorType.Conflict, stale.ErrorType);
        Assert.Equal("FutureCV Careers", (await Service(db).GetAsync()).SiteName);
        Assert.Single(await db.AuditLogs.ToListAsync());
    }

    [Fact]
    public async Task ConcurrentSave_ReturnsConflictAndKeepsWinningSettings()
    {
        var options = Options();
        using var first = new ApplicationDbContext(options);
        first.SystemSettings.Add(SystemSettings.CreateDefault());
        await first.SaveChangesAsync();
        using var second = new ApplicationDbContext(options);
        await second.SystemSettings.SingleAsync();
        Assert.True((await Service(first).UpdateAsync(Guid.NewGuid(), Request(), null)).IsSuccess);
        var conflict = await Service(second).UpdateAsync(Guid.NewGuid(), Request(name: "Concurrent change"), null);
        Assert.Equal(ServiceErrorType.Conflict, conflict.ErrorType);
        using var verify = new ApplicationDbContext(options);
        Assert.Equal("FutureCV Careers", (await Service(verify).GetAsync()).SiteName);
        Assert.Equal(1, (await Service(verify).GetAsync()).Version);
        // InMemory has no transactions; audit rollback is verified against PostgreSQL.
    }

    [Theory]
    [InlineData(CompanyVerificationStatus.Verified, false, "Approved")]
    [InlineData(CompanyVerificationStatus.Verified, true, "Pending")]
    [InlineData(CompanyVerificationStatus.Pending, false, "Pending")]
    [InlineData(CompanyVerificationStatus.Pending, true, "Pending")]
    [InlineData(CompanyVerificationStatus.Rejected, false, "Pending")]
    public async Task ModerationPolicy_AppliesToNewJobsAndPreservesExistingJobs(CompanyVerificationStatus companyStatus, bool requireApproval, string expected)
    {
        using var db = new ApplicationDbContext(Options());
        var company = new Company { Name = "Employer", VerifiedStatus = companyStatus };
        var employer = new Employer { UserId = Guid.NewGuid(), Company = company };
        var settings = SystemSettings.CreateDefault();
        settings.Update(settings.SiteName, settings.SiteDescription, settings.SupportEmail, settings.SupportPhone, settings.ContactAddress, requireApproval);
        db.SystemSettings.Add(settings);
        db.Employers.Add(employer);
        var existing = new Job { Company = company, Title = "Existing", ApprovalStatus = JobApprovalStatus.Approved };
        db.Jobs.Add(existing);
        await db.SaveChangesAsync();
        var request = new CreateJobRequest("New engineer", "Build APIs", null, null, null, null, null, null, null, null);
        var result = await new JobService(db).CreateJobAsync(employer.UserId, request);
        Assert.True(result.IsSuccess);
        Assert.Equal(expected, result.Data!.ApprovalStatus);
        Assert.Equal(JobApprovalStatus.Approved, (await db.Jobs.SingleAsync(j => j.Id == existing.Id)).ApprovalStatus);
    }

    [Fact]
    public void SettingsWriteEndpoint_RequiresAdminAndPublicEndpointIsReadOnly()
    {
        var admin = typeof(AdminSystemSettingsController);
        Assert.Contains(admin.GetCustomAttributes<AuthorizeAttribute>(), a => a.Roles == "Admin");
        Assert.Empty(admin.GetCustomAttributes<AllowAnonymousAttribute>());
        Assert.NotNull(admin.GetMethod(nameof(AdminSystemSettingsController.Update))!.GetCustomAttribute<HttpPutAttribute>());
        Assert.NotNull(typeof(SystemSettingsController).GetCustomAttribute<AllowAnonymousAttribute>());
        Assert.DoesNotContain(typeof(SystemSettingsController).GetMethods(), m => m.GetCustomAttribute<HttpPutAttribute>() is not null);
    }
}
