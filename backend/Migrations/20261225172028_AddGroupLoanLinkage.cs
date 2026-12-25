using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddGroupLoanLinkage : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "GroupId",
                table: "LoanAccounts",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsJointLiability",
                table: "LoanAccounts",
                type: "boolean",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "GroupId",
                table: "LoanAccounts");

            migrationBuilder.DropColumn(
                name: "IsJointLiability",
                table: "LoanAccounts");
        }
    }
}
