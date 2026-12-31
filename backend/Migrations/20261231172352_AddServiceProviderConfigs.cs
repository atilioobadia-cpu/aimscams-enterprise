using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddServiceProviderConfigs : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ServiceProviderConfigs",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    ProviderCode = table.Column<string>(type: "character varying(48)", maxLength: 48, nullable: false),
                    Category = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    Mode = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    BaseUrl = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    BusinessShortCode = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    SenderId = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    CallbackUrl = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    EncryptedApiKey = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    EncryptedWebhookSecret = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    IsEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    IsDefault = table.Column<bool>(type: "boolean", nullable: false),
                    LastTestedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    LastTestStatus = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: true),
                    LastTestMessage = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ServiceProviderConfigs", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ServiceProviderConfigs_InstitutionId_Category_IsEnabled",
                table: "ServiceProviderConfigs",
                columns: new[] { "InstitutionId", "Category", "IsEnabled" });

            migrationBuilder.CreateIndex(
                name: "IX_ServiceProviderConfigs_InstitutionId_ProviderCode",
                table: "ServiceProviderConfigs",
                columns: new[] { "InstitutionId", "ProviderCode" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ServiceProviderConfigs");
        }
    }
}
