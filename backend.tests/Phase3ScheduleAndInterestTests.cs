using Aimscams.Enterprise.Api.Access;

namespace Aimscams.Enterprise.Api.Tests;

public class Phase3ScheduleAndInterestTests
{
    private static LoanAccount MakeLoan(string tenureUnit, int tenure, decimal rate = 3.5m) => new()
    {
        Id = Guid.NewGuid(),
        InstitutionId = Guid.NewGuid(),
        Tenure = tenure,
        TenureUnit = tenureUnit,
        InterestRate = rate,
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
        RecalculateInterestOnRepayment = true,
        RecalculateInterestOnAccrual = false,
        InterestCompoundingOn = null,
        CapOnPrincipalBorrowed = null,
    };

    [Theory]
    [InlineData("Months", 12, 100_007)]
    [InlineData("Months", 24, 500_000)]
    [InlineData("Weeks", 12, 200_000)]
    [InlineData("Months", 6, 50_000)]
    [InlineData("Months", 60, 1_000_000)]
    public void Schedule_generates_correct_installment_count_and_principal(string tenureUnit, int tenure, long principal)
    {
        var loan = MakeLoan(tenureUnit, tenure);
        var schedule = LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), principal);

        Assert.Equal(tenure, schedule.Count);
        Assert.Equal(principal, schedule.Sum(i => i.PrincipalDueMinorUnits));
        Assert.All(schedule, i => Assert.True(i.PrincipalDueMinorUnits > 0));
        Assert.True(schedule.Sum(i => i.InterestDueMinorUnits) > 0);
        Assert.All(schedule, i => Assert.True(i.DueDate > new DateOnly(2026, 1, 1)));
    }

    [Theory]
    [InlineData("Months", 12, 100_007)]
    [InlineData("Weeks", 12, 200_000)]
    public void Recalculation_preserves_paid_installment(string tenureUnit, int tenure, long principal)
    {
        var loan = MakeLoan(tenureUnit, tenure);
        var installments = LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), principal).ToList();

        // Pay first installment fully
        installments[0].PrincipalPaidMinorUnits = installments[0].PrincipalDueMinorUnits;
        installments[0].InterestPaidMinorUnits = installments[0].InterestDueMinorUnits;

        var originalFirstInterest = installments[0].InterestDueMinorUnits;

        LoanScheduleCalculator.RecalculateFutureInterest(loan, installments, installments[0].DueDate);

        // First installment interest should be preserved (paid)
        Assert.Equal(originalFirstInterest, installments[0].InterestDueMinorUnits);
        // Future installments should have recalculated interest
        Assert.True(installments[1].InterestDueMinorUnits >= 0);
    }

    [Theory]
    [InlineData("Months", 12, 100_007)]
    [InlineData("Weeks", 12, 200_000)]
    public void Recalculation_returns_remaining_future_interest(string tenureUnit, int tenure, long principal)
    {
        var loan = MakeLoan(tenureUnit, tenure);
        var installments = LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), principal).ToList();

        // Pay first installment
        installments[0].PrincipalPaidMinorUnits = installments[0].PrincipalDueMinorUnits;
        installments[0].InterestPaidMinorUnits = installments[0].InterestDueMinorUnits;

        var remaining = LoanScheduleCalculator.RecalculateFutureInterest(loan, installments, installments[0].DueDate);

        Assert.True(remaining >= 0);
        Assert.Equal(remaining, installments.Skip(1).Sum(i => i.InterestDueMinorUnits - i.InterestPaidMinorUnits));
    }

    [Fact]
    public void Recalculation_returns_zero_when_all_principal_paid()
    {
        var loan = MakeLoan("Months", 4);
        var installments = LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_007).ToList();

        // Pay all installments
        foreach (var inst in installments)
        {
            inst.PrincipalPaidMinorUnits = inst.PrincipalDueMinorUnits;
            inst.InterestPaidMinorUnits = inst.InterestDueMinorUnits;
        }

        var remaining = LoanScheduleCalculator.RecalculateFutureInterest(loan, installments, installments[3].DueDate);

        Assert.Equal(0, remaining);
    }

    [Fact]
    public void Recalculation_returns_zero_when_flag_disabled()
    {
        var loan = MakeLoan("Months", 4);
        loan.RecalculateInterestOnRepayment = false;
        var installments = LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_007).ToList();

        var remaining = LoanScheduleCalculator.RecalculateFutureInterest(loan, installments, new DateOnly(2026, 1, 15));

        Assert.Equal(0, remaining);
    }

    [Theory]
    [InlineData("Year", "Fixed", 0)]
    [InlineData("Month", "Variable", 0)]
    [InlineData("Month", "Fixed", 1)]
    [InlineData("", "Fixed", 0)]
    public void Unsupported_terms_rejected(string ratePeriod, string rateType, int gracePeriod)
    {
        var loan = MakeLoan("Months", 4);
        loan.InterestRatePeriod = ratePeriod;
        loan.InterestRateType = rateType;
        loan.GracePeriod = gracePeriod;

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_000));
    }

    [Theory]
    [InlineData("Months", 12, 100_007)]
    [InlineData("Weeks", 12, 200_000)]
    public void Monthly_rounding_matches_approved_example(string tenureUnit, int tenure, long principal)
    {
        var loan = MakeLoan(tenureUnit, tenure);
        var disbursementDate = new DateOnly(2026, 1, 1);
        var schedule = LoanScheduleCalculator.BuildSchedule(loan, disbursementDate, principal);

        var outstanding = principal;
        var installmentByDate = schedule.ToDictionary(item => item.DueDate);
        var exactByMonth = new Dictionary<(int Year, int Month), decimal>();
        for (var date = disbursementDate; date <= schedule[^1].DueDate; date = date.AddDays(1))
        {
            var key = (date.Year, date.Month);
            exactByMonth[key] = exactByMonth.GetValueOrDefault(key) +
                outstanding * 3.5m / 100m / DateTime.DaysInMonth(date.Year, date.Month);
            if (installmentByDate.TryGetValue(date, out var installment))
                outstanding -= installment.PrincipalDueMinorUnits;
        }

        var roundedCalendarMonthInterest = exactByMonth.Values.Sum(value =>
            decimal.ToInt64(decimal.Round(value, 0, MidpointRounding.AwayFromZero)));
        Assert.Equal(roundedCalendarMonthInterest,
            schedule.Sum(item => item.InterestDueMinorUnits));
    }
}
