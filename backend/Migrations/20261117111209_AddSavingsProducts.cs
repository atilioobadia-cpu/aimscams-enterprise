using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddSavingsProducts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SavingsProducts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    Type = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    Description = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    MinimumBalance = table.Column<decimal>(type: "numeric", nullable: false),
                    MinimumTransactionAmount = table.Column<decimal>(type: "numeric", nullable: false),
                    MaximumTransactionAmount = table.Column<decimal>(type: "numeric", nullable: false),
                    Permission = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: true),
                    AllowedAsGuarantor = table.Column<bool>(type: "boolean", nullable: false),
                    AllowedAsCollateral = table.Column<bool>(type: "boolean", nullable: false),
                    PrimaryAccount = table.Column<bool>(type: "boolean", nullable: false),
                    AllowedMultipleAccounts = table.Column<bool>(type: "boolean", nullable: false),
                    AllowInterestPayout = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SavingsProducts", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SavingsProducts_InstitutionId_Name",
                table: "SavingsProducts",
                columns: new[] { "InstitutionId", "Name" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SavingsProducts");
        }
    }
}
