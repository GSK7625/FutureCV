using FutureCV.Application.Common.Models;
using FutureCV.Application.Features.Settings.DTOs;

namespace FutureCV.Application.Features.Settings.Interfaces;

public interface ISystemSettingsService
{
    Task<SystemSettingsResponse> GetAsync(CancellationToken cancellationToken = default);
    Task<PublicSystemSettingsResponse> GetPublicAsync(CancellationToken cancellationToken = default);
    Task<ServiceResult<SystemSettingsResponse>> UpdateAsync(Guid adminId, UpdateSystemSettingsRequest request,
        string? ipAddress, CancellationToken cancellationToken = default);
}
