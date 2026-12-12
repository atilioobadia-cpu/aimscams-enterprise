using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class UpdateFinancialYearSchema : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_FinancialYears_InstitutionId_Name",
                table: "FinancialYears");

            migrationBuilder.RenameColumn(
                name: "StartDate",
                table: "FinancialYears",
                newName: "FyStart");

            migrationBuilder.RenameColumn(
                name: "Name",
                table: "FinancialYears",
                newName: "Label");

            migrationBuilder.RenameColumn(
                name: "IsCurrent",
                table: "FinancialYears",
                newName: "IsActive");

            migrationBuilder.RenameColumn(
                name: "EndDate",
                table: "FinancialYears",
                newName: "FyEnd");

            migrationBuilder.RenameIndex(
                name: "IX_FinancialYears_InstitutionId_IsCurrent",
                table: "FinancialYears",
                newName: "IX_FinancialYears_InstitutionId_IsActive");

            migrationBuilder.AddColumn<bool>(
                name: "AccountLocked",
                table: "FinancialYears",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Prefix",
                table: "FinancialYears",
                type: "character varying(32)",
                maxLength: 32,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TenantId",
                table: "FinancialYears",
                type: "character varying(64)",
                maxLength: 64,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_FinancialYears_InstitutionId_Label",
                table: "FinancialYears",
                columns: new[] { "InstitutionId", "Label" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_FinancialYears_InstitutionId_Label",
                table: "FinancialYears");

            migrationBuilder.DropColumn(
                name: "AccountLocked",
                table: "FinancialYears");

            migrationBuilder.DropColumn(
                name: "Prefix",
                table: "FinancialYears");

            migrationBuilder.DropColumn(
                name: "TenantId",
                table: "FinancialYears");

            migrationBuilder.RenameColumn(
                name: "Label",
                table: "FinancialYears",
                newName: "Name");

            migrationBuilder.RenameColumn(
                name: "IsActive",
                table: "FinancialYears",
                newName: "IsCurrent");

            migrationBuilder.RenameColumn(
                name: "FyStart",
                table: "FinancialYears",
                newName: "StartDate");

            migrationBuilder.RenameColumn(
                name: "FyEnd",
                table: "FinancialYears",
                newName: "EndDate");

            migrationBuilder.RenameIndex(
                name: "IX_FinancialYears_InstitutionId_IsActive",
                table: "FinancialYears",
                newName: "IX_FinancialYears_InstitutionId_IsCurrent");

            migrationBuilder.CreateIndex(
                name: "IX_FinancialYears_InstitutionId_Name",
                table: "FinancialYears",
                columns: new[] { "InstitutionId", "Name" },
                unique: true);
        }
    }
}
