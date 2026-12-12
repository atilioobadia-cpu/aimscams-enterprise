using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class FirstAdministratorBootstrap : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "BootstrapRecords",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false),
                    AdministratorId = table.Column<Guid>(type: "uuid", nullable: false),
                    DatabaseOperator = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BootstrapRecords", x => x.Id);
                    table.CheckConstraint("CK_BootstrapRecord_Singleton", "\"Id\" = 1");
                    table.ForeignKey(
                        name: "FK_BootstrapRecords_AspNetUsers_AdministratorId",
                        column: x => x.AdministratorId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_BootstrapRecords_AdministratorId",
                table: "BootstrapRecords",
                column: "AdministratorId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "BootstrapRecords");
        }
    }
}
