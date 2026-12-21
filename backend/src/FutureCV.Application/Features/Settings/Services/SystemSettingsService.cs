using System.Text.Json;
using FluentValidation;
using FutureCV.Application.Common.Interfaces;
using FutureCV.Application.Common.Models;
using FutureCV.Application.Features.Settings.DTOs;
using FutureCV.Application.Features.Settings.Interfaces;
using FutureCV.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace FutureCV.Application.Features.Settings.Services;

public sealed class SystemSettingsService(IApplicationDbContext context,
    IValidator<UpdateSystemSettingsRequest> validator) : ISystemSettingsService
{
    public async Task<SystemSettingsResponse> GetAsync(CancellationToken cancellationToken = default)
        => ToResponse(await ReadAsync(cancellationToken));

    public async Task<PublicSystemSettingsResponse> GetPublicAsync(CancellationToken cancellationToken = default)
    {
        var settings = await ReadAsync(cancellationToken);
        return new(settings.SiteName, settings.SiteDescription, settings.SupportEmail,
            settings.SupportPhone, settings.ContactAddress);
    }

    public async Task<ServiceResult<SystemSettingsResponse>> UpdateAsync(Guid adminId,
        UpdateSystemSettingsRequest request, string? ipAddress, CancellationToken cancellationToken = default)
    {
        var validation = await validator.ValidateAsync(request, cancellationToken);
        if (!validation.IsValid)
            return ServiceResult.Failure<SystemSettingsResponse>(validation.Errors[0].ErrorMessage);

        var settings = await context.SystemSettings.SingleOrDefaultAsync(s => s.Id == SystemSettings.SingletonId, cancellationToken);
        var isNew = settings is null;
        settings ??= SystemSettings.CreateDefault();
        if (settings.Version != request.Version)
            return VersionConflict();

        var before = ToResponse(settings);
        if (!settings.Update(request.SiteName, request.SiteDescription, request.SupportEmail,
            request.SupportPhone, request.ContactAddress, request.RequireApprovalForVerifiedCompanies))
            return ServiceResult.Success(before);

        if (isNew) context.SystemSettings.Add(settings);
        context.AuditLogs.Add(new AuditLog
        {
            UserId = adminId,
            Action = "UpdateSystemSettings",
            EntityType = "SystemSettings",
            EntityId = settings.Id.ToString(),
            IpAddress = ipAddress,
            PayloadJson = JsonSerializer.Serialize(new { Before = before, After = ToResponse(settings) })
        });
        try
        {
            await context.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return VersionConflict();
        }
        return ServiceResult.Success(ToResponse(settings));
    }

    private async Task<SystemSettings> ReadAsync(CancellationToken cancellationToken)
        => await context.SystemSettings.AsNoTracking()
            .SingleOrDefaultAsync(s => s.Id == SystemSettings.SingletonId, cancellationToken)
            ?? SystemSettings.CreateDefault();

    private static ServiceResult<SystemSettingsResponse> VersionConflict()
        => ServiceResult.Conflict<SystemSettingsResponse>("Cấu hình đã được quản trị viên khác cập nhật. Hãy tải cấu hình mới trước khi lưu.");

    private static SystemSettingsResponse ToResponse(SystemSettings settings) => new(
        settings.SiteName, settings.SiteDescription, settings.SupportEmail, settings.SupportPhone,
        settings.ContactAddress, settings.RequireApprovalForVerifiedCompanies, settings.Version, settings.UpdatedAt);
}
