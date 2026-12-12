using System;
using Aimscams.Enterprise.Api;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations;

[DbContext(typeof(EnterpriseDbContext))]
[Migration("20261124090000_AddInterBranchLedgerSetting")]
public partial class AddInterBranchLedgerSetting : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<Guid>(
            name: "InterBranchLedgerId",
            table: "AccountingSettings",
            type: "uuid",
            nullable: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "InterBranchLedgerId",
            table: "AccountingSettings");
    }
}
