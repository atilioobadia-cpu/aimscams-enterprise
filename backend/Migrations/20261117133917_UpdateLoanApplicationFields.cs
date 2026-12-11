using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class UpdateLoanApplicationFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // The earlier loan migration created "Loans" but omitted the
            // "LoanApplications" table that this migration extends. Create the
            // pre-update shape when it is missing so a clean database can migrate.
            migrationBuilder.Sql("""
                CREATE TABLE IF NOT EXISTS "LoanApplications" (
                    "Id" uuid NOT NULL,
                    "ClientId" uuid NOT NULL,
                    "CreatedAt" timestamp with time zone NOT NULL,
                    "GracePeriod" integer NOT NULL,
                    "InstitutionId" uuid NOT NULL,
                    "InterestCalculationMethod" character varying(64) NOT NULL,
                    "InterestOnGracePeriod" boolean NOT NULL,
                    "InterestRate" numeric NOT NULL,
                    "InterestRatePeriod" character varying(32) NOT NULL,
                    "LoanOfficerId" uuid NOT NULL,
                    "LoanOfficerName" character varying(128) NOT NULL,
                    "MemberName" character varying(256) NOT NULL,
                    "PrincipalAmount" numeric NOT NULL,
                    "ProductId" uuid NOT NULL,
                    "ProductName" character varying(128) NOT NULL,
                    "Stage" character varying(64) NOT NULL,
                    "Status" character varying(16) NOT NULL,
                    "Tenure" integer NOT NULL,
                    "TenurePeriod" character varying(16) NOT NULL,
                    CONSTRAINT "PK_LoanApplications" PRIMARY KEY ("Id")
                );

                CREATE INDEX IF NOT EXISTS "IX_LoanApplications_InstitutionId_Status"
                    ON "LoanApplications" ("InstitutionId", "Status");
                """);

            migrationBuilder.RenameColumn(
                name: "InterestOnGracePeriod",
                table: "LoanApplications",
                newName: "InterestOnGrace");

            migrationBuilder.AddColumn<string>(
                name: "BankAccountName",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BankAccountNumber",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BankName",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "DebtCapacity",
                table: "LoanApplications",
                type: "numeric",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DisbursementPreference",
                table: "LoanApplications",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "EconomicSector",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "HasCollateral",
                table: "LoanApplications",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "HasGuarantor",
                table: "LoanApplications",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "InsiderRelationship",
                table: "LoanApplications",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "InstallmentStartDate",
                table: "LoanApplications",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MnoProvider",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MnoWalletNumber",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NomineeIdNumber",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NomineeName",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "NomineePercentage",
                table: "LoanApplications",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NomineePhone",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NomineeRelation",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "PaymentDestination",
                table: "LoanApplications",
                type: "text",
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "Purpose",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Remarks",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SubEconomicSector",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SubSubEconomicSector",
                table: "LoanApplications",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "UpdatedAt",
                table: "LoanApplications",
                type: "timestamp with time zone",
                nullable: false,
                defaultValue: new DateTimeOffset(new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified), new TimeSpan(0, 0, 0, 0, 0)));
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BankAccountName",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "BankAccountNumber",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "BankName",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "DebtCapacity",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "DisbursementPreference",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "EconomicSector",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "HasCollateral",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "HasGuarantor",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "InsiderRelationship",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "InstallmentStartDate",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "MnoProvider",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "MnoWalletNumber",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "NomineeIdNumber",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "NomineeName",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "NomineePercentage",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "NomineePhone",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "NomineeRelation",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "PaymentDestination",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "Purpose",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "Remarks",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "SubEconomicSector",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "SubSubEconomicSector",
                table: "LoanApplications");

            migrationBuilder.DropColumn(
                name: "UpdatedAt",
                table: "LoanApplications");

            migrationBuilder.RenameColumn(
                name: "InterestOnGrace",
                table: "LoanApplications",
                newName: "InterestOnGracePeriod");
        }
    }
}
