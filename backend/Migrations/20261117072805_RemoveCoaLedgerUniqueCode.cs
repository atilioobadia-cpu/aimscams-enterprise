using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class RemoveCoaLedgerUniqueCode : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_CoaLedgers_InstitutionId_Code",
                table: "CoaLedgers");

            migrationBuilder.CreateIndex(
                name: "IX_CoaLedgers_InstitutionId_Code",
                table: "CoaLedgers",
                columns: new[] { "InstitutionId", "Code" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_CoaLedgers_InstitutionId_Code",
                table: "CoaLedgers");

            migrationBuilder.CreateIndex(
                name: "IX_CoaLedgers_InstitutionId_Code",
                table: "CoaLedgers",
                columns: new[] { "InstitutionId", "Code" },
                unique: true);
        }
    }
}
