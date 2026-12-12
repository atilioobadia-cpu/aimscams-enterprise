using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddRoleAccessGrants : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "RoleAccessGrants",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    RoleId = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    BranchId = table.Column<Guid>(type: "uuid", nullable: true),
                    Permission = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    InstitutionWide = table.Column<bool>(type: "boolean", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RoleAccessGrants", x => x.Id);
                    table.CheckConstraint("CK_RoleAccessGrant_Institution", "\"InstitutionId\" <> '00000000-0000-0000-0000-000000000000'");
                    table.CheckConstraint("CK_RoleAccessGrant_Permission", "length(trim(\"Permission\")) > 0");
                    table.CheckConstraint("CK_RoleAccessGrant_Scope", "(\"InstitutionWide\" AND \"BranchId\" IS NULL) OR (NOT \"InstitutionWide\" AND \"BranchId\" IS NOT NULL AND \"BranchId\" <> '00000000-0000-0000-0000-000000000000')");
                    table.ForeignKey(
                        name: "FK_RoleAccessGrants_AspNetRoles_RoleId",
                        column: x => x.RoleId,
                        principalTable: "AspNetRoles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_RoleAccessGrants_InstitutionId_RoleId_Permission",
                table: "RoleAccessGrants",
                columns: new[] { "InstitutionId", "RoleId", "Permission" });

            migrationBuilder.CreateIndex(
                name: "IX_RoleAccessGrants_RoleId",
                table: "RoleAccessGrants",
                column: "RoleId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "RoleAccessGrants");
        }
    }
}
