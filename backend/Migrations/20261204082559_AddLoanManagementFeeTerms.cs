using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddLoanManagementFeeTerms : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "ManagementFeeLedgerId",
                table: "LoanProducts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "ManagementFeeRatePercent",
                table: "LoanProducts",
                type: "numeric",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ManagementFeeLedgerId",
                table: "LoanAccounts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "ManagementFeeRatePercent",
                table: "LoanAccounts",
                type: "numeric",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ManagementFeeLedgerId",
                table: "LoanProducts");

            migrationBuilder.DropColumn(
                name: "ManagementFeeRatePercent",
                table: "LoanProducts");

            migrationBuilder.DropColumn(
                name: "ManagementFeeLedgerId",
                table: "LoanAccounts");

            migrationBuilder.DropColumn(
                name: "ManagementFeeRatePercent",
                table: "LoanAccounts");
        }
    }
}
