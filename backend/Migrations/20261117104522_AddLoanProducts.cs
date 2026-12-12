using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aimscams.Enterprise.Api.Migrations
{
    /// <inheritdoc />
    public partial class AddLoanProducts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "LoanProducts",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    InstitutionId = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    Status = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    LoanType = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    MinimumLoanAmount = table.Column<decimal>(type: "numeric", nullable: false),
                    MaximumLoanAmount = table.Column<decimal>(type: "numeric", nullable: false),
                    TenureMin = table.Column<int>(type: "integer", nullable: false),
                    TenureMax = table.Column<int>(type: "integer", nullable: false),
                    TenureUnit = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    GracePeriod = table.Column<int>(type: "integer", nullable: false),
                    InterestOnGracePeriod = table.Column<bool>(type: "boolean", nullable: false),
                    MultiplierOnSavings = table.Column<int>(type: "integer", nullable: false),
                    MultiplierOnShares = table.Column<int>(type: "integer", nullable: false),
                    BeforeDueDateNotificationDays = table.Column<int>(type: "integer", nullable: false),
                    GracePeriodBeforeArrear = table.Column<int>(type: "integer", nullable: false),
                    OverDueDateNotificationDays = table.Column<int>(type: "integer", nullable: false),
                    DaysBeforeNPA = table.Column<int>(type: "integer", nullable: false),
                    AfterDefaultNotificationDays = table.Column<int>(type: "integer", nullable: false),
                    LoanProvisioning = table.Column<string>(type: "text", nullable: true),
                    EnableMultipleDisbursements = table.Column<bool>(type: "boolean", nullable: false),
                    EnableMultipleLoans = table.Column<bool>(type: "boolean", nullable: false),
                    QuickLoan = table.Column<bool>(type: "boolean", nullable: false),
                    ExcludeHolidaysOnArrears = table.Column<bool>(type: "boolean", nullable: false),
                    InterestRate = table.Column<decimal>(type: "numeric", nullable: false),
                    InterestRateType = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    InterestRateCalculationMethod = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    FixedYearlyInterest = table.Column<bool>(type: "boolean", nullable: false),
                    ConfigureType = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    AccrualInterestCalculationTerm = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    AccrueInterestAfterMaturity = table.Column<bool>(type: "boolean", nullable: false),
                    CapOnPrincipalBorrowed = table.Column<decimal>(type: "numeric", nullable: true),
                    RepaymentStrategy = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    AdvancePaymentStrategy = table.Column<string>(type: "text", nullable: true),
                    AdvancePaymentsAdjustment = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    PreClosureInterestCalculation = table.Column<string>(type: "text", nullable: true),
                    RecalculateInterestOnRepayment = table.Column<bool>(type: "boolean", nullable: false),
                    RecalculateInterestOnAccrual = table.Column<bool>(type: "boolean", nullable: false),
                    InterestCompoundingOn = table.Column<string>(type: "text", nullable: true),
                    Guarantors = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    MinimumGuarantors = table.Column<int>(type: "integer", nullable: false),
                    CollateralType = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    CollateralRatio = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LoanProducts", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "LoanProductCharges",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    LoanProductId = table.Column<Guid>(type: "uuid", nullable: false),
                    PaymentMode = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    PaymentUponLoanRepayment = table.Column<string>(type: "text", nullable: true),
                    ChargeName = table.Column<string>(type: "character varying(128)", maxLength: 128, nullable: false),
                    ChargeFeeType = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    Component = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    Value = table.Column<decimal>(type: "numeric", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LoanProductCharges", x => x.Id);
                    table.ForeignKey(
                        name: "FK_LoanProductCharges_LoanProducts_LoanProductId",
                        column: x => x.LoanProductId,
                        principalTable: "LoanProducts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_LoanProductCharges_LoanProductId",
                table: "LoanProductCharges",
                column: "LoanProductId");

            migrationBuilder.CreateIndex(
                name: "IX_LoanProducts_InstitutionId_Name",
                table: "LoanProducts",
                columns: new[] { "InstitutionId", "Name" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LoanProductCharges");

            migrationBuilder.DropTable(
                name: "LoanProducts");
        }
    }
}
