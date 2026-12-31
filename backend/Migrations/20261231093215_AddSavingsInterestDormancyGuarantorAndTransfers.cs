using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddSavingsInterestDormancyGuarantorAndTransfers : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "DormantDays",
                table: "SavingsProducts",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "InactiveDays",
                table: "SavingsProducts",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "InterestExpenseLedgerId",
                table: "SavingsProducts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "InterestPayableLedgerId",
                table: "SavingsProducts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "InterestPostingFrequency",
                table: "SavingsProducts",
                type: "character varying(16)",
                maxLength: 16,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "InterestRatePercent",
                table: "SavingsProducts",
                type: "numeric(9,4)",
                precision: 9,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<Guid>(
                name: "WithholdingTaxLedgerId",
                table: "SavingsProducts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "WithholdingTaxRatePercent",
                table: "SavingsProducts",
                type: "numeric(9,4)",
                precision: 9,
                scale: 4,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<long>(
                name: "AccruedInterestMinorUnits",
                table: "SavingsAccounts",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<Guid>(
                name: "BranchId",
                table: "SavingsAccounts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DormancyStatus",
                table: "SavingsAccounts",
                type: "character varying(16)",
                maxLength: 16,
                nullable: false,
                defaultValue: "ACTIVE");

            migrationBuilder.AddColumn<DateOnly>(
                name: "DormantSince",
                table: "SavingsAccounts",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "LastActivityDate",
                table: "SavingsAccounts",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "LastInterestAccrualDate",
                table: "SavingsAccounts",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "LastInterestPostedDate",
                table: "SavingsAccounts",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ConsentAt",
                table: "LoanGuarantors",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ConsentStatus",
                table: "LoanGuarantors",
                type: "character varying(16)",
                maxLength: 16,
                nullable: false,
                defaultValue: "CONFIRMED");

            migrationBuilder.AddColumn<long>(
                name: "EnforcedAmountMinorUnits",
                table: "LoanGuarantors",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ReleasedAt",
                table: "LoanGuarantors",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "SavingsAccountId",
                table: "LoanGuarantors",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Status",
                table: "LoanGuarantors",
                type: "character varying(16)",
                maxLength: 16,
                nullable: false,
                defaultValue: "ACTIVE");

            migrationBuilder.AddColumn<Guid>(
                name: "DestinationSavingsAccountId",
                table: "FinancialTransactions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "EnforcedGuarantorId",
                table: "FinancialTransactions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "LinkedInterBranchTransactionId",
                table: "FinancialTransactions",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "SavingsInterestRuns",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    AsOfDate = table.Column<DateOnly>(type: "date", nullable: false),
                    RunType = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    AccountsProcessed = table.Column<int>(type: "integer", nullable: false),
                    TotalInterestMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    TotalTaxMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    JournalEntryId = table.Column<Guid>(type: "uuid", nullable: true),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    ActorUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SavingsInterestRuns", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SavingsInterestRuns_InstitutionId_AsOfDate_RunType",
                table: "SavingsInterestRuns",
                columns: new[] { "InstitutionId", "AsOfDate", "RunType" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SavingsInterestRuns");

            migrationBuilder.DropColumn(
                name: "DormantDays",
                table: "SavingsProducts");

            migrationBuilder.DropColumn(
                name: "InactiveDays",
                table: "SavingsProducts");

            migrationBuilder.DropColumn(
                name: "InterestExpenseLedgerId",
                table: "SavingsProducts");

            migrationBuilder.DropColumn(
                name: "InterestPayableLedgerId",
                table: "SavingsProducts");

            migrationBuilder.DropColumn(
                name: "InterestPostingFrequency",
                table: "SavingsProducts");

            migrationBuilder.DropColumn(
                name: "InterestRatePercent",
                table: "SavingsProducts");

            migrationBuilder.DropColumn(
                name: "WithholdingTaxLedgerId",
                table: "SavingsProducts");

            migrationBuilder.DropColumn(
                name: "WithholdingTaxRatePercent",
                table: "SavingsProducts");

            migrationBuilder.DropColumn(
                name: "AccruedInterestMinorUnits",
                table: "SavingsAccounts");

            migrationBuilder.DropColumn(
                name: "BranchId",
                table: "SavingsAccounts");

            migrationBuilder.DropColumn(
                name: "DormancyStatus",
                table: "SavingsAccounts");

            migrationBuilder.DropColumn(
                name: "DormantSince",
                table: "SavingsAccounts");

            migrationBuilder.DropColumn(
                name: "LastActivityDate",
                table: "SavingsAccounts");

            migrationBuilder.DropColumn(
                name: "LastInterestAccrualDate",
                table: "SavingsAccounts");

            migrationBuilder.DropColumn(
                name: "LastInterestPostedDate",
                table: "SavingsAccounts");

            migrationBuilder.DropColumn(
                name: "ConsentAt",
                table: "LoanGuarantors");

            migrationBuilder.DropColumn(
                name: "ConsentStatus",
                table: "LoanGuarantors");

            migrationBuilder.DropColumn(
                name: "EnforcedAmountMinorUnits",
                table: "LoanGuarantors");

            migrationBuilder.DropColumn(
                name: "ReleasedAt",
                table: "LoanGuarantors");

            migrationBuilder.DropColumn(
                name: "SavingsAccountId",
                table: "LoanGuarantors");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "LoanGuarantors");

            migrationBuilder.DropColumn(
                name: "DestinationSavingsAccountId",
                table: "FinancialTransactions");

            migrationBuilder.DropColumn(
                name: "EnforcedGuarantorId",
                table: "FinancialTransactions");

            migrationBuilder.DropColumn(
                name: "LinkedInterBranchTransactionId",
                table: "FinancialTransactions");
        }
    }
}
