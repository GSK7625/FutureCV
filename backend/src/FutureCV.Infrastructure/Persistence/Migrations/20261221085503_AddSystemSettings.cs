using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FutureCV.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddSystemSettings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SystemSettings",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    SiteName = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    SiteDescription = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    SupportEmail = table.Column<string>(type: "character varying(254)", maxLength: 254, nullable: true),
                    SupportPhone = table.Column<string>(type: "character varying(30)", maxLength: 30, nullable: true),
                    ContactAddress = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    RequireApprovalForVerifiedCompanies = table.Column<bool>(type: "boolean", nullable: false),
                    Version = table.Column<long>(type: "bigint", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SystemSettings", x => x.Id);
                    table.CheckConstraint("CK_SystemSettings_Singleton", "\"Id\" = '00000000-0000-7000-8000-000000000001'::uuid");
                });

            migrationBuilder.InsertData(
                table: "SystemSettings",
                columns: new[] { "Id", "ContactAddress", "CreatedAt", "RequireApprovalForVerifiedCompanies", "SiteDescription", "SiteName", "SupportEmail", "SupportPhone", "UpdatedAt", "Version" },
                values: new object[] { new Guid("00000000-0000-7000-8000-000000000001"), "Hà Nội & TP. Hồ Chí Minh", new DateTime(1970, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), false, "Nền tảng tuyển dụng và tạo CV ứng dụng AI hàng đầu tại Việt Nam. Kết nối nhân tài với hàng nghìn doanh nghiệp uy tín.", "FutureCV", "hotro@futurecv.vn", "024 6680 5588", null, 0L });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SystemSettings");
        }
    }
}
