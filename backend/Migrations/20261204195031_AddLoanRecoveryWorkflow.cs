using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddLoanRecoveryWorkflow : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<long>(
                name: "AccruedInterestMinorUnits",
                table: "LoanAccounts",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<DateOnly>(
                name: "NonAccrualSince",
                table: "LoanAccounts",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "RecoveredAfterWriteOffMinorUnits",
                table: "LoanAccounts",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<long>(
                name: "SuspendedInterestMinorUnits",
                table: "LoanAccounts",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<DateOnly>(
                name: "WrittenOffAt",
                table: "LoanAccounts",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "WrittenOffPrincipalMinorUnits",
                table: "LoanAccounts",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.AddColumn<Guid>(
                name: "LoanRecoveryNoticeId",
                table: "FinancialTransactions",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "LoanRecoveryNotices",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    LoanAccountId = table.Column<Guid>(type: "uuid", nullable: false),
                    IssuedOn = table.Column<DateOnly>(type: "date", nullable: false),
                    EarliestRecoveryOn = table.Column<DateOnly>(type: "date", nullable: false),
                    DeliveryMethod = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    EvidenceReference = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    IssuedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LoanRecoveryNotices", x => x.Id);
                    table.ForeignKey(
                        name: "FK_LoanRecoveryNotices_LoanAccounts_LoanAccountId",
                        column: x => x.LoanAccountId,
                        principalTable: "LoanAccounts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LoanRecoveryNotices_InstitutionId_LoanAccountId_IssuedOn",
                table: "LoanRecoveryNotices",
                columns: new[] { "InstitutionId", "LoanAccountId", "IssuedOn" });

            migrationBuilder.CreateIndex(
                name: "IX_LoanRecoveryNotices_LoanAccountId",
                table: "LoanRecoveryNotices",
                column: "LoanAccountId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LoanRecoveryNotices");

            migrationBuilder.DropColumn(
                name: "AccruedInterestMinorUnits",
                table: "LoanAccounts");

            migrationBuilder.DropColumn(
                name: "NonAccrualSince",
                table: "LoanAccounts");

            migrationBuilder.DropColumn(
                name: "RecoveredAfterWriteOffMinorUnits",
                table: "LoanAccounts");

            migrationBuilder.DropColumn(
                name: "SuspendedInterestMinorUnits",
                table: "LoanAccounts");

            migrationBuilder.DropColumn(
                name: "WrittenOffAt",
                table: "LoanAccounts");

            migrationBuilder.DropColumn(
                name: "WrittenOffPrincipalMinorUnits",
                table: "LoanAccounts");

            migrationBuilder.DropColumn(
                name: "LoanRecoveryNoticeId",
                table: "FinancialTransactions");
        }
    }
}
