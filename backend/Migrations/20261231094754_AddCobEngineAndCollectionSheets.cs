using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddCobEngineAndCollectionSheets : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "CobExecutionRuns",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    BusinessDate = table.Column<DateOnly>(type: "date", nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    TriggerSource = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    ActorUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    StartedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    CompletedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    Error = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CobExecutionRuns", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CobStepRuns",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    CobExecutionRunId = table.Column<Guid>(type: "uuid", nullable: false),
                    BusinessDate = table.Column<DateOnly>(type: "date", nullable: false),
                    StepOrder = table.Column<int>(type: "integer", nullable: false),
                    StepName = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    ItemsProcessed = table.Column<int>(type: "integer", nullable: false),
                    Summary = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    Error = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: true),
                    ExecutedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CobStepRuns", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CollectionSheetBatches",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    BranchId = table.Column<Guid>(type: "uuid", nullable: false),
                    GroupId = table.Column<Guid>(type: "uuid", nullable: false),
                    MeetingDate = table.Column<DateOnly>(type: "date", nullable: false),
                    SettlementLedgerId = table.Column<Guid>(type: "uuid", nullable: false),
                    TotalLoanCollectedMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    TotalSavingsCollectedMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    AttendanceCount = table.Column<int>(type: "integer", nullable: false),
                    SubmittedTransactionCount = table.Column<int>(type: "integer", nullable: false),
                    Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    MakerUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CollectionSheetBatches", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "InstitutionBusinessDates",
                columns: table => new
                {
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    CurrentBusinessDate = table.Column<DateOnly>(type: "date", nullable: false),
                    CobStatus = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    LastCobCompletedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    LastCobRunId = table.Column<Guid>(type: "uuid", nullable: true),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InstitutionBusinessDates", x => x.InstitutionId);
                });

            migrationBuilder.CreateIndex(
                name: "IX_CobExecutionRuns_InstitutionId_StartedAt",
                table: "CobExecutionRuns",
                columns: new[] { "InstitutionId", "StartedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_CobStepRuns_InstitutionId_BusinessDate_StepName",
                table: "CobStepRuns",
                columns: new[] { "InstitutionId", "BusinessDate", "StepName" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CollectionSheetBatches_InstitutionId_GroupId_MeetingDate",
                table: "CollectionSheetBatches",
                columns: new[] { "InstitutionId", "GroupId", "MeetingDate" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CobExecutionRuns");

            migrationBuilder.DropTable(
                name: "CobStepRuns");

            migrationBuilder.DropTable(
                name: "CollectionSheetBatches");

            migrationBuilder.DropTable(
                name: "InstitutionBusinessDates");
        }
    }
}
