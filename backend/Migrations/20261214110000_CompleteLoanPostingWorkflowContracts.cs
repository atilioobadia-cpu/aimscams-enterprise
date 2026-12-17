using Aimscams.Enterprise.Api;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Aimscams.Enterprise.Api.Migrations;

[DbContext(typeof(EnterpriseDbContext))]
[Migration("20261214110000_CompleteLoanPostingWorkflowContracts")]
public sealed class CompleteLoanPostingWorkflowContracts : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<Guid>(name: "IncomeLedgerId", table: "LoanProductCharges", type: "uuid", nullable: true);
        migrationBuilder.AddColumn<Guid>(name: "IncomeLedgerId", table: "LoanAccountCharges", type: "uuid", nullable: true);
        migrationBuilder.AddColumn<Guid>(name: "LoanDisbursementDetailId", table: "FinancialTransactions", type: "uuid", nullable: true);
        migrationBuilder.AddColumn<Guid>(name: "FinancialTransactionId", table: "LoanDisbursementDetails", type: "uuid", nullable: true);
        migrationBuilder.AddColumn<Guid>(name: "BranchId", table: "StandingInstructions", type: "uuid", nullable: false, defaultValue: Guid.Empty);
        migrationBuilder.AddColumn<Guid>(name: "CreatedByUserId", table: "StandingInstructions", type: "uuid", nullable: false, defaultValue: Guid.Empty);
        migrationBuilder.AddColumn<long>(name: "AmountMinorUnits", table: "StandingInstructions", type: "bigint", nullable: false, defaultValue: 0L);
        migrationBuilder.AddColumn<string>(name: "Frequency", table: "StandingInstructions", type: "character varying(16)", maxLength: 16, nullable: false, defaultValue: "Monthly");
        migrationBuilder.AddColumn<int>(name: "Interval", table: "StandingInstructions", type: "integer", nullable: false, defaultValue: 1);
        migrationBuilder.AddColumn<DateOnly>(name: "NextExecutionDate", table: "StandingInstructions", type: "date", nullable: false, defaultValue: new DateOnly(1, 1, 1));
        migrationBuilder.AddColumn<Guid>(name: "SourceSavingsAccountId", table: "StandingInstructions", type: "uuid", nullable: false, defaultValue: Guid.Empty);
        migrationBuilder.AddColumn<string>(name: "ConsentReference", table: "StandingInstructions", type: "character varying(256)", maxLength: 256, nullable: false, defaultValue: "");
        migrationBuilder.AddColumn<Guid>(name: "PrincipalLedgerId", table: "StandingInstructions", type: "uuid", nullable: false, defaultValue: Guid.Empty);
        migrationBuilder.AddColumn<Guid>(name: "ChargeIncomeLedgerId", table: "StandingInstructions", type: "uuid", nullable: true);
        migrationBuilder.AddColumn<string>(name: "LastExecutionIdempotencyKey", table: "StandingInstructions", type: "character varying(160)", maxLength: 160, nullable: false, defaultValue: "");
        migrationBuilder.AddColumn<Guid>(name: "LastTransactionId", table: "StandingInstructions", type: "uuid", nullable: true);

        migrationBuilder.CreateIndex(name: "IX_LoanDisbursementDetails_FinancialTransactionId", table: "LoanDisbursementDetails", column: "FinancialTransactionId", unique: true);
        migrationBuilder.CreateIndex(name: "IX_FinancialTransactions_LoanDisbursementDetailId", table: "FinancialTransactions", column: "LoanDisbursementDetailId");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropIndex(name: "IX_FinancialTransactions_LoanDisbursementDetailId", table: "FinancialTransactions");
        migrationBuilder.DropIndex(name: "IX_LoanDisbursementDetails_FinancialTransactionId", table: "LoanDisbursementDetails");
        foreach (var column in new[] { "LastTransactionId", "LastExecutionIdempotencyKey", "ChargeIncomeLedgerId", "PrincipalLedgerId", "ConsentReference", "SourceSavingsAccountId", "NextExecutionDate", "Interval", "Frequency", "AmountMinorUnits", "CreatedByUserId", "BranchId" })
            migrationBuilder.DropColumn(name: column, table: "StandingInstructions");
        migrationBuilder.DropColumn(name: "FinancialTransactionId", table: "LoanDisbursementDetails");
        migrationBuilder.DropColumn(name: "LoanDisbursementDetailId", table: "FinancialTransactions");
        migrationBuilder.DropColumn(name: "IncomeLedgerId", table: "LoanAccountCharges");
        migrationBuilder.DropColumn(name: "IncomeLedgerId", table: "LoanProductCharges");
    }
}
