using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddFinancialYearClosingMetadata : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ClosedAt",
                table: "FinancialYears",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ClosedByUserId",
                table: "FinancialYears",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ClosingJournalEntryId",
                table: "FinancialYears",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "LockedAt",
                table: "FinancialYears",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "LockedByUserId",
                table: "FinancialYears",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "NetIncomeMinorUnits",
                table: "FinancialYears",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "RetainedEarningsLedgerId",
                table: "FinancialYears",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_FinancialYears_InstitutionId_FyStart_FyEnd",
                table: "FinancialYears",
                columns: new[] { "InstitutionId", "FyStart", "FyEnd" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_FinancialYears_InstitutionId_FyStart_FyEnd",
                table: "FinancialYears");

            migrationBuilder.DropColumn(
                name: "ClosedAt",
                table: "FinancialYears");

            migrationBuilder.DropColumn(
                name: "ClosedByUserId",
                table: "FinancialYears");

            migrationBuilder.DropColumn(
                name: "ClosingJournalEntryId",
                table: "FinancialYears");

            migrationBuilder.DropColumn(
                name: "LockedAt",
                table: "FinancialYears");

            migrationBuilder.DropColumn(
                name: "LockedByUserId",
                table: "FinancialYears");

            migrationBuilder.DropColumn(
                name: "NetIncomeMinorUnits",
                table: "FinancialYears");

            migrationBuilder.DropColumn(
                name: "RetainedEarningsLedgerId",
                table: "FinancialYears");
        }
    }
}
