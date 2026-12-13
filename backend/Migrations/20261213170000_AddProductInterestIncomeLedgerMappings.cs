using Aimscams.Enterprise.Api;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Aimscams.Enterprise.Api.Migrations;

[DbContext(typeof(EnterpriseDbContext))]
[Migration("20261213170000_AddProductInterestIncomeLedgerMappings")]
public sealed class AddProductInterestIncomeLedgerMappings : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<Guid>(
            name: "InterestIncomeLedgerId",
            table: "LoanProducts",
            type: "uuid",
            nullable: true);

        migrationBuilder.AddColumn<Guid>(
            name: "InterestIncomeLedgerId",
            table: "LoanAccounts",
            type: "uuid",
            nullable: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "InterestIncomeLedgerId", table: "LoanAccounts");
        migrationBuilder.DropColumn(name: "InterestIncomeLedgerId", table: "LoanProducts");
    }
}
