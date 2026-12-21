using FutureCV.Domain.Common;
using FutureCV.Domain.Exceptions;

namespace FutureCV.Domain.Entities;

public sealed class SystemSettings : BaseEntity
{
    public static readonly Guid SingletonId = Guid.Parse("00000000-0000-7000-8000-000000000001");

    private SystemSettings() { }

    public string SiteName { get; private set; } = "FutureCV";
    public string? SiteDescription { get; private set; } = "Nền tảng tuyển dụng và tạo CV ứng dụng AI hàng đầu tại Việt Nam. Kết nối nhân tài với hàng nghìn doanh nghiệp uy tín.";
    public string? SupportEmail { get; private set; } = "hotro@futurecv.vn";
    public string? SupportPhone { get; private set; } = "024 6680 5588";
    public string? ContactAddress { get; private set; } = "Hà Nội & TP. Hồ Chí Minh";
    public bool RequireApprovalForVerifiedCompanies { get; private set; }
    public long Version { get; private set; }

    public static SystemSettings CreateDefault() => new() { Id = SingletonId };

    public bool Update(string siteName, string? description, string? email, string? phone,
        string? address, bool requireApproval)
    {
        if (string.IsNullOrWhiteSpace(siteName) || siteName.Trim().Length > 100)
            throw new DomainException("Tên website phải có từ 1 đến 100 ký tự.");
        if (description?.Trim().Length > 500 || email?.Trim().Length > 254 ||
            phone?.Trim().Length > 30 || address?.Trim().Length > 500)
            throw new DomainException("Thông tin cấu hình vượt quá độ dài cho phép.");

        var name = siteName.Trim();
        description = Normalize(description);
        email = Normalize(email);
        phone = Normalize(phone);
        address = Normalize(address);
        if (SiteName == name && SiteDescription == description && SupportEmail == email &&
            SupportPhone == phone && ContactAddress == address && RequireApprovalForVerifiedCompanies == requireApproval)
            return false;

        SiteName = name;
        SiteDescription = description;
        SupportEmail = email;
        SupportPhone = phone;
        ContactAddress = address;
        RequireApprovalForVerifiedCompanies = requireApproval;
        Version++;
        return true;
    }

    private static string? Normalize(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
