using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddShareCapitalLifecycleAndDividends : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "Type",
                table: "ShareTransactions",
                type: "character varying(24)",
                maxLength: 24,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AlterColumn<string>(
                name: "Reference",
                table: "ShareTransactions",
                type: "character varying(128)",
                maxLength: 128,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ActorUserId",
                table: "ShareTransactions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "FinancialTransactionId",
                table: "ShareTransactions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Status",
                table: "ShareTransactions",
                type: "character varying(24)",
                maxLength: 24,
                nullable: false,
                defaultValue: "POSTED");

            migrationBuilder.AddColumn<DateOnly>(
                name: "ValueDate",
                table: "ShareTransactions",
                type: "date",
                nullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "ShareAccounts",
                type: "character varying(24)",
                maxLength: 24,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AlterColumn<string>(
                name: "AccountNumber",
                table: "ShareAccounts",
                type: "character varying(64)",
                maxLength: 64,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "text");

            migrationBuilder.AddColumn<Guid>(
                name: "BranchId",
                table: "ShareAccounts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ShareProductId",
                table: "ShareAccounts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<uint>(
                name: "xmin",
                table: "ShareAccounts",
                type: "xid",
                rowVersion: true,
                nullable: false,
                defaultValue: 0u);

            migrationBuilder.AddColumn<Guid>(
                name: "ShareAccountId",
                table: "FinancialTransactions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ShareDividendDeclarationId",
                table: "FinancialTransactions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ShareDividendPayoutId",
                table: "FinancialTransactions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ShareOperation",
                table: "FinancialTransactions",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<long>(
                name: "ShareUnits",
                table: "FinancialTransactions",
                type: "bigint",
                nullable: false,
                defaultValue: 0L);

            migrationBuilder.CreateTable(
                name: "ShareDividendDeclarations",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    BranchId = table.Column<Guid>(type: "uuid", nullable: true),
                    ShareProductId = table.Column<Guid>(type: "uuid", nullable: false),
                    FinancialYearLabel = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    CutoffDate = table.Column<DateOnly>(type: "date", nullable: false),
                    RatePercent = table.Column<decimal>(type: "numeric(9,4)", precision: 9, scale: 4, nullable: false),
                    TotalPayoutMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    MakerUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    CheckerUserId = table.Column<Guid>(type: "uuid", nullable: true),
                    DeclarationTransactionId = table.Column<Guid>(type: "uuid", nullable: true),
                    Reason = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ApprovedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    PaidAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ShareDividendDeclarations", x => x.Id);
                    table.CheckConstraint("CK_ShareDividendDeclaration_Rate", "\"RatePercent\" > 0");
                    table.CheckConstraint("CK_ShareDividendDeclaration_Total", "\"TotalPayoutMinorUnits\" > 0");
                });

            migrationBuilder.CreateTable(
                name: "ShareDividendPayouts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    DeclarationId = table.Column<Guid>(type: "uuid", nullable: false),
                    ShareAccountId = table.Column<Guid>(type: "uuid", nullable: false),
                    ClientId = table.Column<Guid>(type: "uuid", nullable: false),
                    EligibleUnits = table.Column<long>(type: "bigint", nullable: false),
                    AmountMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    PayoutTransactionId = table.Column<Guid>(type: "uuid", nullable: true),
                    PaidAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ShareDividendPayouts", x => x.Id);
                    table.CheckConstraint("CK_ShareDividendPayout_Amount", "\"AmountMinorUnits\" > 0");
                });

            migrationBuilder.CreateTable(
                name: "ShareProducts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    Description = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    ParValueMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    MinimumUnits = table.Column<long>(type: "bigint", nullable: false),
                    MaximumUnits = table.Column<long>(type: "bigint", nullable: false),
                    LockInDays = table.Column<int>(type: "integer", nullable: false),
                    ShareCapitalLedgerId = table.Column<Guid>(type: "uuid", nullable: false),
                    DividendPayableLedgerId = table.Column<Guid>(type: "uuid", nullable: true),
                    RetainedEarningsLedgerId = table.Column<Guid>(type: "uuid", nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ShareProducts", x => x.Id);
                    table.CheckConstraint("CK_ShareProduct_LockIn", "\"LockInDays\" >= 0");
                    table.CheckConstraint("CK_ShareProduct_ParValue", "\"ParValueMinorUnits\" > 0");
                    table.CheckConstraint("CK_ShareProduct_Units", "\"MinimumUnits\" >= 0 AND \"MaximumUnits\" >= 0 AND (\"MaximumUnits\" = 0 OR \"MaximumUnits\" >= \"MinimumUnits\")");
                });

            migrationBuilder.CreateIndex(
                name: "IX_ShareTransactions_FinancialTransactionId",
                table: "ShareTransactions",
                column: "FinancialTransactionId");

            migrationBuilder.CreateIndex(
                name: "IX_ShareTransactions_InstitutionId_ShareAccountId_CreatedAt",
                table: "ShareTransactions",
                columns: new[] { "InstitutionId", "ShareAccountId", "CreatedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_ShareAccounts_InstitutionId_AccountNumber",
                table: "ShareAccounts",
                columns: new[] { "InstitutionId", "AccountNumber" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ShareAccounts_InstitutionId_BranchId",
                table: "ShareAccounts",
                columns: new[] { "InstitutionId", "BranchId" });

            migrationBuilder.CreateIndex(
                name: "IX_ShareAccounts_InstitutionId_ClientId",
                table: "ShareAccounts",
                columns: new[] { "InstitutionId", "ClientId" });

            migrationBuilder.CreateIndex(
                name: "IX_ShareAccounts_InstitutionId_ShareProductId",
                table: "ShareAccounts",
                columns: new[] { "InstitutionId", "ShareProductId" });

            migrationBuilder.AddCheckConstraint(
                name: "CK_ShareAccount_TotalPaid",
                table: "ShareAccounts",
                sql: "\"TotalPaidMinorUnits\" >= 0");

            migrationBuilder.AddCheckConstraint(
                name: "CK_ShareAccount_Units",
                table: "ShareAccounts",
                sql: "\"Units\" >= 0");

            migrationBuilder.CreateIndex(
                name: "IX_ShareDividendDeclarations_InstitutionId_ShareProductId_Cuto~",
                table: "ShareDividendDeclarations",
                columns: new[] { "InstitutionId", "ShareProductId", "CutoffDate" });

            migrationBuilder.CreateIndex(
                name: "IX_ShareDividendPayouts_DeclarationId_ShareAccountId",
                table: "ShareDividendPayouts",
                columns: new[] { "DeclarationId", "ShareAccountId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ShareDividendPayouts_InstitutionId_Status",
                table: "ShareDividendPayouts",
                columns: new[] { "InstitutionId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_ShareProducts_InstitutionId_Name",
                table: "ShareProducts",
                columns: new[] { "InstitutionId", "Name" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ShareDividendDeclarations");

            migrationBuilder.DropTable(
                name: "ShareDividendPayouts");

            migrationBuilder.DropTable(
                name: "ShareProducts");

            migrationBuilder.DropIndex(
                name: "IX_ShareTransactions_FinancialTransactionId",
                table: "ShareTransactions");

            migrationBuilder.DropIndex(
                name: "IX_ShareTransactions_InstitutionId_ShareAccountId_CreatedAt",
                table: "ShareTransactions");

            migrationBuilder.DropIndex(
                name: "IX_ShareAccounts_InstitutionId_AccountNumber",
                table: "ShareAccounts");

            migrationBuilder.DropIndex(
                name: "IX_ShareAccounts_InstitutionId_BranchId",
                table: "ShareAccounts");

            migrationBuilder.DropIndex(
                name: "IX_ShareAccounts_InstitutionId_ClientId",
                table: "ShareAccounts");

            migrationBuilder.DropIndex(
                name: "IX_ShareAccounts_InstitutionId_ShareProductId",
                table: "ShareAccounts");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ShareAccount_TotalPaid",
                table: "ShareAccounts");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ShareAccount_Units",
                table: "ShareAccounts");

            migrationBuilder.DropColumn(
                name: "ActorUserId",
                table: "ShareTransactions");

            migrationBuilder.DropColumn(
                name: "FinancialTransactionId",
                table: "ShareTransactions");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "ShareTransactions");

            migrationBuilder.DropColumn(
                name: "ValueDate",
                table: "ShareTransactions");

            migrationBuilder.DropColumn(
                name: "BranchId",
                table: "ShareAccounts");

            migrationBuilder.DropColumn(
                name: "ShareProductId",
                table: "ShareAccounts");

            migrationBuilder.DropColumn(
                name: "xmin",
                table: "ShareAccounts");

            migrationBuilder.DropColumn(
                name: "ShareAccountId",
                table: "FinancialTransactions");

            migrationBuilder.DropColumn(
                name: "ShareDividendDeclarationId",
                table: "FinancialTransactions");

            migrationBuilder.DropColumn(
                name: "ShareDividendPayoutId",
                table: "FinancialTransactions");

            migrationBuilder.DropColumn(
                name: "ShareOperation",
                table: "FinancialTransactions");

            migrationBuilder.DropColumn(
                name: "ShareUnits",
                table: "FinancialTransactions");

            migrationBuilder.AlterColumn<string>(
                name: "Type",
                table: "ShareTransactions",
                type: "text",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(24)",
                oldMaxLength: 24);

            migrationBuilder.AlterColumn<string>(
                name: "Reference",
                table: "ShareTransactions",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(128)",
                oldMaxLength: 128,
                oldNullable: true);

            migrationBuilder.AlterColumn<string>(
                name: "Status",
                table: "ShareAccounts",
                type: "text",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(24)",
                oldMaxLength: 24);

            migrationBuilder.AlterColumn<string>(
                name: "AccountNumber",
                table: "ShareAccounts",
                type: "text",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(64)",
                oldMaxLength: 64);
        }
    }
}
