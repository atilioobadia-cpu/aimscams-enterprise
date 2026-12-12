using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddLoanProvisioningRules : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "LoanProvisioningRules",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Name = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    Description = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LoanProvisioningRules", x => x.Id);
                    table.CheckConstraint("CK_LoanProvisioningRule_Status", "\"Status\" IN ('ACTIVE', 'INACTIVE')");
                });

            migrationBuilder.CreateTable(
                name: "LoanProvisioningCriteria",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    RuleId = table.Column<Guid>(type: "uuid", nullable: false),
                    Category = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    DaysFrom = table.Column<int>(type: "integer", nullable: false),
                    DaysTo = table.Column<int>(type: "integer", nullable: true),
                    RateBasisPoints = table.Column<int>(type: "integer", nullable: false),
                    LiabilityLedgerId = table.Column<Guid>(type: "uuid", nullable: false),
                    ExpenseLedgerId = table.Column<Guid>(type: "uuid", nullable: false),
                    IncomeLedgerId = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LoanProvisioningCriteria", x => x.Id);
                    table.CheckConstraint("CK_LoanProvisioningCriterion_Range", "\"DaysFrom\" >= 0 AND (\"DaysTo\" IS NULL OR \"DaysTo\" >= \"DaysFrom\")");
                    table.CheckConstraint("CK_LoanProvisioningCriterion_Rate", "\"RateBasisPoints\" >= 0 AND \"RateBasisPoints\" <= 10000");
                    table.ForeignKey(
                        name: "FK_LoanProvisioningCriteria_CoaLedgers_ExpenseLedgerId",
                        column: x => x.ExpenseLedgerId,
                        principalTable: "CoaLedgers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_LoanProvisioningCriteria_CoaLedgers_IncomeLedgerId",
                        column: x => x.IncomeLedgerId,
                        principalTable: "CoaLedgers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_LoanProvisioningCriteria_CoaLedgers_LiabilityLedgerId",
                        column: x => x.LiabilityLedgerId,
                        principalTable: "CoaLedgers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_LoanProvisioningCriteria_LoanProvisioningRules_RuleId",
                        column: x => x.RuleId,
                        principalTable: "LoanProvisioningRules",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LoanProvisioningCriteria_ExpenseLedgerId",
                table: "LoanProvisioningCriteria",
                column: "ExpenseLedgerId");

            migrationBuilder.CreateIndex(
                name: "IX_LoanProvisioningCriteria_IncomeLedgerId",
                table: "LoanProvisioningCriteria",
                column: "IncomeLedgerId");

            migrationBuilder.CreateIndex(
                name: "IX_LoanProvisioningCriteria_InstitutionId_RuleId_DaysFrom",
                table: "LoanProvisioningCriteria",
                columns: new[] { "InstitutionId", "RuleId", "DaysFrom" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_LoanProvisioningCriteria_LiabilityLedgerId",
                table: "LoanProvisioningCriteria",
                column: "LiabilityLedgerId");

            migrationBuilder.CreateIndex(
                name: "IX_LoanProvisioningCriteria_RuleId",
                table: "LoanProvisioningCriteria",
                column: "RuleId");

            migrationBuilder.CreateIndex(
                name: "IX_LoanProvisioningRules_InstitutionId_Code",
                table: "LoanProvisioningRules",
                columns: new[] { "InstitutionId", "Code" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_LoanProvisioningRules_InstitutionId_Status",
                table: "LoanProvisioningRules",
                columns: new[] { "InstitutionId", "Status" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LoanProvisioningCriteria");

            migrationBuilder.DropTable(
                name: "LoanProvisioningRules");
        }
    }
}
