using FutureCV.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FutureCV.Infrastructure.Persistence.Configurations;

public sealed class SystemSettingsConfiguration : IEntityTypeConfiguration<SystemSettings>
{
    public void Configure(EntityTypeBuilder<SystemSettings> builder)
    {
        builder.ToTable("SystemSettings", table => table.HasCheckConstraint("CK_SystemSettings_Singleton",
            "\"Id\" = '00000000-0000-7000-8000-000000000001'::uuid"));
        builder.HasKey(s => s.Id);
        builder.Property(s => s.SiteName).IsRequired().HasMaxLength(100);
        builder.Property(s => s.SiteDescription).HasMaxLength(500);
        builder.Property(s => s.SupportEmail).HasMaxLength(254);
        builder.Property(s => s.SupportPhone).HasMaxLength(30);
        builder.Property(s => s.ContactAddress).HasMaxLength(500);
        builder.Property(s => s.Version).IsConcurrencyToken();
        var defaults = SystemSettings.CreateDefault();
        builder.HasData(new
        {
            defaults.Id, defaults.SiteName, defaults.SiteDescription, defaults.SupportEmail,
            defaults.SupportPhone, defaults.ContactAddress, defaults.RequireApprovalForVerifiedCompanies,
            defaults.Version, CreatedAt = DateTime.UnixEpoch
        });
    }
}
