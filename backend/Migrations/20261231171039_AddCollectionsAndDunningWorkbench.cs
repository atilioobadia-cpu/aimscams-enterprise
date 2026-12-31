using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddCollectionsAndDunningWorkbench : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "CollectionActivityLogs",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    CollectionCaseId = table.Column<Guid>(type: "uuid", nullable: false),
                    Channel = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    Outcome = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    Notes = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    NextActionDate = table.Column<DateOnly>(type: "date", nullable: true),
                    OutboxMessageId = table.Column<Guid>(type: "uuid", nullable: true),
                    ActorUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    ActorName = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    LoggedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CollectionActivityLogs", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "CollectionCases",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    BranchId = table.Column<Guid>(type: "uuid", nullable: true),
                    LoanAccountId = table.Column<Guid>(type: "uuid", nullable: false),
                    ClientId = table.Column<Guid>(type: "uuid", nullable: false),
                    CaseNumber = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    Status = table.Column<string>(type: "character varying(24)", maxLength: 24, nullable: false),
                    Priority = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    AgingBucket = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    DaysPastDue = table.Column<int>(type: "integer", nullable: false),
                    OverdueAmountMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    AssignedOfficerId = table.Column<Guid>(type: "uuid", nullable: true),
                    AssignedOfficerName = table.Column<string>(type: "character varying(160)", maxLength: 160, nullable: true),
                    NextFollowUpDate = table.Column<DateOnly>(type: "date", nullable: true),
                    Summary = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    OpenedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    ResolvedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    CreatedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    xmin = table.Column<uint>(type: "xid", rowVersion: true, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CollectionCases", x => x.Id);
                    table.CheckConstraint("CK_CollectionCase_DaysPastDue", "\"DaysPastDue\" >= 0");
                    table.CheckConstraint("CK_CollectionCase_Overdue", "\"OverdueAmountMinorUnits\" >= 0");
                });

            migrationBuilder.CreateTable(
                name: "CollectionPromisesToPay",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    CollectionCaseId = table.Column<Guid>(type: "uuid", nullable: false),
                    LoanAccountId = table.Column<Guid>(type: "uuid", nullable: false),
                    PromisedAmountMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    PromisedDate = table.Column<DateOnly>(type: "date", nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    ActualPaidMinorUnits = table.Column<long>(type: "bigint", nullable: false),
                    Notes = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: true),
                    CreatedByUserId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CollectionPromisesToPay", x => x.Id);
                    table.CheckConstraint("CK_CollectionPromise_Amount", "\"PromisedAmountMinorUnits\" > 0");
                    table.CheckConstraint("CK_CollectionPromise_Paid", "\"ActualPaidMinorUnits\" >= 0");
                });

            migrationBuilder.CreateTable(
                name: "DunningRules",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    MinDaysPastDue = table.Column<int>(type: "integer", nullable: false),
                    MaxDaysPastDue = table.Column<int>(type: "integer", nullable: true),
                    Channel = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    FrequencyDays = table.Column<int>(type: "integer", nullable: false),
                    MessageTemplate = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: false),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    AutoEscalate = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DunningRules", x => x.Id);
                    table.CheckConstraint("CK_DunningRule_Frequency", "\"FrequencyDays\" >= 1");
                    table.CheckConstraint("CK_DunningRule_MinDpd", "\"MinDaysPastDue\" >= 1");
                });

            migrationBuilder.CreateIndex(
                name: "IX_CollectionActivityLogs_InstitutionId_CollectionCaseId_Logge~",
                table: "CollectionActivityLogs",
                columns: new[] { "InstitutionId", "CollectionCaseId", "LoggedAt" });

            migrationBuilder.CreateIndex(
                name: "IX_CollectionCases_InstitutionId_CaseNumber",
                table: "CollectionCases",
                columns: new[] { "InstitutionId", "CaseNumber" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_CollectionCases_InstitutionId_LoanAccountId",
                table: "CollectionCases",
                columns: new[] { "InstitutionId", "LoanAccountId" });

            migrationBuilder.CreateIndex(
                name: "IX_CollectionCases_InstitutionId_Status_Priority",
                table: "CollectionCases",
                columns: new[] { "InstitutionId", "Status", "Priority" });

            migrationBuilder.CreateIndex(
                name: "IX_CollectionPromisesToPay_InstitutionId_CollectionCaseId",
                table: "CollectionPromisesToPay",
                columns: new[] { "InstitutionId", "CollectionCaseId" });

            migrationBuilder.CreateIndex(
                name: "IX_CollectionPromisesToPay_InstitutionId_Status_PromisedDate",
                table: "CollectionPromisesToPay",
                columns: new[] { "InstitutionId", "Status", "PromisedDate" });

            migrationBuilder.CreateIndex(
                name: "IX_DunningRules_InstitutionId_IsActive_MinDaysPastDue",
                table: "DunningRules",
                columns: new[] { "InstitutionId", "IsActive", "MinDaysPastDue" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CollectionActivityLogs");

            migrationBuilder.DropTable(
                name: "CollectionCases");

            migrationBuilder.DropTable(
                name: "CollectionPromisesToPay");

            migrationBuilder.DropTable(
                name: "DunningRules");
        }
    }
}
