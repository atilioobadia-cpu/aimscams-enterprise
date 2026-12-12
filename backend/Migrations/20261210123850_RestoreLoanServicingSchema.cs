using Aimscams.Enterprise.Api;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations;

[DbContext(typeof(EnterpriseDbContext))]
[Migration("20261210123850_RestoreLoanServicingSchema")]
public partial class RestoreLoanServicingSchema : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // Existing guarantees and charges require a reviewed data migration.
        migrationBuilder.Sql("""
            DO $$
            BEGIN
                IF EXISTS (SELECT 1 FROM "LoanAccountCharges")
                   OR EXISTS (SELECT 1 FROM "LoanGuarantors") THEN
                    RAISE EXCEPTION 'Existing charges or guarantees require an approved migration before loan servicing schema can be added.';
                END IF;
            END $$;
            """);

        migrationBuilder.AddColumn<long>("BlockedAmountMinorUnits", "SavingsAccounts", type: "bigint", nullable: false, defaultValue: 0L);
        migrationBuilder.AddColumn<bool>("CreateStandingInstructionAtDisbursement", "LoanProducts", type: "boolean", nullable: false, defaultValue: false);
        migrationBuilder.AddColumn<bool>("CreateStandingInstructionAtDisbursement", "LoanAccounts", type: "boolean", nullable: false, defaultValue: false);
        migrationBuilder.AddColumn<decimal>("AmountPaid", "LoanAccountCharges", type: "numeric", nullable: false, defaultValue: 0m);
        migrationBuilder.AddColumn<DateOnly>("DueDate", "LoanAccountCharges", type: "date", nullable: true);
        migrationBuilder.AddColumn<string>("Status", "LoanAccountCharges", type: "text", nullable: false, defaultValue: "");

        migrationBuilder.Sql("""
            CREATE TABLE "LoanCollaterals" (
                "Id" uuid PRIMARY KEY, "InstitutionId" uuid NOT NULL,
                "LoanAccountId" uuid NOT NULL REFERENCES "LoanAccounts" ("Id") ON DELETE CASCADE,
                "AssetName" text NOT NULL, "Type" text NOT NULL, "CurrentValuation" numeric NOT NULL,
                "BlockAmount" numeric NOT NULL, "IsReleased" boolean NOT NULL,
                "ReleasedAt" timestamp with time zone, "Comment" text, "CreatedAt" timestamp with time zone NOT NULL
            );
            CREATE INDEX "IX_LoanCollaterals_InstitutionId_LoanAccountId" ON "LoanCollaterals" ("InstitutionId", "LoanAccountId");
            CREATE INDEX "IX_LoanCollaterals_LoanAccountId" ON "LoanCollaterals" ("LoanAccountId");

            CREATE TABLE "LoanDisbursementDetails" (
                "Id" uuid PRIMARY KEY, "InstitutionId" uuid NOT NULL,
                "LoanAccountId" uuid NOT NULL REFERENCES "LoanAccounts" ("Id") ON DELETE CASCADE,
                "ExpectedDisbursementDate" date NOT NULL, "ActualDisbursementDate" date,
                "PrincipalMinorUnits" bigint NOT NULL, "ManagementFeeMinorUnits" bigint NOT NULL,
                "Status" text NOT NULL, "CreatedAt" timestamp with time zone NOT NULL
            );
            CREATE INDEX "IX_LoanDisbursementDetails_InstitutionId_LoanAccountId" ON "LoanDisbursementDetails" ("InstitutionId", "LoanAccountId");
            CREATE INDEX "IX_LoanDisbursementDetails_LoanAccountId" ON "LoanDisbursementDetails" ("LoanAccountId");

            CREATE TABLE "LoanInterestRecalculationDetails" (
                "Id" uuid PRIMARY KEY, "InstitutionId" uuid NOT NULL,
                "LoanAccountId" uuid NOT NULL REFERENCES "LoanAccounts" ("Id") ON DELETE CASCADE,
                "IsEnabled" boolean NOT NULL, "RecalculationFrequency" text NOT NULL,
                "LastRecalculatedAt" timestamp with time zone, "RecalculatedInterestMinorUnits" bigint NOT NULL,
                "Notes" text
            );
            CREATE UNIQUE INDEX "IX_LoanInterestRecalculationDetails_LoanAccountId" ON "LoanInterestRecalculationDetails" ("LoanAccountId");

            CREATE TABLE "LoanOfficerAssignmentHistories" (
                "Id" uuid PRIMARY KEY, "InstitutionId" uuid NOT NULL,
                "LoanAccountId" uuid NOT NULL REFERENCES "LoanAccounts" ("Id") ON DELETE CASCADE,
                "LoanOfficerId" uuid, "LoanOfficerName" text NOT NULL,
                "StartDate" timestamp with time zone NOT NULL, "EndDate" timestamp with time zone,
                "AssignedByUserId" uuid, "CreatedAt" timestamp with time zone NOT NULL
            );
            CREATE INDEX "IX_LoanOfficerAssignmentHistories_InstitutionId_LoanAccountId" ON "LoanOfficerAssignmentHistories" ("InstitutionId", "LoanAccountId");
            CREATE INDEX "IX_LoanOfficerAssignmentHistories_LoanAccountId" ON "LoanOfficerAssignmentHistories" ("LoanAccountId");

            CREATE TABLE "LoanScheduleRevisions" (
                "Id" uuid PRIMARY KEY, "InstitutionId" uuid NOT NULL,
                "LoanAccountId" uuid NOT NULL REFERENCES "LoanAccounts" ("Id") ON DELETE CASCADE,
                "RevisionNumber" integer NOT NULL, "Reason" text NOT NULL,
                "CreatedAt" timestamp with time zone NOT NULL, "CreatedByUserId" uuid NOT NULL,
                "ScheduleJson" text NOT NULL
            );
            CREATE UNIQUE INDEX "IX_LoanScheduleRevisions_InstitutionId_LoanAccountId_RevisionN~" ON "LoanScheduleRevisions" ("InstitutionId", "LoanAccountId", "RevisionNumber");
            CREATE INDEX "IX_LoanScheduleRevisions_LoanAccountId" ON "LoanScheduleRevisions" ("LoanAccountId");

            CREATE TABLE "StandingInstructions" (
                "Id" uuid PRIMARY KEY, "InstitutionId" uuid NOT NULL,
                "LoanAccountId" uuid NOT NULL REFERENCES "LoanAccounts" ("Id") ON DELETE CASCADE,
                "Rule" text NOT NULL, "ProductChargeName" text NOT NULL, "SourceProduct" text NOT NULL,
                "SourceAccount" text NOT NULL, "Status" text NOT NULL,
                "LastExecutedAt" timestamp with time zone, "ExecutionCount" integer NOT NULL,
                "CreatedAt" timestamp with time zone NOT NULL
            );
            CREATE INDEX "IX_StandingInstructions_InstitutionId_LoanAccountId" ON "StandingInstructions" ("InstitutionId", "LoanAccountId");
            CREATE INDEX "IX_StandingInstructions_LoanAccountId" ON "StandingInstructions" ("LoanAccountId");
            """);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
        => throw new NotSupportedException("Use a reviewed forward migration or restore a verified backup.");
}
