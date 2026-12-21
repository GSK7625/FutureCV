using FluentValidation;
using FutureCV.Application.Features.Settings.DTOs;

namespace FutureCV.Application.Features.Settings.Validators;

public sealed class UpdateSystemSettingsValidator : AbstractValidator<UpdateSystemSettingsRequest>
{
    public UpdateSystemSettingsValidator()
    {
        RuleFor(x => x.SiteName).NotEmpty().WithMessage("Vui lòng nhập tên website.")
            .MaximumLength(100).WithMessage("Tên website không được vượt quá 100 ký tự.");
        RuleFor(x => x.SiteDescription).MaximumLength(500).WithMessage("Giới thiệu không được vượt quá 500 ký tự.");
        RuleFor(x => x.SupportEmail).MaximumLength(254).WithMessage("Email không được vượt quá 254 ký tự.")
            .Matches(@"^[^\s@]+@[^\s@]+\.[^\s@]+$").WithMessage("Email hỗ trợ không đúng định dạng.")
            .When(x => !string.IsNullOrWhiteSpace(x.SupportEmail));
        RuleFor(x => x.SupportPhone).MaximumLength(30).WithMessage("Số điện thoại không được vượt quá 30 ký tự.")
            .Matches(@"^\+?[0-9][0-9 ().-]{4,28}[0-9]$").WithMessage("Số điện thoại hỗ trợ không hợp lệ.")
            .When(x => !string.IsNullOrWhiteSpace(x.SupportPhone));
        RuleFor(x => x.ContactAddress).MaximumLength(500).WithMessage("Địa chỉ không được vượt quá 500 ký tự.");
        RuleFor(x => x.Version).GreaterThanOrEqualTo(0).WithMessage("Phiên bản cấu hình không hợp lệ.");
    }
}
