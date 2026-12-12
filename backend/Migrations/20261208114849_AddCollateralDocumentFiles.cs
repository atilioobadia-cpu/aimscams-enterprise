using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddCollateralDocumentFiles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "DocumentContentType",
                table: "LoanApplicationCollaterals",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<byte[]>(
                name: "DocumentData",
                table: "LoanApplicationCollaterals",
                type: "bytea",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DocumentFileName",
                table: "LoanApplicationCollaterals",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "DocumentContentType",
                table: "LoanApplicationCollaterals");

            migrationBuilder.DropColumn(
                name: "DocumentData",
                table: "LoanApplicationCollaterals");

            migrationBuilder.DropColumn(
                name: "DocumentFileName",
                table: "LoanApplicationCollaterals");
        }
    }
}
