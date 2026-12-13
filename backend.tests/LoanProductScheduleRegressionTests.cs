using Aimscams.Enterprise.Api.Access;

namespace Aimscams.Enterprise.Api.Tests;

public class LoanProductScheduleRegressionTests
{
    private static LoanAccount MakeProductLoan(string tenureUnit, int tenure, int tenureMin, int tenureMax) => new()
    {
        Id = Guid.NewGuid(),
        InstitutionId = Guid.NewGuid(),
        Tenure = tenure,
        TenureUnit = tenureUnit,
        InterestRate = 3.5m,
        InterestRateType = "Fixed",
        InterestRatePeriod = "Month",
        InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
        RepaymentStrategy = "Charges, Interest and Principal",
        GracePeriod = 0,
        InterestOnGracePeriod = false,
        ConfigureType = "Accrual",
        AccrualInterestCalculationTerm = "On Due Date",
        AccrueInterestAfterMaturity = false,
        FixedYearlyInterest = false,
        RecalculateInterestOnRepayment = false,
        RecalculateInterestOnAccrual = false,
        InterestCompoundingOn = null,
        CapOnPrincipalBorrowed = null,
        MinimumLoanAmount = 100000,
        MaximumLoanAmount = 10000000,
        EnableMultipleDisbursements = false,
    };

    [Theory]
    [InlineData("STAFF LOAN", "Months", 12, 100_007)]
    [InlineData("ASSET FINANCING", "Months", 12, 500_000)]
    [InlineData("EMERGENCY LOAN", "Months", 6, 50_000)]
    [InlineData("HOUSING LOAN", "Months", 60, 1_000_000)]
    public void Monthly_product_schedule_generates_valid_installments(string productName, string tenureUnit, int tenure, long principal)
    {
        var loan = MakeProductLoan(tenureUnit, tenure, 1, tenure);
        var disbursementDate = new DateOnly(2026, 1, 1);

        var schedule = LoanScheduleCalculator.BuildSchedule(loan, disbursementDate, principal);

        Assert.True(schedule.Count == tenure, $"{productName} schedule should contain {tenure} installments.");
        Assert.Equal(principal, schedule.Sum(item => item.PrincipalDueMinorUnits));
        Assert.All(schedule, item => Assert.True(item.PrincipalDueMinorUnits > 0));
        Assert.True(schedule.Sum(item => item.InterestDueMinorUnits) > 0);
        Assert.All(schedule, item => Assert.True(item.DueDate > disbursementDate));
    }

    [Theory]
    [InlineData("BUSINESS LOAN", "Weeks", 12, 200_000)]
    public void Weekly_product_schedule_generates_valid_installments(string productName, string tenureUnit, int tenure, long principal)
    {
        var loan = MakeProductLoan(tenureUnit, tenure, 4, 96);
        var disbursementDate = new DateOnly(2026, 1, 1);

        var schedule = LoanScheduleCalculator.BuildSchedule(loan, disbursementDate, principal);

        Assert.True(schedule.Count == tenure, $"{productName} schedule should contain {tenure} installments.");
        Assert.Equal(principal, schedule.Sum(item => item.PrincipalDueMinorUnits));
        Assert.All(schedule, item => Assert.True(item.PrincipalDueMinorUnits > 0));
        Assert.True(schedule.Sum(item => item.InterestDueMinorUnits) > 0);
        Assert.All(schedule, item => Assert.True(item.DueDate > disbursementDate));
    }

    [Theory]
    [InlineData("Year", "Fixed", 0)]
    [InlineData("Month", "Variable", 0)]
    [InlineData("Month", "Fixed", 1)]
    [InlineData("", "Fixed", 0)]
    public void Unsupported_product_terms_are_rejected(string ratePeriod, string rateType, int gracePeriod)
    {
        var loan = MakeProductLoan("Months", 4, 1, 12);
        loan.InterestRatePeriod = ratePeriod;
        loan.InterestRateType = rateType;
        loan.GracePeriod = gracePeriod;

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_000));
    }

    [Theory]
    [InlineData("Cash", "On Due Date", false, false, false, false)]
    [InlineData("Accrual", "On Disbursement", false, false, false, false)]
    [InlineData("Accrual", "On Due Date", true, false, false, false)]
    [InlineData("Accrual", "On Due Date", false, false, false, true)]
    public void Unsupported_accrual_settings_are_rejected(
        string configureType, string accrualTerm, bool afterMaturity,
        bool recalculateOnRepayment, bool recalculateOnAccrual, bool hasCompounding)
    {
        var loan = MakeProductLoan("Months", 4, 1, 12);
        loan.ConfigureType = configureType;
        loan.AccrualInterestCalculationTerm = accrualTerm;
        loan.AccrueInterestAfterMaturity = afterMaturity;
        loan.RecalculateInterestOnRepayment = recalculateOnRepayment;
        loan.RecalculateInterestOnAccrual = recalculateOnAccrual;
        loan.InterestCompoundingOn = hasCompounding ? "Monthly" : null;

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_000));
    }

    [Fact]
    public void Yearly_rate_period_is_rejected()
    {
        var loan = MakeProductLoan("Months", 4, 1, 12);
        loan.InterestRatePeriod = "Year";

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_000));
    }

    [Fact]
    public void Fixed_yearly_interest_is_rejected()
    {
        var loan = MakeProductLoan("Months", 4, 1, 12);
        loan.FixedYearlyInterest = true;

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_000));
    }

    [Fact]
    public void Cap_on_principal_borrowed_is_rejected()
    {
        var loan = MakeProductLoan("Months", 4, 1, 12);
        loan.CapOnPrincipalBorrowed = 75m;

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_000));
    }

    [Fact]
    public void Recalculate_on_accrual_is_rejected()
    {
        var loan = MakeProductLoan("Months", 4, 1, 12);
        loan.RecalculateInterestOnAccrual = true;

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_000));
    }

    [Fact]
    public void Compounding_on_is_rejected()
    {
        var loan = MakeProductLoan("Months", 4, 1, 12);
        loan.InterestCompoundingOn = "Monthly";

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_000));
    }

    [Fact]
    public void Accrue_after_maturity_is_rejected()
    {
        var loan = MakeProductLoan("Months", 4, 1, 12);
        loan.AccrueInterestAfterMaturity = true;

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_000));
    }

    [Fact]
    public void Positive_grace_period_is_rejected()
    {
        var loan = MakeProductLoan("Months", 4, 1, 12);
        loan.GracePeriod = 1;

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_000));
    }

    [Fact]
    public void Variable_interest_rate_type_is_rejected()
    {
        var loan = MakeProductLoan("Months", 4, 1, 12);
        loan.InterestRateType = "Variable";

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_000));
    }

    [Fact]
    public void Principal_cap_is_rejected()
    {
        var loan = MakeProductLoan("Months", 4, 1, 12);
        loan.CapOnPrincipalBorrowed = 75m;

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_000));
    }
}
