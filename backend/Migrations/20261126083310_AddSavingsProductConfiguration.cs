using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddSavingsProductConfiguration : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "AccountName",
                table: "SavingsProducts",
                type: "character varying(128)",
                maxLength: 128,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "AccountNumber",
                table: "SavingsProducts",
                type: "character varying(32)",
                maxLength: 32,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "AddChargesOnTransfer",
                table: "SavingsProducts",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "GeneralLedgerCode",
                table: "SavingsProducts",
                type: "character varying(64)",
                maxLength: 64,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "InterestPayoutAccountName",
                table: "SavingsProducts",
                type: "character varying(128)",
                maxLength: 128,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "InterestPayoutGeneralLedgerCode",
                table: "SavingsProducts",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "SavingsProductCharges",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    SavingsProductId = table.Column<Guid>(type: "uuid", nullable: false),
                    TransactionType = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ChargeName = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    Occurance = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ChargeFeeType = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    ComponentType = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    Value = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SavingsProductCharges", x => x.Id);
                    table.ForeignKey(
                        name: "FK_SavingsProductCharges_SavingsProducts_SavingsProductId",
                        column: x => x.SavingsProductId,
                        principalTable: "SavingsProducts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SavingsProducts_InstitutionId_AccountNumber",
                table: "SavingsProducts",
                columns: new[] { "InstitutionId", "AccountNumber" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Clients_InstitutionId_MemberNo",
                table: "Clients",
                columns: new[] { "InstitutionId", "MemberNo" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_SavingsProductCharges_InstitutionId_SavingsProductId_SortOr~",
                table: "SavingsProductCharges",
                columns: new[] { "InstitutionId", "SavingsProductId", "SortOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_SavingsProductCharges_SavingsProductId",
                table: "SavingsProductCharges",
                column: "SavingsProductId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SavingsProductCharges");

            migrationBuilder.DropIndex(
                name: "IX_SavingsProducts_InstitutionId_AccountNumber",
                table: "SavingsProducts");

            migrationBuilder.DropIndex(
                name: "IX_Clients_InstitutionId_MemberNo",
                table: "Clients");

            migrationBuilder.DropColumn(
                name: "AccountName",
                table: "SavingsProducts");

            migrationBuilder.DropColumn(
                name: "AccountNumber",
                table: "SavingsProducts");

            migrationBuilder.DropColumn(
                name: "AddChargesOnTransfer",
                table: "SavingsProducts");

            migrationBuilder.DropColumn(
                name: "GeneralLedgerCode",
                table: "SavingsProducts");

            migrationBuilder.DropColumn(
                name: "InterestPayoutAccountName",
                table: "SavingsProducts");

            migrationBuilder.DropColumn(
                name: "InterestPayoutGeneralLedgerCode",
                table: "SavingsProducts");
        }
    }
}
