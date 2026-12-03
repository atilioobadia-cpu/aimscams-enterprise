namespace Aimscams.Enterprise.Api.Access;

/// <summary>Deterministic schedule math using the approved product terms.</summary>
public static class LoanScheduleCalculator
{
    public static IReadOnlyList<LoanScheduleInstallment> BuildWeeklySchedule(
        LoanAccount loan, DateOnly disbursementDate, long principalMinorUnits)
    {
        if (!string.Equals(loan.TenureUnit, "Weeks", StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("Weekly schedules require a loan term in weeks.", nameof(loan));
        if (loan.Tenure is < 1 or > 520 || principalMinorUnits <= 0)
            throw new ArgumentOutOfRangeException(nameof(principalMinorUnits));

        var monthlyRate = loan.InterestRate / 100m;
        var rateType = loan.InterestRateType.Trim();
        if (rateType.Contains("year", StringComparison.OrdinalIgnoreCase) || rateType.Contains("annual", StringComparison.OrdinalIgnoreCase))
            monthlyRate /= 12m;
        var dueDates = new List<DateOnly>(loan.Tenure);
        var dueDate = loan.InstallmentStartDate is { } start && start > disbursementDate
            ? start
            : disbursementDate.AddDays(7);
        dueDates.Add(dueDate);
        while (dueDates.Count < loan.Tenure)
        {
            dueDate = dueDate.AddDays(7);
            dueDates.Add(dueDate);
        }

        var periodRates = new List<decimal>(dueDates.Count);
        var periodStart = disbursementDate;
        foreach (var date in dueDates)
        {
            var rate = 0m;
            for (var day = periodStart; day < date; day = day.AddDays(1))
                rate += monthlyRate / DateTime.DaysInMonth(day.Year, day.Month);
            periodRates.Add(rate);
            periodStart = date;
        }

        var growth = 1m;
        var discountedPayments = 0m;
        for (var i = 0; i < periodRates.Count; i++)
        {
            growth *= 1m + periodRates[i];
            var suffix = 1m;
            for (var j = i + 1; j < periodRates.Count; j++) suffix *= 1m + periodRates[j];
            discountedPayments += suffix;
        }
        var paymentMinor = decimal.Round(principalMinorUnits * growth / discountedPayments, 0, MidpointRounding.AwayFromZero);
        var remainingPrincipal = principalMinorUnits;
        var result = new List<LoanScheduleInstallment>(dueDates.Count);
        for (var i = 0; i < dueDates.Count; i++)
        {
            var interest = decimal.ToInt64(decimal.Round(remainingPrincipal * periodRates[i], 0, MidpointRounding.AwayFromZero));
            var principal = i == dueDates.Count - 1
                ? remainingPrincipal
                : Math.Min(remainingPrincipal, decimal.ToInt64(paymentMinor) - interest);
            if (principal <= 0) throw new InvalidOperationException("The product terms do not produce a positive principal installment.");
            result.Add(new LoanScheduleInstallment
            {
                Id = Guid.NewGuid(),
                InstitutionId = loan.InstitutionId,
                LoanAccountId = loan.Id,
                Sequence = i + 1,
                DueDate = dueDates[i],
                PrincipalDueMinorUnits = principal,
                InterestDueMinorUnits = interest,
                CreatedAt = DateTimeOffset.UtcNow
            });
            remainingPrincipal -= principal;
        }
        return result;
    }

    public static (long Principal, long Interest, long Charges, long Penalties) AllocateRepayment(
        IReadOnlyList<LoanScheduleInstallment> installments,
        string repaymentStrategy,
        long amountMinorUnits,
        DateOnly valueDate)
    {
        if (amountMinorUnits <= 0) throw new ArgumentOutOfRangeException(nameof(amountMinorUnits));
        var due = installments.Where(item => item.DueDate <= valueDate)
            .OrderBy(item => item.DueDate).ThenBy(item => item.Sequence).ToList();
        if (due.Count == 0) throw new InvalidOperationException("No installment is due on the selected repayment date.");

        var remaining = amountMinorUnits;
        long principalPaid = 0;
        long interestPaid = 0;
        var order = repaymentStrategy.Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
        foreach (var installment in due)
        {
            foreach (var component in order)
            {
                if (component.Contains("Interest", StringComparison.OrdinalIgnoreCase))
                {
                    var outstanding = installment.InterestDueMinorUnits - installment.InterestPaidMinorUnits;
                    var applied = Math.Min(remaining, outstanding);
                    interestPaid += applied;
                    remaining -= applied;
                }
                else if (component.Contains("Principal", StringComparison.OrdinalIgnoreCase))
                {
                    var outstanding = installment.PrincipalDueMinorUnits - installment.PrincipalPaidMinorUnits;
                    var applied = Math.Min(remaining, outstanding);
                    principalPaid += applied;
                    remaining -= applied;
                }
                if (remaining == 0) break;
            }
            if (remaining == 0) break;
        }
        if (remaining != 0)
            throw new InvalidOperationException("The repayment exceeds the amount currently due; process an approved refund or settlement flow first.");
        return (principalPaid, interestPaid, 0, 0);
    }
}
