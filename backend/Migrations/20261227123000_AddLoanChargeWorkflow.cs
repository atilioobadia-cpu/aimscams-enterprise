using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddLoanChargeWorkflow : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "PaymentTransactionId",
                table: "LoanAccountCharges",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "ReversalTransactionId",
                table: "LoanAccountCharges",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "WaiverCheckerUserId",
                table: "LoanAccountCharges",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "WaiverMakerUserId",
                table: "LoanAccountCharges",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "WaiverReason",
                table: "LoanAccountCharges",
                type: "character varying(512)",
                maxLength: 512,
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "WaiverRequestedAt",
                table: "LoanAccountCharges",
                type: "timestamp with time zone",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(name: "PaymentTransactionId", table: "LoanAccountCharges");
            migrationBuilder.DropColumn(name: "ReversalTransactionId", table: "LoanAccountCharges");
            migrationBuilder.DropColumn(name: "WaiverCheckerUserId", table: "LoanAccountCharges");
            migrationBuilder.DropColumn(name: "WaiverMakerUserId", table: "LoanAccountCharges");
            migrationBuilder.DropColumn(name: "WaiverReason", table: "LoanAccountCharges");
            migrationBuilder.DropColumn(name: "WaiverRequestedAt", table: "LoanAccountCharges");
        }
    }
}
