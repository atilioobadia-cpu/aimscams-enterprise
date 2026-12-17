using Aimscams.Enterprise.Api;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

namespace Aimscams.Enterprise.Api.Migrations;

[DbContext(typeof(EnterpriseDbContext))]
[Migration("20261213150000_AddMembershipPolicyConfiguration")]
public sealed class AddMembershipPolicyConfiguration : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "ConfigurationJson",
            table: "MembershipPolicies",
            type: "jsonb",
            nullable: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "ConfigurationJson",
            table: "MembershipPolicies");
    }
}
