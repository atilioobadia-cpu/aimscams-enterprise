using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class GrantSharesPermissionsToExistingRoles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                INSERT INTO "RoleAccessGrants" ("Id", "RoleId", "InstitutionId", "BranchId", "Permission", "InstitutionWide")
                SELECT gen_random_uuid(), g."RoleId", g."InstitutionId", g."BranchId", m.target_perm, g."InstitutionWide"
                FROM "RoleAccessGrants" g
                JOIN (VALUES
                    ('savings.view', 'shares.view'),
                    ('savings.create', 'shares.create'),
                    ('savings.edit', 'shares.edit')
                ) AS m(source_perm, target_perm)
                  ON g."Permission" = m.source_perm
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM "RoleAccessGrants" existing
                    WHERE existing."InstitutionId" = g."InstitutionId"
                      AND existing."RoleId" = g."RoleId"
                      AND existing."Permission" = m.target_perm
                      AND existing."InstitutionWide" = g."InstitutionWide"
                      AND existing."BranchId" IS NOT DISTINCT FROM g."BranchId"
                );
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {

        }
    }
}
