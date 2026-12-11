using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <summary>
    /// Creates the loan account tables that the model declares but the original
    /// loan migration omitted. No financial behavior is introduced here.
    /// </summary>
    public partial class AddMissingLoanAccountTables : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                CREATE TABLE IF NOT EXISTS "LoanAccounts" (
                    "Id" uuid NOT NULL,
                    "InstitutionId" uuid NOT NULL,
                    "AccountNumber" character varying(32) NOT NULL,
                    "AccrualInterestCalculationTerm" text NOT NULL,
                    "AccrueInterestAfterMaturity" boolean NOT NULL,
                    "AdvancePaymentStrategy" text NULL,
                    "AdvancePaymentsAdjustment" text NOT NULL,
                    "AfterDefaultNotificationDays" integer NOT NULL,
                    "Balance" numeric NOT NULL,
                    "BeforeDueDateNotificationDays" integer NOT NULL,
                    "CapOnPrincipalBorrowed" numeric NULL,
                    "ClientId" uuid NOT NULL,
                    "CollateralRatio" integer NOT NULL,
                    "CollateralType" text NOT NULL,
                    "ConfigureType" text NOT NULL,
                    "CreatedAt" timestamp with time zone NOT NULL,
                    "DaysBeforeNPA" integer NOT NULL,
                    "EnableMultipleDisbursements" boolean NOT NULL,
                    "EnableMultipleLoans" boolean NOT NULL,
                    "ExcludeHolidaysOnArrears" boolean NOT NULL,
                    "FixedYearlyInterest" boolean NOT NULL,
                    "GracePeriod" integer NOT NULL,
                    "GracePeriodBeforeArrear" integer NOT NULL,
                    "Guarantors" text NOT NULL,
                    "InterestCompoundingOn" text NULL,
                    "InterestOnGracePeriod" boolean NOT NULL,
                    "InterestRate" numeric NOT NULL,
                    "InterestRateCalculationMethod" text NOT NULL,
                    "InterestRateType" text NOT NULL,
                    "LoanAmount" numeric NOT NULL,
                    "LoanOfficerId" uuid NOT NULL,
                    "LoanOfficerName" character varying(128) NOT NULL,
                    "LoanProvisioning" text NULL,
                    "MaximumLoanAmount" numeric NOT NULL,
                    "MemberName" character varying(256) NOT NULL,
                    "MinimumGuarantors" integer NOT NULL,
                    "MinimumLoanAmount" numeric NOT NULL,
                    "MultiplierOnSavings" integer NOT NULL,
                    "MultiplierOnShares" integer NOT NULL,
                    "OverDueDateNotificationDays" integer NOT NULL,
                    "OverdueDays" integer NOT NULL,
                    "PreClosureInterestCalculation" text NULL,
                    "ProductId" uuid NOT NULL,
                    "ProductName" character varying(128) NOT NULL,
                    "ProvisioningStatus" character varying(32) NULL,
                    "QuickLoan" boolean NOT NULL,
                    "RecalculateInterestOnAccrual" boolean NOT NULL,
                    "RecalculateInterestOnRepayment" boolean NOT NULL,
                    "RepaymentStrategy" text NOT NULL,
                    "Status" character varying(32) NOT NULL,
                    "Tenure" integer NOT NULL,
                    "TenureUnit" character varying(16) NOT NULL,
                    CONSTRAINT "PK_LoanAccounts" PRIMARY KEY ("Id"),
                    CONSTRAINT "AK_LoanAccounts_InstitutionId_AccountNumber" UNIQUE ("InstitutionId", "AccountNumber")
                );

                CREATE TABLE IF NOT EXISTS "LoanAccountCharges" (
                    "Id" uuid NOT NULL,
                    "LoanAccountId" uuid NOT NULL,
                    "PaymentMode" character varying(64) NOT NULL,
                    "PaymentUponLoanRepayment" text NULL,
                    "ChargeName" character varying(128) NOT NULL,
                    "ChargeFeeType" character varying(32) NOT NULL,
                    "Component" character varying(64) NOT NULL,
                    "Value" numeric NOT NULL,
                    CONSTRAINT "PK_LoanAccountCharges" PRIMARY KEY ("Id"),
                    CONSTRAINT "FK_LoanAccountCharges_LoanAccounts_LoanAccountId"
                        FOREIGN KEY ("LoanAccountId") REFERENCES "LoanAccounts" ("Id") ON DELETE CASCADE
                );

                CREATE INDEX IF NOT EXISTS "IX_LoanAccountCharges_LoanAccountId"
                    ON "LoanAccountCharges" ("LoanAccountId");
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(name: "LoanAccountCharges");
            migrationBuilder.DropTable(name: "LoanAccounts");
        }
    }
}
