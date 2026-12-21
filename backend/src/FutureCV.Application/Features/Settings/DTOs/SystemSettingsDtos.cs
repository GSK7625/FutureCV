namespace FutureCV.Application.Features.Settings.DTOs;

public sealed record PublicSystemSettingsResponse(
    string SiteName,
    string? SiteDescription,
    string? SupportEmail,
    string? SupportPhone,
    string? ContactAddress);

public sealed record SystemSettingsResponse(
    string SiteName,
    string? SiteDescription,
    string? SupportEmail,
    string? SupportPhone,
    string? ContactAddress,
    bool RequireApprovalForVerifiedCompanies,
    long Version,
    DateTime? UpdatedAt);

public sealed record UpdateSystemSettingsRequest(
    string SiteName,
    string? SiteDescription,
    string? SupportEmail,
    string? SupportPhone,
    string? ContactAddress,
    bool RequireApprovalForVerifiedCompanies,
    long Version);
