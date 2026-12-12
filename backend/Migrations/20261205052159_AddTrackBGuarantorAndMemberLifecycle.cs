using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddTrackBGuarantorAndMemberLifecycle : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ExitReason",
                table: "Clients",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ExitedAt",
                table: "Clients",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "LoanGuarantors",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    LoanAccountId = table.Column<Guid>(type: "uuid", nullable: false),
                    GuarantorClientId = table.Column<Guid>(type: "uuid", nullable: false),
                    GuaranteedAmountMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LoanGuarantors", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LoanGuarantors_InstitutionId_GuarantorClientId",
                table: "LoanGuarantors",
                columns: new[] { "InstitutionId", "GuarantorClientId" });

            migrationBuilder.CreateIndex(
                name: "IX_LoanGuarantors_InstitutionId_LoanAccountId",
                table: "LoanGuarantors",
                columns: new[] { "InstitutionId", "LoanAccountId" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LoanGuarantors");

            migrationBuilder.DropColumn(
                name: "ExitReason",
                table: "Clients");

            migrationBuilder.DropColumn(
                name: "ExitedAt",
                table: "Clients");
        }
    }
}
