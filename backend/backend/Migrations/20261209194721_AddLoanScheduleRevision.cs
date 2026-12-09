using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.backend.Migrations
{
    /// <inheritdoc />
    public partial class AddLoanScheduleRevision : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "BlockedAmountMinorUnits",
                table: "SavingsAccounts",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<decimal>(
                name: "AmountPaid",
                table: "LoanAccountCharges",
                type: "numeric",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<DateOnly>(
                name: "DueDate",
                table: "LoanAccountCharges",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Status",
                table: "LoanAccountCharges",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.CreateTable(
                name: "LoanScheduleRevisions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    LoanAccountId = table.Column<Guid>(type: "uuid", nullable: false),
                    RevisionNumber = table.Column<int>(type: "integer", nullable: false),
                    Reason = table.Column<string>(type: "text", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    CreatedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    ScheduleJson = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LoanScheduleRevisions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_LoanScheduleRevisions_LoanAccounts_LoanAccountId",
                        column: x => x.LoanAccountId,
                        principalTable: "LoanAccounts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LoanScheduleRevisions_InstitutionId_LoanAccountId_RevisionN~",
                table: "LoanScheduleRevisions",
                columns: new[] { "InstitutionId", "LoanAccountId", "RevisionNumber" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_LoanScheduleRevisions_LoanAccountId",
                table: "LoanScheduleRevisions",
                column: "LoanAccountId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LoanScheduleRevisions");

            migrationBuilder.DropColumn(
                name: "BlockedAmountMinorUnits",
                table: "SavingsAccounts");

            migrationBuilder.DropColumn(
                name: "AmountPaid",
                table: "LoanAccountCharges");

            migrationBuilder.DropColumn(
                name: "DueDate",
                table: "LoanAccountCharges");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "LoanAccountCharges");
        }
    }
}
