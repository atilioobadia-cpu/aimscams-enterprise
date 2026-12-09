using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.backend.Migrations
{
    /// <inheritdoc />
    public partial class AddLoanInterestRecalculationDetails : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "LoanInterestRecalculationDetails",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    LoanAccountId = table.Column<Guid>(type: "uuid", nullable: false),
                    IsEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    RecalculationFrequency = table.Column<string>(type: "text", nullable: false),
                    LastRecalculatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    RecalculatedInterestMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    Notes = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LoanInterestRecalculationDetails", x => x.Id);
                    table.ForeignKey(
                        name: "FK_LoanInterestRecalculationDetails_LoanAccounts_LoanAccountId",
                        column: x => x.LoanAccountId,
                        principalTable: "LoanAccounts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LoanInterestRecalculationDetails_LoanAccountId",
                table: "LoanInterestRecalculationDetails",
                column: "LoanAccountId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LoanInterestRecalculationDetails");
        }
    }
}
