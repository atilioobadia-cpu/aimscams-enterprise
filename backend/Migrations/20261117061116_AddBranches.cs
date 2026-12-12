using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddBranches : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Branches",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Code = table.Column<string>(type: "character varying(15)", maxLength: 15, nullable: false),
                    AddressLine = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: true),
                    Region = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    District = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    Ward = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    NumberOfEmployees = table.Column<int>(type: "integer", nullable: false),
                    LedgerCode = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: true),
                    IsDefault = table.Column<bool>(type: "boolean", nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    ClosedOn = table.Column<DateOnly>(type: "date", nullable: true),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Branches", x => x.Id);
                    table.CheckConstraint("CK_Branch_Employees", "\"NumberOfEmployees\" >= 0");
                    table.CheckConstraint("CK_Branch_Institution", "\"InstitutionId\" <> '00000000-0000-0000-0000-000000000000'");
                });

            migrationBuilder.CreateTable(
                name: "BranchScheduleDays",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    BranchId = table.Column<Guid>(type: "uuid", nullable: false),
                    Day = table.Column<int>(type: "integer", nullable: false),
                    IsOpen = table.Column<bool>(type: "boolean", nullable: false),
                    OpenMinute = table.Column<int>(type: "integer", nullable: false),
                    CloseMinute = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BranchScheduleDays", x => x.Id);
                    table.CheckConstraint("CK_BranchScheduleDay_Hours", "NOT \"IsOpen\" OR (\"OpenMinute\" >= 0 AND \"CloseMinute\" <= 1440 AND \"CloseMinute\" > \"OpenMinute\")");
                    table.ForeignKey(
                        name: "FK_BranchScheduleDays_Branches_BranchId",
                        column: x => x.BranchId,
                        principalTable: "Branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "BranchSpecialDates",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    BranchId = table.Column<Guid>(type: "uuid", nullable: false),
                    Date = table.Column<DateOnly>(type: "date", nullable: false),
                    Name = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    IsClosed = table.Column<bool>(type: "boolean", nullable: false),
                    OpenMinute = table.Column<int>(type: "integer", nullable: true),
                    CloseMinute = table.Column<int>(type: "integer", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_BranchSpecialDates", x => x.Id);
                    table.CheckConstraint("CK_BranchSpecialDate_Hours", "\"IsClosed\" OR (\"OpenMinute\" IS NOT NULL AND \"CloseMinute\" IS NOT NULL AND \"CloseMinute\" > \"OpenMinute\")");
                    table.ForeignKey(
                        name: "FK_BranchSpecialDates_Branches_BranchId",
                        column: x => x.BranchId,
                        principalTable: "Branches",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Branches_InstitutionId_Code",
                table: "Branches",
                columns: new[] { "InstitutionId", "Code" });

            migrationBuilder.CreateIndex(
                name: "IX_Branches_InstitutionId_IsActive",
                table: "Branches",
                columns: new[] { "InstitutionId", "IsActive" });

            migrationBuilder.CreateIndex(
                name: "IX_Branches_InstitutionId_Name",
                table: "Branches",
                columns: new[] { "InstitutionId", "Name" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_BranchScheduleDays_BranchId_Day",
                table: "BranchScheduleDays",
                columns: new[] { "BranchId", "Day" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_BranchSpecialDates_BranchId_Date",
                table: "BranchSpecialDates",
                columns: new[] { "BranchId", "Date" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "BranchScheduleDays");

            migrationBuilder.DropTable(
                name: "BranchSpecialDates");

            migrationBuilder.DropTable(
                name: "Branches");
        }
    }
}
