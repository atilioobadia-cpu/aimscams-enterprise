using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class LinkLoanApplicationToLoanAccount : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "LoanApplicationId",
                table: "LoanAccounts",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_LoanAccounts_InstitutionId_LoanApplicationId",
                table: "LoanAccounts",
                columns: new[] { "InstitutionId", "LoanApplicationId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_LoanAccounts_InstitutionId_LoanApplicationId",
                table: "LoanAccounts");

            migrationBuilder.DropColumn(
                name: "LoanApplicationId",
                table: "LoanAccounts");
        }
    }
}
