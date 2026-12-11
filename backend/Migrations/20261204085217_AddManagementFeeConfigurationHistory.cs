using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddManagementFeeConfigurationHistory : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ManagementFeeConfigurations",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    LoanProductId = table.Column<Guid>(type: "uuid", nullable: false),
                    ActorUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    PreviousRatePercent = table.Column<decimal>(type: "numeric", nullable: true),
                    PreviousLedgerId = table.Column<Guid>(type: "uuid", nullable: true),
                    NewRatePercent = table.Column<decimal>(type: "numeric", nullable: true),
                    NewLedgerId = table.Column<Guid>(type: "uuid", nullable: true),
                    OccurredAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ManagementFeeConfigurations", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ManagementFeeConfigurations_InstitutionId_LoanProductId_Occ~",
                table: "ManagementFeeConfigurations",
                columns: new[] { "InstitutionId", "LoanProductId", "OccurredAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ManagementFeeConfigurations");
        }
    }
}
