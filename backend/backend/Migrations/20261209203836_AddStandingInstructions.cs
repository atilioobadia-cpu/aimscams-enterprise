using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.backend.Migrations
{
    /// <inheritdoc />
    public partial class AddStandingInstructions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "StandingInstructions",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    LoanAccountId = table.Column<Guid>(type: "uuid", nullable: false),
                    Rule = table.Column<string>(type: "text", nullable: false),
                    ProductChargeName = table.Column<string>(type: "text", nullable: false),
                    SourceProduct = table.Column<string>(type: "text", nullable: false),
                    SourceAccount = table.Column<string>(type: "text", nullable: false),
                    Status = table.Column<string>(type: "text", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_StandingInstructions", x => x.Id);
                    table.ForeignKey(
                        name: "FK_StandingInstructions_LoanAccounts_LoanAccountId",
                        column: x => x.LoanAccountId,
                        principalTable: "LoanAccounts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_StandingInstructions_InstitutionId_LoanAccountId",
                table: "StandingInstructions",
                columns: new[] { "InstitutionId", "LoanAccountId" });

            migrationBuilder.CreateIndex(
                name: "IX_StandingInstructions_LoanAccountId",
                table: "StandingInstructions",
                column: "LoanAccountId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "StandingInstructions");
        }
    }
}
