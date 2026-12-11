using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddBankReconciliation : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "ChargesDueMinorUnits",
                table: "LoanScheduleInstallments",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "ChargesPaidMinorUnits",
                table: "LoanScheduleInstallments",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "PenaltiesDueMinorUnits",
                table: "LoanScheduleInstallments",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "PenaltiesPaidMinorUnits",
                table: "LoanScheduleInstallments",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.CreateTable(
                name: "BankReconciliationMatches",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    BankStatementLineId = table.Column<Guid>(type: "uuid", nullable: false),
                    JournalLineId = table.Column<Guid>(type: "uuid", nullable: true),
                    FinancialTransactionId = table.Column<Guid>(type: "uuid", nullable: true),
                    MatchedAmountMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    MatchType = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    Notes = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    CreatedByUserId = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BankReconciliationMatches", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "BankStatementLines",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    CashBankAccountId = table.Column<Guid>(type: "uuid", nullable: false),
                    StatementDate = table.Column<DateOnly>(type: "date", nullable: false),
                    ValueDate = table.Column<DateOnly>(type: "date", nullable: false),
                    Reference = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    Description = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: false),
                    AmountMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    ExceptionReason = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ImportedByUserId = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BankStatementLines", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_BankReconciliationMatches_BankStatementLineId",
                table: "BankReconciliationMatches",
                column: "BankStatementLineId");

            migrationBuilder.CreateIndex(
                name: "IX_BankReconciliationMatches_InstitutionId_BankStatementLineId",
                table: "BankReconciliationMatches",
                columns: new[] { "InstitutionId", "BankStatementLineId" });

            migrationBuilder.CreateIndex(
                name: "IX_BankStatementLines_InstitutionId_CashBankAccountId_ValueDate",
                table: "BankStatementLines",
                columns: new[] { "InstitutionId", "CashBankAccountId", "ValueDate" });

            migrationBuilder.CreateIndex(
                name: "IX_BankStatementLines_InstitutionId_Reference",
                table: "BankStatementLines",
                columns: new[] { "InstitutionId", "Reference" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "BankReconciliationMatches");

            migrationBuilder.DropTable(
                name: "BankStatementLines");

            migrationBuilder.DropColumn(
                name: "ChargesDueMinorUnits",
                table: "LoanScheduleInstallments");

            migrationBuilder.DropColumn(
                name: "ChargesPaidMinorUnits",
                table: "LoanScheduleInstallments");

            migrationBuilder.DropColumn(
                name: "PenaltiesDueMinorUnits",
                table: "LoanScheduleInstallments");

            migrationBuilder.DropColumn(
                name: "PenaltiesPaidMinorUnits",
                table: "LoanScheduleInstallments");
        }
    }
}
