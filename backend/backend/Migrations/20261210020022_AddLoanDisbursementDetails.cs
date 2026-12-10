using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.backend.Migrations
{
    /// <inheritdoc />
    public partial class AddLoanDisbursementDetails : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "LoanDisbursementDetails",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    LoanAccountId = table.Column<Guid>(type: "uuid", nullable: false),
                    ExpectedDisbursementDate = table.Column<DateOnly>(type: "date", nullable: false),
                    ActualDisbursementDate = table.Column<DateOnly>(type: "date", nullable: true),
                    PrincipalMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    ManagementFeeMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LoanDisbursementDetails", x => x.Id);
                    table.ForeignKey(
                        name: "FK_LoanDisbursementDetails_LoanAccounts_LoanAccountId",
                        column: x => x.LoanAccountId,
                        principalTable: "LoanAccounts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LoanDisbursementDetails_InstitutionId_LoanAccountId",
                table: "LoanDisbursementDetails",
                columns: new[] { "InstitutionId", "LoanAccountId" });

            migrationBuilder.CreateIndex(
                name: "IX_LoanDisbursementDetails_LoanAccountId",
                table: "LoanDisbursementDetails",
                column: "LoanAccountId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LoanDisbursementDetails");
        }
    }
}
