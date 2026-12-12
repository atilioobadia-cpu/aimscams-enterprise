using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddLoanScheduleAndTransactionLinkage : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "BranchId",
                table: "LoanAccounts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "DisbursedPrincipalMinorUnits",
                table: "LoanAccounts",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<DateOnly>(
                name: "InstallmentStartDate",
                table: "LoanAccounts",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "ManagementFeeChargedMinorUnits",
                table: "LoanAccounts",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "RepaidPrincipalMinorUnits",
                table: "LoanAccounts",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<Guid>(
                name: "LoanAccountId",
                table: "FinancialTransactions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "LoanChargesMinorUnits",
                table: "FinancialTransactions",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "LoanInterestMinorUnits",
                table: "FinancialTransactions",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "LoanManagementFeeMinorUnits",
                table: "FinancialTransactions",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<string>(
                name: "LoanOperation",
                table: "FinancialTransactions",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "LoanPenaltiesMinorUnits",
                table: "FinancialTransactions",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "LoanPrincipalMinorUnits",
                table: "FinancialTransactions",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.CreateTable(
                name: "LoanScheduleInstallments",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    LoanAccountId = table.Column<Guid>(type: "uuid", nullable: false),
                    Sequence = table.Column<int>(type: "integer", nullable: false),
                    DueDate = table.Column<DateOnly>(type: "date", nullable: false),
                    PrincipalDueMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    InterestDueMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    PrincipalPaidMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    InterestPaidMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LoanScheduleInstallments", x => x.Id);
                    table.ForeignKey(
                        name: "FK_LoanScheduleInstallments_LoanAccounts_LoanAccountId",
                        column: x => x.LoanAccountId,
                        principalTable: "LoanAccounts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LoanAccounts_BranchId",
                table: "LoanAccounts",
                column: "BranchId");

            migrationBuilder.CreateIndex(
                name: "IX_LoanAccounts_InstitutionId_BranchId",
                table: "LoanAccounts",
                columns: new[] { "InstitutionId", "BranchId" });

            migrationBuilder.CreateIndex(
                name: "IX_FinancialTransactions_LoanAccountId",
                table: "FinancialTransactions",
                column: "LoanAccountId");

            migrationBuilder.CreateIndex(
                name: "IX_LoanScheduleInstallments_InstitutionId_LoanAccountId_Sequen~",
                table: "LoanScheduleInstallments",
                columns: new[] { "InstitutionId", "LoanAccountId", "Sequence" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_LoanScheduleInstallments_LoanAccountId",
                table: "LoanScheduleInstallments",
                column: "LoanAccountId");

            migrationBuilder.AddForeignKey(
                name: "FK_FinancialTransactions_LoanAccounts_LoanAccountId",
                table: "FinancialTransactions",
                column: "LoanAccountId",
                principalTable: "LoanAccounts",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_LoanAccounts_Branches_BranchId",
                table: "LoanAccounts",
                column: "BranchId",
                principalTable: "Branches",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_FinancialTransactions_LoanAccounts_LoanAccountId",
                table: "FinancialTransactions");

            migrationBuilder.DropForeignKey(
                name: "FK_LoanAccounts_Branches_BranchId",
                table: "LoanAccounts");

            migrationBuilder.DropTable(
                name: "LoanScheduleInstallments");

            migrationBuilder.DropIndex(
                name: "IX_LoanAccounts_BranchId",
                table: "LoanAccounts");

            migrationBuilder.DropIndex(
                name: "IX_LoanAccounts_InstitutionId_BranchId",
                table: "LoanAccounts");

            migrationBuilder.DropIndex(
                name: "IX_FinancialTransactions_LoanAccountId",
                table: "FinancialTransactions");

            migrationBuilder.DropColumn(
                name: "BranchId",
                table: "LoanAccounts");

            migrationBuilder.DropColumn(
                name: "DisbursedPrincipalMinorUnits",
                table: "LoanAccounts");

            migrationBuilder.DropColumn(
                name: "InstallmentStartDate",
                table: "LoanAccounts");

            migrationBuilder.DropColumn(
                name: "ManagementFeeChargedMinorUnits",
                table: "LoanAccounts");

            migrationBuilder.DropColumn(
                name: "RepaidPrincipalMinorUnits",
                table: "LoanAccounts");

            migrationBuilder.DropColumn(
                name: "LoanAccountId",
                table: "FinancialTransactions");

            migrationBuilder.DropColumn(
                name: "LoanChargesMinorUnits",
                table: "FinancialTransactions");

            migrationBuilder.DropColumn(
                name: "LoanInterestMinorUnits",
                table: "FinancialTransactions");

            migrationBuilder.DropColumn(
                name: "LoanManagementFeeMinorUnits",
                table: "FinancialTransactions");

            migrationBuilder.DropColumn(
                name: "LoanOperation",
                table: "FinancialTransactions");

            migrationBuilder.DropColumn(
                name: "LoanPenaltiesMinorUnits",
                table: "FinancialTransactions");

            migrationBuilder.DropColumn(
                name: "LoanPrincipalMinorUnits",
                table: "FinancialTransactions");
        }
    }
}
