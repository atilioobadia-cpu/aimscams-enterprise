using Aimscams.Enterprise.Api.Access;

namespace Aimscams.Enterprise.Api.Tests;

public class LoanScheduleCalculatorTests
{
    [Theory]
    [InlineData("Days")]
    [InlineData("Weeks")]
    [InlineData("Months")]
    public void Build_schedule_uses_the_saved_tenure_unit(string tenureUnit)
    {
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            Tenure = 4,
            TenureUnit = tenureUnit,
            InterestRate = 3.5m,
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment"
        };
        var disbursementDate = new DateOnly(2026, 1, 1);

        var schedule = LoanScheduleCalculator.BuildSchedule(loan, disbursementDate, 100_003);

        Assert.Equal(4, schedule.Count);
        Assert.Equal(100_003, schedule.Sum(item => item.PrincipalDueMinorUnits));
        Assert.All(schedule, item => Assert.True(item.PrincipalDueMinorUnits > 0));
        Assert.True(schedule.Sum(item => item.InterestDueMinorUnits) > 0);
        var expectedDates = tenureUnit switch
        {
            "Days" => new[] { new DateOnly(2026, 1, 2), new DateOnly(2026, 1, 3), new DateOnly(2026, 1, 4), new DateOnly(2026, 1, 5) },
            "Weeks" => new[] { new DateOnly(2026, 1, 8), new DateOnly(2026, 1, 15), new DateOnly(2026, 1, 22), new DateOnly(2026, 1, 29) },
            _ => new[] { new DateOnly(2026, 2, 1), new DateOnly(2026, 3, 1), new DateOnly(2026, 4, 1), new DateOnly(2026, 5, 1) }
        };
        Assert.Equal(expectedDates, schedule.Select(item => item.DueDate));
    }

    [Theory]
    [InlineData("0.01", 2, 1L)]
    [InlineData("0.015", 2, 2L)]
    [InlineData("0.015", 3, 2L)]
    [InlineData("0.03", 2, 3L)]
    public void Build_schedule_conserves_rounded_repayment_charge_across_installments(
        string chargeAmount, int installmentCount, long expectedTotalMinorUnits)
    {
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            Tenure = installmentCount,
            TenureUnit = "Weeks",
            InterestRate = 0m,
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
            Charges =
            [
                new LoanAccountCharge
                {
                    PaymentMode = "Payment Upon Loan Repayment",
                    ChargeFeeType = "Fixed",
                    Value = decimal.Parse(chargeAmount, System.Globalization.CultureInfo.InvariantCulture)
                }
            ]
        };

        var schedule = LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 10_000);

        Assert.Equal(expectedTotalMinorUnits, schedule.Sum(item => item.ChargesDueMinorUnits));
        var quotient = expectedTotalMinorUnits / installmentCount;
        var remainder = expectedTotalMinorUnits % installmentCount;
        Assert.Equal(
            Enumerable.Range(0, installmentCount).Select(index => quotient + (index < remainder ? 1 : 0)),
            schedule.Select(item => item.ChargesDueMinorUnits));
    }

    [Fact]
    public void Build_schedule_rounds_combined_repayment_charges_once_before_distribution()
    {
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            Tenure = 3,
            TenureUnit = "Weeks",
            InterestRate = 0m,
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
            Charges =
            [
                new LoanAccountCharge { PaymentMode = "Payment Upon Loan Repayment", ChargeFeeType = "Fixed", Value = 0.004m },
                new LoanAccountCharge { PaymentMode = "Payment Upon Loan Repayment", ChargeFeeType = "Fixed", Value = 0.004m }
            ]
        };

        var schedule = LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 10_000);

        Assert.Equal(1, schedule.Sum(item => item.ChargesDueMinorUnits));
        Assert.Equal([1L, 0L, 0L], schedule.Select(item => item.ChargesDueMinorUnits));
    }

    [Fact]
    public void Build_schedule_rejects_unsupported_product_terms()
    {
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            Tenure = 4,
            TenureUnit = "Quarter",
            InterestRate = 3.5m,
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment"
        };

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_003));
    }

    [Theory]
    [InlineData("Year", "Fixed", 0)]
    [InlineData("Month", "Variable", 0)]
    [InlineData("Month", "Fixed", 1)]
    public void Build_schedule_rejects_unconfigured_or_unsupported_terms(
        string ratePeriod, string rateType, int gracePeriod)
    {
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            Tenure = 4,
            TenureUnit = "Weeks",
            InterestRate = 3.5m,
            InterestRateType = rateType,
            InterestRatePeriod = ratePeriod,
            GracePeriod = gracePeriod,
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment"
        };

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_003));
    }

    [Theory]
    [InlineData("Cash", "On Due Date", false, false, false, false)]
    [InlineData("Accrual", "On Disbursement", false, false, false, false)]
    [InlineData("Accrual", "On Due Date", true, false, false, false)]
    [InlineData("Accrual", "On Due Date", false, false, false, true)]
    public void Build_schedule_rejects_saved_accrual_settings_it_does_not_process(
        string configureType,
        string accrualTerm,
        bool afterMaturity,
        bool recalculateOnRepayment,
        bool recalculateOnAccrual,
        bool hasCompounding)
    {
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            Tenure = 4,
            TenureUnit = "Weeks",
            InterestRate = 3.5m,
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
            ConfigureType = configureType,
            AccrualInterestCalculationTerm = accrualTerm,
            AccrueInterestAfterMaturity = afterMaturity,
            RecalculateInterestOnRepayment = recalculateOnRepayment,
            RecalculateInterestOnAccrual = recalculateOnAccrual,
            InterestCompoundingOn = hasCompounding ? "Monthly" : null
        };

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_003));
    }

    [Fact]
    public void Build_schedule_rejects_a_principal_cap_that_the_engine_does_not_apply()
    {
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            Tenure = 4,
            TenureUnit = "Weeks",
            InterestRate = 3.5m,
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
            CapOnPrincipalBorrowed = 75m
        };

        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_003));
    }

    [Fact]
    public void Four_week_monthly_rate_schedule_matches_the_approved_synthetic_example()
    {
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            Tenure = 4,
            TenureUnit = "Weeks",
            InterestRate = 3.5m,
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment"
        };

        var schedule = LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 1), 100_007);

        Assert.Equal(
            [(24_623L, 903L), (24_930L, 596L), (25_127L, 399L), (25_327L, 200L)],
            schedule.Select(item => (item.PrincipalDueMinorUnits, item.InterestDueMinorUnits)));
        Assert.Equal(100_007, schedule.Sum(item => item.PrincipalDueMinorUnits));
    }

    [Fact]
    public void Schedule_accrues_disbursement_and_due_dates_before_reducing_principal()
    {
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            Tenure = 1,
            TenureUnit = "Days",
            InterestRate = 3.5m,
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment"
        };

        var schedule = LoanScheduleCalculator.BuildSchedule(loan, new DateOnly(2026, 1, 30), 100_000);

        Assert.Equal(new DateOnly(2026, 1, 31), schedule.Single().DueDate);
        Assert.Equal(226, schedule.Single().InterestDueMinorUnits);
    }

    [Theory]
    [InlineData(2026, 1, 1)]
    [InlineData(2026, 1, 20)]
    public void Schedule_rounds_each_calendar_month_total_once_after_daily_accrual(int year, int month, int dayOfMonth)
    {
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            Tenure = 4,
            TenureUnit = "Weeks",
            InterestRate = 3.5m,
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment"
        };
        const long principal = 100_007;

        var disbursementDate = new DateOnly(year, month, dayOfMonth);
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

    [Fact]
    public void Recalculation_uses_the_post_repayment_balance_and_monthly_rounding()
    {
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            Tenure = 2,
            TenureUnit = "Weeks",
            InterestRate = 3.5m,
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
            RecalculateInterestOnRepayment = true
        };
        var installments = new List<LoanScheduleInstallment>
        {
            new()
            {
                Id = Guid.NewGuid(),
                InstitutionId = loan.InstitutionId,
                LoanAccountId = loan.Id,
                Sequence = 1,
                DueDate = new DateOnly(2026, 1, 31),
                PrincipalDueMinorUnits = 50_000,
                InterestDueMinorUnits = 1
            },
            new()
            {
                Id = Guid.NewGuid(),
                InstitutionId = loan.InstitutionId,
                LoanAccountId = loan.Id,
                Sequence = 2,
                DueDate = new DateOnly(2026, 2, 7),
                PrincipalDueMinorUnits = 50_000,
                InterestDueMinorUnits = 1
            }
        };

        LoanScheduleCalculator.RecalculateFutureInterest(loan, installments, new DateOnly(2026, 1, 30));

        Assert.Equal([113L, 438L], installments.Select(item => item.InterestDueMinorUnits));
    }

    [Fact]
    public void Recalculation_preserves_paid_installment_and_starts_after_repayment_date()
    {
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            Tenure = 2,
            TenureUnit = "Weeks",
            InterestRate = 3.5m,
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
            RecalculateInterestOnRepayment = true
        };
        var installments = new List<LoanScheduleInstallment>
        {
            new()
            {
                Id = Guid.NewGuid(),
                InstitutionId = loan.InstitutionId,
                LoanAccountId = loan.Id,
                Sequence = 1,
                DueDate = new DateOnly(2026, 1, 31),
                PrincipalDueMinorUnits = 50_000,
                PrincipalPaidMinorUnits = 50_000,
                InterestDueMinorUnits = 113,
                InterestPaidMinorUnits = 113
            },
            new()
            {
                Id = Guid.NewGuid(),
                InstitutionId = loan.InstitutionId,
                LoanAccountId = loan.Id,
                Sequence = 2,
                DueDate = new DateOnly(2026, 2, 7),
                PrincipalDueMinorUnits = 50_000,
                InterestDueMinorUnits = 1
            }
        };

        LoanScheduleCalculator.RecalculateFutureInterest(loan, installments, new DateOnly(2026, 1, 31));

        Assert.Equal([113L, 438L], installments.Select(item => item.InterestDueMinorUnits));
    }

    [Theory]
    [InlineData("Charges, Interest and Principal", 10, 40)]
    [InlineData("Principal, Interest and Charges", 50, 0)]
    [InlineData("Interest, Principal and Charges", 10, 40)]
    [InlineData("Interest, Principal", 10, 40)]
    public void Allocate_repayment_respects_saved_strategy_order(
        string strategy, long expectedPrincipal, long expectedInterest)
    {
        var dueDate = new DateOnly(2026, 1, 8);
        var installment = new LoanScheduleInstallment
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            LoanAccountId = Guid.NewGuid(),
            Sequence = 1,
            DueDate = dueDate,
            PrincipalDueMinorUnits = 60,
            InterestDueMinorUnits = 40,
            CreatedAt = DateTimeOffset.UtcNow
        };

        var result = LoanScheduleCalculator.AllocateRepayment([installment], strategy, 50, dueDate);

        Assert.Equal(expectedPrincipal, result.Principal);
        Assert.Equal(expectedInterest, result.Interest);
        Assert.Equal(50, result.Principal + result.Interest);
    }

    [Fact]
    public void Allocate_repayment_pays_due_then_next_future_installment_and_returns_only_the_excess()
    {
        var dueDate = new DateOnly(2026, 1, 8);
        var installments = new List<LoanScheduleInstallment>
        {
            new() { Sequence = 1, DueDate = dueDate, PrincipalDueMinorUnits = 70, InterestDueMinorUnits = 30 },
            new() { Sequence = 2, DueDate = dueDate.AddDays(7), PrincipalDueMinorUnits = 80, InterestDueMinorUnits = 20 },
            new() { Sequence = 3, DueDate = dueDate.AddDays(14), PrincipalDueMinorUnits = 90, InterestDueMinorUnits = 10 }
        };

        var result = LoanScheduleCalculator.AllocateRepayment(
            installments, "Principal, Interest", 170, dueDate,
            advancePaymentStrategy: "Next Installment",
            advancePaymentsAdjustment: "Adjust Next Installment");

        Assert.Equal(140, result.Principal);
        Assert.Equal(30, result.Interest);
        Assert.Equal(0, result.Charges);
        Assert.Equal(0, result.Penalties);
        Assert.Equal(0, result.Excess);
    }

    [Fact]
    public void Allocate_repayment_allocates_to_last_future_installment_when_product_adjustment_says_last()
    {
        var dueDate = new DateOnly(2026, 1, 8);
        var installments = new List<LoanScheduleInstallment>
        {
            new() { Sequence = 1, DueDate = dueDate.AddDays(-7), PrincipalDueMinorUnits = 10 },
            new() { Sequence = 2, DueDate = dueDate.AddDays(7), PrincipalDueMinorUnits = 20 },
            new() { Sequence = 3, DueDate = dueDate.AddDays(14), PrincipalDueMinorUnits = 30 }
        };

        var result = LoanScheduleCalculator.AllocateRepayment(
            installments, "Principal", 20, dueDate,
            advancePaymentStrategy: "Last Installment",
            advancePaymentsAdjustment: "Adjust Last Installment");

        Assert.Equal(20, result.Principal);
        Assert.Equal(0, result.Excess);
    }

    [Fact]
    public void Allocate_repayment_returns_amount_above_total_schedule_as_excess()
    {
        var dueDate = new DateOnly(2026, 1, 8);
        var installments = new List<LoanScheduleInstallment>
        {
            new() { Sequence = 1, DueDate = dueDate, PrincipalDueMinorUnits = 70, InterestDueMinorUnits = 30 },
            new() { Sequence = 2, DueDate = dueDate.AddDays(7), PrincipalDueMinorUnits = 80, InterestDueMinorUnits = 20 }
        };

        var result = LoanScheduleCalculator.AllocateRepayment(
            installments, "Principal, Interest", 220, dueDate,
            advancePaymentStrategy: "Next Installment",
            advancePaymentsAdjustment: "Adjust Next Installment");

        Assert.Equal(150, result.Principal);
        Assert.Equal(50, result.Interest);
        Assert.Equal(20, result.Excess);
    }

    [Fact]
    public void Repayment_requires_an_outstanding_schedule()
    {
        Assert.False(LoanScheduleCalculator.HasOutstandingScheduledBalance([]));
        Assert.False(LoanScheduleCalculator.HasOutstandingScheduledBalance([
            new LoanScheduleInstallment
            {
                PrincipalDueMinorUnits = 100,
                PrincipalPaidMinorUnits = 100,
                InterestDueMinorUnits = 20,
                InterestPaidMinorUnits = 20
            }
        ]));
        Assert.True(LoanScheduleCalculator.HasOutstandingScheduledBalance([
            new LoanScheduleInstallment { PrincipalDueMinorUnits = 100, PrincipalPaidMinorUnits = 99 }
        ]));
    }

    [Fact]
    public void Loan_is_not_settled_until_all_schedule_components_and_interest_balances_are_cleared()
    {
        var schedule = new LoanScheduleInstallment
        {
            PrincipalDueMinorUnits = 100,
            PrincipalPaidMinorUnits = 100,
            InterestDueMinorUnits = 20,
            InterestPaidMinorUnits = 20,
            ChargesDueMinorUnits = 5,
            ChargesPaidMinorUnits = 5,
            PenaltiesDueMinorUnits = 3,
            PenaltiesPaidMinorUnits = 3
        };

        Assert.True(LoanScheduleCalculator.IsFullySettled([schedule], 0, 0));
        Assert.False(LoanScheduleCalculator.IsFullySettled([schedule], 1, 0));
        Assert.False(LoanScheduleCalculator.IsFullySettled([schedule], 0, 1));
        schedule.PenaltiesPaidMinorUnits--;
        Assert.False(LoanScheduleCalculator.IsFullySettled([schedule], 0, 0));
    }

    [Fact]
    public void Reversing_the_latest_repayment_unapplies_components_in_reverse_schedule_order()
    {
        var institutionId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        var schedules = new List<LoanScheduleInstallment>
        {
            new()
            {
                InstitutionId = institutionId,
                LoanAccountId = loanId,
                Sequence = 1,
                DueDate = new DateOnly(2026, 1, 8),
                PrincipalDueMinorUnits = 100,
                InterestDueMinorUnits = 10,
                ChargesDueMinorUnits = 5,
                PrincipalPaidMinorUnits = 100,
                InterestPaidMinorUnits = 10,
                ChargesPaidMinorUnits = 5
            },
            new()
            {
                InstitutionId = institutionId,
                LoanAccountId = loanId,
                Sequence = 2,
                DueDate = new DateOnly(2026, 1, 15),
                PrincipalDueMinorUnits = 100,
                InterestDueMinorUnits = 10,
                ChargesDueMinorUnits = 5,
                PrincipalPaidMinorUnits = 50,
                InterestPaidMinorUnits = 10,
                ChargesPaidMinorUnits = 5
            }
        };

        LoanScheduleCalculator.ReverseRepaymentAllocation(
            schedules, "Charges, Interest and Principal", 50, 10, 5, 0, new DateOnly(2026, 1, 15));

        Assert.Equal((100L, 10L, 5L),
            (schedules[0].PrincipalPaidMinorUnits, schedules[0].InterestPaidMinorUnits, schedules[0].ChargesPaidMinorUnits));
        Assert.Equal((0L, 0L, 0L),
            (schedules[1].PrincipalPaidMinorUnits, schedules[1].InterestPaidMinorUnits, schedules[1].ChargesPaidMinorUnits));
    }

    [Theory]
    [InlineData("Charges, Charges and Principal")]
    [InlineData("Interest, Fees and Principal")]
    [InlineData("")]
    public void Parse_repayment_strategy_rejects_unknown_or_duplicate_components(string strategy)
    {
        Assert.Throws<InvalidOperationException>(() =>
            LoanScheduleCalculator.ParseRepaymentStrategy(strategy));
    }
}
