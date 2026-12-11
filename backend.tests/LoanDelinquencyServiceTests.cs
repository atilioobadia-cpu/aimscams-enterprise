using Aimscams.Enterprise.Api.Access;

namespace Aimscams.Enterprise.Api.Tests;

public class LoanDelinquencyServiceTests
{
    [Fact]
    public void Calculate_uses_saved_grace_period_and_only_unpaid_schedule_amounts()
    {
        var loan = NewLoan(graceDays: 2, npaDays: 90);
        var installments = new[]
        {
            NewInstallment(1, new DateOnly(2026, 1, 10), principal: 100_00, principalPaid: 20_00, interest: 25_00),
            NewInstallment(2, new DateOnly(2026, 1, 11), principal: 50_00, interest: 15_00),
            NewInstallment(3, new DateOnly(2026, 1, 20), principal: 70_00, interest: 10_00)
        };

        var atGraceEnd = LoanDelinquencyService.Calculate(loan, installments, new DateOnly(2026, 1, 12));
        var afterGrace = LoanDelinquencyService.Calculate(loan, installments, new DateOnly(2026, 1, 13));

        Assert.Equal(0, atGraceEnd.DaysPastDue);
        Assert.Equal("CURRENT", atGraceEnd.AgingBucket);
        Assert.Equal(1, afterGrace.DaysPastDue);
        Assert.Equal(new DateOnly(2026, 1, 10), afterGrace.OldestUnpaidDueDate);
        Assert.Equal(80_00, afterGrace.OverduePrincipalMinorUnits);
        Assert.Equal(25_00, afterGrace.OverdueInterestMinorUnits);
        Assert.Equal(105_00, afterGrace.ScheduledPrincipalAndInterestMinorUnits);
        Assert.Equal(90, afterGrace.NpaThresholdDays);
        Assert.False(afterGrace.NpaThresholdReached);
    }

    [Fact]
    public void Calculate_returns_current_when_due_schedules_are_fully_paid()
    {
        var loan = NewLoan(graceDays: 0, npaDays: 0);
        var installment = NewInstallment(1, new DateOnly(2026, 1, 10), 100_00, 100_00, 25_00, 25_00);

        var result = LoanDelinquencyService.Calculate(loan, [installment], new DateOnly(2026, 4, 10));

        Assert.Equal(0, result.DaysPastDue);
        Assert.Equal("CURRENT", result.AgingBucket);
        Assert.Equal(0, result.ScheduledPrincipalAndInterestMinorUnits);
        Assert.Null(result.NpaThresholdDays);
        Assert.False(result.NpaThresholdReached);
    }

    [Fact]
    public void Calculate_rejects_paid_schedule_amounts_above_the_scheduled_due()
    {
        var loan = NewLoan(graceDays: 0, npaDays: 0);
        var invalidInstallment = NewInstallment(1, new DateOnly(2026, 1, 10),
            principal: 100_00, principalPaid: 100_01);

        Assert.Throws<InvalidOperationException>(() => LoanDelinquencyService.Calculate(
            loan, [invalidInstallment], new DateOnly(2026, 1, 11)));
    }

    [Theory]
    [InlineData(0, "CURRENT")]
    [InlineData(1, "1-30")]
    [InlineData(30, "1-30")]
    [InlineData(31, "31-60")]
    [InlineData(60, "31-60")]
    [InlineData(61, "61-90")]
    [InlineData(90, "61-90")]
    [InlineData(91, "91+")]
    public void Aging_buckets_use_non_overlapping_operational_boundaries(int dpd, string expected)
    {
        Assert.Equal(expected, LoanDelinquencyService.GetAgingBucket(dpd));
    }

    [Fact]
    public void Calculate_flags_npa_only_when_saved_product_threshold_is_configured_and_reached()
    {
        var loan = NewLoan(graceDays: 0, npaDays: 30);
        var installment = NewInstallment(1, new DateOnly(2026, 1, 1), 100_00, interest: 10_00);

        var result = LoanDelinquencyService.Calculate(loan, [installment], new DateOnly(2026, 1, 31));

        Assert.Equal(30, result.DaysPastDue);
        Assert.True(result.NpaThresholdReached);
    }

    [Fact]
    public void Calculate_excludes_configured_holiday_dates_from_days_past_due()
    {
        var loan = NewLoan(graceDays: 2, npaDays: 30);
        loan.ExcludeHolidaysOnArrears = true;
        var installment = NewInstallment(1, new DateOnly(2026, 1, 10), 100_00);

        var result = LoanDelinquencyService.Calculate(loan, [installment], new DateOnly(2026, 1, 14),
            new HashSet<DateOnly> { new(2026, 1, 13) });

        Assert.Equal(1, result.DaysPastDue);
        Assert.Equal(100_00, result.ScheduledPrincipalAndInterestMinorUnits);
    }

    [Fact]
    public void East_Africa_business_date_is_derived_without_host_timezone_assumptions()
    {
        var justBeforeEastAfricaMidnight = new DateTimeOffset(2026, 1, 1, 20, 59, 0, TimeSpan.Zero);

        Assert.Equal(new DateOnly(2026, 1, 1), LoanDelinquencyService.EastAfricaToday(justBeforeEastAfricaMidnight));
        Assert.Equal(new DateOnly(2026, 1, 2), LoanDelinquencyService.EastAfricaToday(justBeforeEastAfricaMidnight.AddMinutes(1)));
    }

    private static LoanAccount NewLoan(int graceDays, int npaDays) => new()
    {
        Id = Guid.NewGuid(),
        InstitutionId = Guid.NewGuid(),
        GracePeriodBeforeArrear = graceDays,
        DaysBeforeNPA = npaDays
    };

    private static LoanScheduleInstallment NewInstallment(
        int sequence,
        DateOnly dueDate,
        long principal,
        long principalPaid = 0,
        long interest = 0,
        long interestPaid = 0) =>
        new()
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            LoanAccountId = Guid.NewGuid(),
            Sequence = sequence,
            DueDate = dueDate,
            PrincipalDueMinorUnits = principal,
            PrincipalPaidMinorUnits = principalPaid,
            InterestDueMinorUnits = interest,
            InterestPaidMinorUnits = interestPaid
        };
}
