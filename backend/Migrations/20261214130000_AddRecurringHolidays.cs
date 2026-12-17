using Aimscams.Enterprise.Api;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Aimscams.Enterprise.Api.Migrations;

[DbContext(typeof(EnterpriseDbContext))]
[Migration("20261214130000_AddRecurringHolidays")]
public sealed class AddRecurringHolidays : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder) =>
        migrationBuilder.AddColumn<bool>(name: "IsRecurring", table: "Holidays", type: "boolean", nullable: false, defaultValue: false);

    protected override void Down(MigrationBuilder migrationBuilder) =>
        migrationBuilder.DropColumn(name: "IsRecurring", table: "Holidays");
}
