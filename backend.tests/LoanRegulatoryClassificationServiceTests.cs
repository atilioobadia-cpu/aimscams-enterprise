using Aimscams.Enterprise.Api.Access;
using System.Globalization;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class LoanRegulatoryClassificationServiceTests
{
    [Theory]
    [InlineData(0, "Current", null)]
    [InlineData(30, "Current", null)]
    [InlineData(31, "Especially Mentioned", "10")]
    [InlineData(90, "Especially Mentioned", "10")]
    [InlineData(91, "Substandard", "30")]
    [InlineData(180, "Substandard", "30")]
    [InlineData(181, "Doubtful", "50")]
    [InlineData(365, "Doubtful", "50")]
    [InlineData(366, "Loss", "100")]
    public void Classification_uses_GN675_Tier3_boundaries(int daysPastDue, string category, string? minimumRate)
    {
        var dueDate = new DateOnly(2026, 1, 1);
        var result = LoanRegulatoryClassificationService.Classify(
            [NewInstallment(dueDate, principal: 50_000)], dueDate.AddDays(daysPastDue));

        Assert.NotNull(result);
        Assert.Equal(daysPastDue, result.DaysPastDue);
        Assert.Equal(category, result.Category);
        decimal? expectedMinimumRate = minimumRate is null
            ? null
            : decimal.Parse(minimumRate, CultureInfo.InvariantCulture);
        Assert.Equal(expectedMinimumRate, result.MinimumProvisionPercent);
    }

    [Fact]
    public void Write_off_age_condition_is_strictly_more_than_one_calendar_year()
    {
        var dueDate = new DateOnly(2024, 2, 29);
        var installment = NewInstallment(dueDate, principal: 50_000);

        Assert.False(LoanRegulatoryClassificationService.Classify([installment], new DateOnly(2025, 2, 28))!
            .WriteOffAgeConditionReached);
        Assert.True(LoanRegulatoryClassificationService.Classify([installment], new DateOnly(2025, 3, 1))!
            .WriteOffAgeConditionReached);
    }

    [Fact]
    public void Ninety_days_past_due_reaches_non_accrual_threshold()
    {
        var dueDate = new DateOnly(2026, 1, 1);
        var installment = NewInstallment(dueDate, principal: 50_000);

        Assert.False(LoanRegulatoryClassificationService.Classify([installment], dueDate.AddDays(89))!
            .NonAccrualThresholdReached);
        Assert.True(LoanRegulatoryClassificationService.Classify([installment], dueDate.AddDays(90))!
            .NonAccrualThresholdReached);
    }

    [Fact]
    public void Classification_uses_oldest_still_unpaid_due_date_and_ignores_paid_schedule_rows()
    {
        var dueDate = new DateOnly(2026, 1, 1);
        var paid = NewInstallment(dueDate, principal: 50_000, principalPaid: 50_000);
        var unpaid = NewInstallment(dueDate.AddDays(80), principal: 40_000, interest: 5_000);

        var result = LoanRegulatoryClassificationService.Classify([paid, unpaid], dueDate.AddDays(111));

        Assert.NotNull(result);
        Assert.Equal(dueDate.AddDays(80), result.OldestUnpaidDueDate);
        Assert.Equal(31, result.DaysPastDue);
        Assert.Equal("Especially Mentioned", result.Category);
    }

    [Fact]
    public void Classification_rejects_invalid_saved_schedule_amounts()
    {
        var invalid = NewInstallment(new DateOnly(2026, 1, 1), principal: 1, principalPaid: 2);

        Assert.Throws<InvalidOperationException>(() => LoanRegulatoryClassificationService.Classify(
            [invalid], new DateOnly(2026, 2, 1)));
    }

    [Fact]
    public void No_schedule_returns_no_regulatory_assessment()
    {
        Assert.Null(LoanRegulatoryClassificationService.Classify([], new DateOnly(2026, 1, 1)));
    }

    private static LoanScheduleInstallment NewInstallment(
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
            Sequence = 1,
            DueDate = dueDate,
            PrincipalDueMinorUnits = principal,
            PrincipalPaidMinorUnits = principalPaid,
            InterestDueMinorUnits = interest,
            InterestPaidMinorUnits = interestPaid
        };
}
