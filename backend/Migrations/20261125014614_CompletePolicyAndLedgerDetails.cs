using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class CompletePolicyAndLedgerDetails : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "BankCashAccountId",
                table: "CoaLedgers",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "CategoryId",
                table: "CoaLedgers",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "MaturityDate",
                table: "CoaLedgers",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Notes",
                table: "CoaLedgers",
                type: "character varying(2048)",
                maxLength: 2048,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "OpeningBalanceDc",
                table: "CoaLedgers",
                type: "character varying(8)",
                maxLength: 8,
                nullable: false,
                defaultValue: "Debit");

            migrationBuilder.AddColumn<long>(
                name: "OpeningBalanceMinorUnits",
                table: "CoaLedgers",
                type: "bigint",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "OpeningDate",
                table: "CoaLedgers",
                type: "date",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "Reconciliation",
                table: "CoaLedgers",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<Guid>(
                name: "MembershipPolicyId",
                table: "Clients",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "CreditProductPolicies",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Name = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    Description = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    ContentJson = table.Column<string>(type: "jsonb", nullable: true),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CreditProductPolicies", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Holidays",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    BranchId = table.Column<Guid>(type: "uuid", nullable: true),
                    Name = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    HolidayDate = table.Column<DateOnly>(type: "date", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Holidays", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Holidays_Branches_BranchId",
                        column: x => x.BranchId,
                        principalTable: "Branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "MembershipPolicies",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    Code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Description = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    MemberType = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    IsSavings = table.Column<bool>(type: "boolean", nullable: false),
                    IsShares = table.Column<bool>(type: "boolean", nullable: false),
                    IsFees = table.Column<bool>(type: "boolean", nullable: false),
                    IsMemberActivation = table.Column<bool>(type: "boolean", nullable: false),
                    SelfOnboardingPolicy = table.Column<bool>(type: "boolean", nullable: false),
                    MinNextOfKin = table.Column<int>(type: "integer", nullable: false),
                    MaxNextOfKin = table.Column<int>(type: "integer", nullable: false),
                    DormantDays = table.Column<int>(type: "integer", nullable: false),
                    AllowWithdraw = table.Column<bool>(type: "boolean", nullable: false),
                    AutoActiveUponDeposit = table.Column<bool>(type: "boolean", nullable: false),
                    EnableMemberVerification = table.Column<bool>(type: "boolean", nullable: false),
                    VerificationType = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_MembershipPolicies", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_CoaLedgers_BankCashAccountId",
                table: "CoaLedgers",
                column: "BankCashAccountId");

            migrationBuilder.CreateIndex(
                name: "IX_CoaLedgers_CategoryId",
                table: "CoaLedgers",
                column: "CategoryId");

            migrationBuilder.CreateIndex(
                name: "IX_Clients_MembershipPolicyId",
                table: "Clients",
                column: "MembershipPolicyId");

            migrationBuilder.CreateIndex(
                name: "IX_CreditProductPolicies_InstitutionId_Code",
                table: "CreditProductPolicies",
                columns: new[] { "InstitutionId", "Code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CreditProductPolicies_InstitutionId_Status",
                table: "CreditProductPolicies",
                columns: new[] { "InstitutionId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_Holidays_BranchId",
                table: "Holidays",
                column: "BranchId");

            migrationBuilder.CreateIndex(
                name: "IX_Holidays_InstitutionId_HolidayDate",
                table: "Holidays",
                columns: new[] { "InstitutionId", "HolidayDate" });

            migrationBuilder.CreateIndex(
                name: "IX_MembershipPolicies_InstitutionId_Code",
                table: "MembershipPolicies",
                columns: new[] { "InstitutionId", "Code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_MembershipPolicies_InstitutionId_Name",
                table: "MembershipPolicies",
                columns: new[] { "InstitutionId", "Name" },
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_Clients_MembershipPolicies_MembershipPolicyId",
                table: "Clients",
                column: "MembershipPolicyId",
                principalTable: "MembershipPolicies",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_CoaLedgers_AccountingCategories_CategoryId",
                table: "CoaLedgers",
                column: "CategoryId",
                principalTable: "AccountingCategories",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_CoaLedgers_CashBankAccounts_BankCashAccountId",
                table: "CoaLedgers",
                column: "BankCashAccountId",
                principalTable: "CashBankAccounts",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Clients_MembershipPolicies_MembershipPolicyId",
                table: "Clients");

            migrationBuilder.DropForeignKey(
                name: "FK_CoaLedgers_AccountingCategories_CategoryId",
                table: "CoaLedgers");

            migrationBuilder.DropForeignKey(
                name: "FK_CoaLedgers_CashBankAccounts_BankCashAccountId",
                table: "CoaLedgers");

            migrationBuilder.DropTable(
                name: "CreditProductPolicies");

            migrationBuilder.DropTable(
                name: "Holidays");

            migrationBuilder.DropTable(
                name: "MembershipPolicies");

            migrationBuilder.DropIndex(
                name: "IX_CoaLedgers_BankCashAccountId",
                table: "CoaLedgers");

            migrationBuilder.DropIndex(
                name: "IX_CoaLedgers_CategoryId",
                table: "CoaLedgers");

            migrationBuilder.DropIndex(
                name: "IX_Clients_MembershipPolicyId",
                table: "Clients");

            migrationBuilder.DropColumn(
                name: "BankCashAccountId",
                table: "CoaLedgers");

            migrationBuilder.DropColumn(
                name: "CategoryId",
                table: "CoaLedgers");

            migrationBuilder.DropColumn(
                name: "MaturityDate",
                table: "CoaLedgers");

            migrationBuilder.DropColumn(
                name: "Notes",
                table: "CoaLedgers");

            migrationBuilder.DropColumn(
                name: "OpeningBalanceDc",
                table: "CoaLedgers");

            migrationBuilder.DropColumn(
                name: "OpeningBalanceMinorUnits",
                table: "CoaLedgers");

            migrationBuilder.DropColumn(
                name: "OpeningDate",
                table: "CoaLedgers");

            migrationBuilder.DropColumn(
                name: "Reconciliation",
                table: "CoaLedgers");

            migrationBuilder.DropColumn(
                name: "MembershipPolicyId",
                table: "Clients");
        }
    }
}
