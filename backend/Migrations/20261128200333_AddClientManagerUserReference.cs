using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddClientManagerUserReference : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "ClientManagerUserId",
                table: "Clients",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Clients_ClientManagerUserId",
                table: "Clients",
                column: "ClientManagerUserId");

            migrationBuilder.AddForeignKey(
                name: "FK_Clients_AspNetUsers_ClientManagerUserId",
                table: "Clients",
                column: "ClientManagerUserId",
                principalTable: "AspNetUsers",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Clients_AspNetUsers_ClientManagerUserId",
                table: "Clients");

            migrationBuilder.DropIndex(
                name: "IX_Clients_ClientManagerUserId",
                table: "Clients");

            migrationBuilder.DropColumn(
                name: "ClientManagerUserId",
                table: "Clients");
        }
    }
}
