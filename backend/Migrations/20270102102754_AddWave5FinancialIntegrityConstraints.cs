using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddWave5FinancialIntegrityConstraints : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<uint>(
                name: "xmin",
                table: "RestructuringApplications",
                type: "xid",
                rowVersion: true,
                nullable: false,
                defaultValue: 0u);

            migrationBuilder.AddColumn<uint>(
                name: "xmin",
                table: "OverpaymentRecords",
                type: "xid",
                rowVersion: true,
                nullable: false,
                defaultValue: 0u);

            migrationBuilder.AddColumn<Guid>(
                name: "CounterpartyShareAccountId",
                table: "FinancialTransactions",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "IdempotencyKey",
                table: "CollectionSheetBatches",
                type: "character varying(128)",
                maxLength: 128,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_TellerCashCloseRecords_OnePendingPerTeller",
                table: "TellerCashCloseRecords",
                columns: new[] { "InstitutionId", "TellerUserId" },
                unique: true,
                filter: "\"Status\" = 'PendingApproval'");

            migrationBuilder.CreateIndex(
                name: "IX_FinancialTransactions_OneActiveReversal",
                table: "FinancialTransactions",
                columns: new[] { "InstitutionId", "ReversalOfId" },
                unique: true,
                filter: "\"ReversalOfId\" IS NOT NULL AND \"Status\" IN ('PENDING_APPROVAL', 'POSTED')");

            migrationBuilder.CreateIndex(
                name: "IX_CollectionSheetBatches_IdempotencyKey",
                table: "CollectionSheetBatches",
                columns: new[] { "InstitutionId", "IdempotencyKey" },
                unique: true,
                filter: "\"IdempotencyKey\" IS NOT NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_TellerCashCloseRecords_OnePendingPerTeller",
                table: "TellerCashCloseRecords");

            migrationBuilder.DropIndex(
                name: "IX_FinancialTransactions_OneActiveReversal",
                table: "FinancialTransactions");

            migrationBuilder.DropIndex(
                name: "IX_CollectionSheetBatches_IdempotencyKey",
                table: "CollectionSheetBatches");

            migrationBuilder.DropColumn(
                name: "xmin",
                table: "RestructuringApplications");

            migrationBuilder.DropColumn(
                name: "xmin",
                table: "OverpaymentRecords");

            migrationBuilder.DropColumn(
                name: "CounterpartyShareAccountId",
                table: "FinancialTransactions");

            migrationBuilder.DropColumn(
                name: "IdempotencyKey",
                table: "CollectionSheetBatches");
        }
    }
}
