using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddTellerCashCloseRecords : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "TellerCashCloseRecords",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    TellerUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    BranchId = table.Column<Guid>(type: "uuid", nullable: false),
                    TellerLedgerId = table.Column<Guid>(type: "uuid", nullable: false),
                    OverageLedgerId = table.Column<Guid>(type: "uuid", nullable: false),
                    ShortageLedgerId = table.Column<Guid>(type: "uuid", nullable: false),
                    ExpectedCashMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    CountedCashMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    VarianceMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    ValueDate = table.Column<DateOnly>(type: "date", nullable: false),
                    TransactionId = table.Column<Guid>(type: "uuid", nullable: true),
                    Status = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    SourceReference = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    IdempotencyKey = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    RequestFingerprint = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_TellerCashCloseRecords", x => x.Id);
                    table.ForeignKey(
                        name: "FK_TellerCashCloseRecords_AspNetUsers_TellerUserId",
                        column: x => x.TellerUserId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_TellerCashCloseRecords_Branches_BranchId",
                        column: x => x.BranchId,
                        principalTable: "Branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_TellerCashCloseRecords_FinancialTransactions_TransactionId",
                        column: x => x.TransactionId,
                        principalTable: "FinancialTransactions",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_TellerCashCloseRecords_BranchId",
                table: "TellerCashCloseRecords",
                column: "BranchId");

            migrationBuilder.CreateIndex(
                name: "IX_TellerCashCloseRecords_InstitutionId_IdempotencyKey",
                table: "TellerCashCloseRecords",
                columns: new[] { "InstitutionId", "IdempotencyKey" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_TellerCashCloseRecords_InstitutionId_TellerUserId_Status",
                table: "TellerCashCloseRecords",
                columns: new[] { "InstitutionId", "TellerUserId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_TellerCashCloseRecords_TellerUserId",
                table: "TellerCashCloseRecords",
                column: "TellerUserId");

            migrationBuilder.CreateIndex(
                name: "IX_TellerCashCloseRecords_TransactionId",
                table: "TellerCashCloseRecords",
                column: "TransactionId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "TellerCashCloseRecords");
        }
    }
}
