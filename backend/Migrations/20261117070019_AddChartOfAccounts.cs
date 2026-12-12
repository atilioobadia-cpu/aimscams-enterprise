using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddChartOfAccounts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "CoaGroups",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    ParentGroupId = table.Column<Guid>(type: "uuid", nullable: true),
                    Name = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    Code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    GroupType = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CoaGroups", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CoaGroups_CoaGroups_ParentGroupId",
                        column: x => x.ParentGroupId,
                        principalTable: "CoaGroups",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "CoaLedgers",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    GroupId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    Code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    Description = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CoaLedgers", x => x.Id);
                    table.ForeignKey(
                        name: "FK_CoaLedgers_CoaGroups_GroupId",
                        column: x => x.GroupId,
                        principalTable: "CoaGroups",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_CoaGroups_InstitutionId_Code",
                table: "CoaGroups",
                columns: new[] { "InstitutionId", "Code" });

            migrationBuilder.CreateIndex(
                name: "IX_CoaGroups_InstitutionId_ParentGroupId",
                table: "CoaGroups",
                columns: new[] { "InstitutionId", "ParentGroupId" });

            migrationBuilder.CreateIndex(
                name: "IX_CoaGroups_ParentGroupId",
                table: "CoaGroups",
                column: "ParentGroupId");

            migrationBuilder.CreateIndex(
                name: "IX_CoaLedgers_GroupId",
                table: "CoaLedgers",
                column: "GroupId");

            migrationBuilder.CreateIndex(
                name: "IX_CoaLedgers_InstitutionId_Code",
                table: "CoaLedgers",
                columns: new[] { "InstitutionId", "Code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CoaLedgers_InstitutionId_GroupId",
                table: "CoaLedgers",
                columns: new[] { "InstitutionId", "GroupId" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CoaLedgers");

            migrationBuilder.DropTable(
                name: "CoaGroups");
        }
    }
}
