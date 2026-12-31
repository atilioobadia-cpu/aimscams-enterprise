namespace Aimscams.Enterprise.Api.Access;

public enum LoanRepaymentComponent
{
    Charges,
    Interest,
    Penalties,
    Principal
}

/// <summary>Deterministic schedule math using the approved product terms.</summary>
public static class LoanScheduleCalculator
{
    public static IReadOnlyList<LoanScheduleInstallment> BuildSchedule(
        LoanAccount loan,
        DateOnly disbursementDate,
        long principalMinorUnits,
        IReadOnlySet<DateOnly>? holidays = null,
        IReadOnlySet<DayOfWeek>? closedWeekdays = null,
        string holidayShiftRule = "NextWorkingDay")
    {
        ValidateTerms(loan);
        if (principalMinorUnits <= 0)
            throw new ArgumentOutOfRangeException(nameof(principalMinorUnits));

        var interval = loan.TenureUnit.Trim().ToLowerInvariant() switch
        {
            "day" or "days" => (Days: 1, Months: 0),
            "week" or "weeks" => (Days: 7, Months: 0),
            "month" or "months" => (Days: 0, Months: 1),
            _ => throw new InvalidOperationException("The saved loan tenure unit is not supported by the schedule engine.")
        };
        var dueDates = new List<DateOnly>(loan.Tenure);
        var rawDue = loan.InstallmentStartDate is { } start && start > disbursementDate
            ? start
            : AddInterval(disbursementDate, interval.Days, interval.Months);
        var dueDate = ShiftNonWorkingDate(rawDue, holidays, closedWeekdays, holidayShiftRule);
        dueDates.Add(dueDate);
        while (dueDates.Count < loan.Tenure)
        {
            rawDue = AddInterval(rawDue, interval.Days, interval.Months);
            var shifted = ShiftNonWorkingDate(rawDue, holidays, closedWeekdays, holidayShiftRule);
            if (shifted <= dueDates[^1])
                shifted = ShiftNonWorkingDate(dueDates[^1].AddDays(1), holidays, closedWeekdays, "NextWorkingDay");
            dueDates.Add(shifted);
        }

        var periodRates = new List<decimal>(dueDates.Count);
        var periodStart = disbursementDate;
        foreach (var date in dueDates)
        {
            var rate = 0m;
            for (var day = periodStart; day <= date; day = day.AddDays(1))
                rate += DailyRate(loan.InterestRate, loan.InterestRatePeriod ?? "", day);
            periodRates.Add(rate);
            periodStart = date.AddDays(1);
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
        var monthlyExactInterest = new Dictionary<int, decimal>();
        var monthlyRoundedInterest = new Dictionary<int, long>();
        periodStart = disbursementDate;
        for (var i = 0; i < dueDates.Count; i++)
        {
            var exactByMonth = new Dictionary<int, decimal>();
            for (var day = periodStart; day <= dueDates[i]; day = day.AddDays(1))
            {
                var month = day.Year * 100 + day.Month;
                exactByMonth[month] = exactByMonth.GetValueOrDefault(month) +
                    remainingPrincipal * DailyRate(loan.InterestRate, loan.InterestRatePeriod ?? "", day);
            }

            long interest = 0;
            foreach (var (month, exactAmount) in exactByMonth.OrderBy(item => item.Key))
            {
                var cumulativeExact = monthlyExactInterest.GetValueOrDefault(month) + exactAmount;
                var cumulativeRounded = decimal.ToInt64(decimal.Round(cumulativeExact, 0, MidpointRounding.AwayFromZero));
                interest += cumulativeRounded - monthlyRoundedInterest.GetValueOrDefault(month);
                monthlyExactInterest[month] = cumulativeExact;
                monthlyRoundedInterest[month] = cumulativeRounded;
            }

            var principal = i == dueDates.Count - 1
                ? remainingPrincipal
                : Math.Min(remainingPrincipal, decimal.ToInt64(paymentMinor) - interest);
            var chargesPerInstallment = CalculateRepaymentChargeForInstallment(loan, principalMinorUnits, dueDates.Count, i);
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
                ChargesDueMinorUnits = chargesPerInstallment,
                CreatedAt = DateTimeOffset.UtcNow
            });
            remainingPrincipal -= principal;
            periodStart = dueDates[i].AddDays(1);
        }
        return result;
    }

    public static void ValidateTerms(LoanAccount loan)
    {
        if (loan.Tenure is < 1 or > 520)
            throw new InvalidOperationException("The saved loan tenure must be between 1 and 520 periods.");
        if (loan.InterestRate < 0)
            throw new InvalidOperationException("The saved loan interest rate cannot be negative.");
        if (!string.Equals(loan.InterestRateType, "Fixed", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Variable interest rates are not supported by the schedule engine.");
        if (loan.GracePeriod > 0)
            throw new InvalidOperationException("Positive grace periods are not supported by the schedule engine.");
        var calculationMethod = NormalizeCalculationMethod(loan.InterestRateCalculationMethod);
        if (calculationMethod != "REDUCINGBALANCEEQUALINSTALLMENT")
            throw new InvalidOperationException("The saved interest calculation method is not supported by the schedule engine.");
        if (string.IsNullOrWhiteSpace(loan.TenureUnit))
            throw new InvalidOperationException("The saved loan tenure unit is missing.");
        var tenureUnit = loan.TenureUnit.Trim().ToLowerInvariant();
        if (tenureUnit is not ("day" or "days" or "week" or "weeks" or "month" or "months"))
            throw new InvalidOperationException("The saved loan tenure unit is not supported by the schedule engine.");
        var ratePeriod = NormalizeRatePeriod(loan.InterestRatePeriod ?? "");
        if (ratePeriod == "Year")
            throw new InvalidOperationException("A yearly rate requires an approved day-count convention before this product can be used.");
        if (loan.FixedYearlyInterest)
            throw new InvalidOperationException("The fixed yearly interest setting is not supported by the schedule engine.");
        if (!string.Equals(loan.ConfigureType, "Accrual", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Only accrual-configured loan products are supported by the schedule engine.");
        if (!string.Equals(loan.AccrualInterestCalculationTerm, "On Due Date", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Interest configured to accrue on disbursement is not supported by the schedule engine.");
        if (loan.AccrueInterestAfterMaturity)
            throw new InvalidOperationException("Interest accrual after maturity is not supported by the schedule engine.");
        if (loan.CapOnPrincipalBorrowed is not null)
            throw new InvalidOperationException("A cap on principal borrowed is not supported by the schedule engine.");
        if (loan.RecalculateInterestOnAccrual)
            throw new InvalidOperationException("Product interest recalculation settings are not supported by the schedule engine.");
        if (!string.IsNullOrWhiteSpace(loan.InterestCompoundingOn))
            throw new InvalidOperationException("Interest compounding settings are not supported by the schedule engine.");
    }

    private static DateOnly AddInterval(DateOnly date, int days, int months) =>
        months > 0 ? date.AddMonths(months) : date.AddDays(days);

    public static DateOnly ShiftNonWorkingDate(
        DateOnly date,
        IReadOnlySet<DateOnly>? holidays,
        IReadOnlySet<DayOfWeek>? closedWeekdays,
        string shiftRule = "NextWorkingDay")
    {
        if ((holidays is null || holidays.Count == 0) && (closedWeekdays is null || closedWeekdays.Count == 0))
            return date;

        var step = string.Equals(shiftRule, "PreviousWorkingDay", StringComparison.OrdinalIgnoreCase) ? -1 : 1;
        var candidate = date;
        for (var i = 0; i < 31; i++)
        {
            var isHoliday = holidays?.Contains(candidate) == true;
            var isClosedDay = closedWeekdays?.Contains(candidate.DayOfWeek) == true;
            if (!isHoliday && !isClosedDay)
                return candidate;
            candidate = candidate.AddDays(step);
        }
        return date;
    }

    public static (IReadOnlyList<LoanScheduleInstallment> Preserved, IReadOnlyList<LoanScheduleInstallment> ConsolidatedFuture) BuildConsolidatedTrancheSchedule(
        LoanAccount loan,
        IReadOnlyList<LoanScheduleInstallment> existingInstallments,
        DateOnly trancheDate,
        long tranchePrincipalMinorUnits,
        IReadOnlySet<DateOnly>? holidays = null,
        IReadOnlySet<DayOfWeek>? closedWeekdays = null,
        string holidayShiftRule = "NextWorkingDay")
    {
        if (tranchePrincipalMinorUnits <= 0)
            throw new ArgumentOutOfRangeException(nameof(tranchePrincipalMinorUnits));

        var ordered = existingInstallments.OrderBy(i => i.Sequence).ToList();
        var preserved = ordered
            .Where(i => i.PrincipalPaidMinorUnits > 0 || i.InterestPaidMinorUnits > 0 || i.DueDate <= trancheDate)
            .ToList();
        var unpaidFuture = ordered.Except(preserved).ToList();

        var remainingOldPrincipal = unpaidFuture.Sum(i => Math.Max(0, i.PrincipalDueMinorUnits - i.PrincipalPaidMinorUnits));
        var consolidatedPrincipal = checked(remainingOldPrincipal + tranchePrincipalMinorUnits);
        var remainingPeriods = Math.Max(1, unpaidFuture.Count > 0 ? unpaidFuture.Count : loan.Tenure);
        var firstFutureDue = unpaidFuture.FirstOrDefault()?.DueDate;

        var clonedTerms = new LoanAccount
        {
            Id = loan.Id,
            InstitutionId = loan.InstitutionId,
            Tenure = remainingPeriods,
            TenureUnit = loan.TenureUnit,
            InterestRate = loan.InterestRate,
            InterestRateType = loan.InterestRateType,
            InterestRatePeriod = loan.InterestRatePeriod,
            InterestRateCalculationMethod = loan.InterestRateCalculationMethod,
            GracePeriod = loan.GracePeriod,
            FixedYearlyInterest = loan.FixedYearlyInterest,
            ConfigureType = loan.ConfigureType,
            AccrualInterestCalculationTerm = loan.AccrualInterestCalculationTerm,
            AccrueInterestAfterMaturity = loan.AccrueInterestAfterMaturity,
            CapOnPrincipalBorrowed = loan.CapOnPrincipalBorrowed,
            RecalculateInterestOnAccrual = loan.RecalculateInterestOnAccrual,
            InterestCompoundingOn = loan.InterestCompoundingOn,
            InstallmentStartDate = firstFutureDue is { } f && f > trancheDate ? f : null,
            Charges = loan.Charges
        };

        var newFuture = BuildSchedule(clonedTerms, trancheDate, consolidatedPrincipal, holidays, closedWeekdays, holidayShiftRule).ToList();
        var seqOffset = preserved.Select(i => i.Sequence).DefaultIfEmpty(0).Max();
        for (var i = 0; i < newFuture.Count; i++)
            newFuture[i].Sequence = seqOffset + i + 1;

        var totalNewPrincipal = newFuture.Sum(i => i.PrincipalDueMinorUnits);
        if (totalNewPrincipal != consolidatedPrincipal)
            throw new InvalidOperationException($"Consolidated tranche schedule principal mismatch ({totalNewPrincipal} != {consolidatedPrincipal}).");

        return (preserved, newFuture);
    }

    private static decimal DailyRate(decimal ratePercent, string ratePeriod, DateOnly date)
    {
        var rate = ratePercent / 100m;
        return NormalizeRatePeriod(ratePeriod) switch
        {
            "Day" => rate,
            "Week" => rate / 7m,
            "Month" => rate / DateTime.DaysInMonth(date.Year, date.Month),
            "Year" =>
                rate / 12m / DateTime.DaysInMonth(date.Year, date.Month),
            _ => throw new InvalidOperationException("The saved interest rate period is not supported by the schedule engine.")
        };
    }

    /// <summary>
    /// Recalculates only future unpaid installment interest after a repayment.
    /// The repayment date itself accrues on the pre-payment balance, so the
    /// recalculated balance applies beginning the following day.
    /// </summary>
    public static long RecalculateFutureInterest(
        LoanAccount loan,
        IList<LoanScheduleInstallment> installments,
        DateOnly repaymentDate)
    {
        ValidateTerms(loan);
        if (!loan.RecalculateInterestOnRepayment) return 0;

        var remainingPrincipal = installments.Sum(item =>
            checked(item.PrincipalDueMinorUnits - item.PrincipalPaidMinorUnits));
        if (remainingPrincipal <= 0) return 0;

        var future = installments.Where(item => item.DueDate > repaymentDate)
            .OrderBy(item => item.DueDate)
            .ThenBy(item => item.Sequence)
            .ToList();
        var exactInterestByMonth = new Dictionary<int, decimal>();
        var roundedInterestByMonth = new Dictionary<int, long>();
        var periodStart = repaymentDate.AddDays(1);

        foreach (var installment in future)
        {
            var exactInterestForPeriod = new Dictionary<int, decimal>();
            for (var day = periodStart; day <= installment.DueDate; day = day.AddDays(1))
            {
                var month = day.Year * 100 + day.Month;
                exactInterestForPeriod[month] = exactInterestForPeriod.GetValueOrDefault(month) +
                    remainingPrincipal * DailyRate(loan.InterestRate, loan.InterestRatePeriod ?? string.Empty, day);
            }

            long installmentInterest = 0;
            foreach (var (month, exactAmount) in exactInterestForPeriod.OrderBy(item => item.Key))
            {
                var cumulativeExact = exactInterestByMonth.GetValueOrDefault(month) + exactAmount;
                var cumulativeRounded = decimal.ToInt64(decimal.Round(
                    cumulativeExact, 0, MidpointRounding.AwayFromZero));
                installmentInterest += cumulativeRounded - roundedInterestByMonth.GetValueOrDefault(month);
                exactInterestByMonth[month] = cumulativeExact;
                roundedInterestByMonth[month] = cumulativeRounded;
            }

            installment.InterestDueMinorUnits = Math.Max(installment.InterestPaidMinorUnits, installmentInterest);
            remainingPrincipal = Math.Max(0, checked(remainingPrincipal -
                (installment.PrincipalDueMinorUnits - installment.PrincipalPaidMinorUnits)));
            periodStart = installment.DueDate.AddDays(1);
        }

        return future.Sum(item => item.InterestDueMinorUnits - item.InterestPaidMinorUnits);
    }

    public static string NormalizeRatePeriod(string period) => period.Trim().ToLowerInvariant() switch
    {
        "day" or "daily" => "Day",
        "week" or "weekly" => "Week",
        "month" or "monthly" => "Month",
        "year" or "yearly" or "annual" or "annually" => "Year",
        _ => throw new InvalidOperationException("The saved interest rate period is not supported by the schedule engine.")
    };

    public static string NormalizeCalculationMethod(string method)
    {
        var normalized = new string((method ?? string.Empty).Where(char.IsLetterOrDigit).Select(char.ToUpperInvariant).ToArray());
        return normalized == "REDUCINGBALANCEWITHEQUALINSTALLMENT"
            ? "REDUCINGBALANCEEQUALINSTALLMENT"
            : normalized;
    }

    public static bool HasOutstandingScheduledBalance(IReadOnlyCollection<LoanScheduleInstallment> installments) =>
        installments.Count > 0 && installments.Any(item =>
            item.PrincipalDueMinorUnits > item.PrincipalPaidMinorUnits ||
            item.InterestDueMinorUnits > item.InterestPaidMinorUnits ||
            item.ChargesDueMinorUnits > item.ChargesPaidMinorUnits ||
            item.PenaltiesDueMinorUnits > item.PenaltiesPaidMinorUnits);

    public static bool IsFullySettled(
        IReadOnlyCollection<LoanScheduleInstallment> installments,
        long accruedInterestMinorUnits,
        long suspendedInterestMinorUnits) =>
        installments.Count > 0 &&
        accruedInterestMinorUnits == 0 && suspendedInterestMinorUnits == 0 &&
        installments.All(item =>
            item.PrincipalPaidMinorUnits >= item.PrincipalDueMinorUnits &&
            item.InterestPaidMinorUnits >= item.InterestDueMinorUnits &&
            item.ChargesPaidMinorUnits >= item.ChargesDueMinorUnits &&
            item.PenaltiesPaidMinorUnits >= item.PenaltiesDueMinorUnits);

    public static (long Principal, long Interest, long Charges, long Penalties, long Excess) AllocateRepayment(
        IReadOnlyList<LoanScheduleInstallment> installments,
        string repaymentStrategy,
        long amountMinorUnits,
        DateOnly valueDate,
        string? advancePaymentStrategy = null,
        string advancePaymentsAdjustment = "Adjust Next Installment")
    {
        if (amountMinorUnits <= 0) throw new ArgumentOutOfRangeException(nameof(amountMinorUnits));

        // "No Adjustment" keeps scheduled demand unchanged; the receipt is still allocated
        // against a future installment and its paid amount is recorded.
        var ordered = OrderRepaymentInstallments(
            installments, valueDate, advancePaymentStrategy, advancePaymentsAdjustment);
        if (ordered.Count == 0)
            return (0, 0, 0, 0, amountMinorUnits);

        var remaining = amountMinorUnits;
        long principalPaid = 0;
        long interestPaid = 0;
        long chargesPaid = 0;
        long penaltiesPaid = 0;
        var order = ParseRepaymentStrategy(repaymentStrategy);
        foreach (var installment in ordered)
        {
            foreach (var component in order)
            {
                if (component == LoanRepaymentComponent.Interest)
                {
                    var outstanding = Math.Max(0, installment.InterestDueMinorUnits - installment.InterestPaidMinorUnits);
                    var applied = Math.Min(remaining, outstanding);
                    interestPaid = checked(interestPaid + applied);
                    remaining -= applied;
                }
                else if (component == LoanRepaymentComponent.Principal)
                {
                    var outstanding = Math.Max(0, installment.PrincipalDueMinorUnits - installment.PrincipalPaidMinorUnits);
                    var applied = Math.Min(remaining, outstanding);
                    principalPaid = checked(principalPaid + applied);
                    remaining -= applied;
                }
                else if (component == LoanRepaymentComponent.Charges)
                {
                    var outstanding = Math.Max(0, installment.ChargesDueMinorUnits - installment.ChargesPaidMinorUnits);
                    var applied = Math.Min(remaining, outstanding);
                    chargesPaid = checked(chargesPaid + applied);
                    remaining -= applied;
                }
                else if (component == LoanRepaymentComponent.Penalties)
                {
                    var outstanding = Math.Max(0, installment.PenaltiesDueMinorUnits - installment.PenaltiesPaidMinorUnits);
                    var applied = Math.Min(remaining, outstanding);
                    penaltiesPaid = checked(penaltiesPaid + applied);
                    remaining -= applied;
                }
                if (remaining == 0) break;
            }
            if (remaining == 0) break;
        }

        return (principalPaid, interestPaid, chargesPaid, penaltiesPaid, remaining);
    }

    public static IReadOnlyList<LoanScheduleInstallment> OrderRepaymentInstallments(
        IReadOnlyList<LoanScheduleInstallment> installments,
        DateOnly valueDate,
        string? advancePaymentStrategy,
        string advancePaymentsAdjustment)
    {
        var normalizedStrategy = new string((advancePaymentStrategy ?? string.Empty)
            .Where(char.IsLetterOrDigit).Select(char.ToUpperInvariant).ToArray());
        var normalizedAdjustment = new string((advancePaymentsAdjustment ?? string.Empty)
            .Where(char.IsLetterOrDigit).Select(char.ToUpperInvariant).ToArray());
        if (normalizedStrategy.Length > 0 &&
            normalizedStrategy is not ("NEXTINSTALLMENT" or "LASTINSTALLMENT"))
            throw new InvalidOperationException("The saved advance payment strategy is not supported.");
        if (normalizedAdjustment is not ("ADJUSTNEXTINSTALLMENT" or "ADJUSTLASTINSTALLMENT" or "NOADJUSTMENT"))
            throw new InvalidOperationException("The saved advance payments adjustment is not supported.");

        var due = installments.Where(item => item.DueDate <= valueDate)
            .OrderBy(item => item.DueDate).ThenBy(item => item.Sequence);
        var future = installments.Where(item => item.DueDate > valueDate);
        var lastFirst = normalizedStrategy == "LASTINSTALLMENT" ||
            (normalizedStrategy.Length == 0 && normalizedAdjustment == "ADJUSTLASTINSTALLMENT");
        return due.Concat(lastFirst
                ? future.OrderByDescending(item => item.DueDate).ThenByDescending(item => item.Sequence)
                : future.OrderBy(item => item.DueDate).ThenBy(item => item.Sequence))
            .ToList();
    }

    public static void ReverseRepaymentAllocation(
        IList<LoanScheduleInstallment> installments,
        string repaymentStrategy,
        long principalMinorUnits,
        long interestMinorUnits,
        long chargesMinorUnits,
        long penaltiesMinorUnits,
        DateOnly valueDate,
        string? advancePaymentStrategy = null,
        string advancePaymentsAdjustment = "Adjust Next Installment")
    {
        if (principalMinorUnits < 0 || interestMinorUnits < 0 || chargesMinorUnits < 0 || penaltiesMinorUnits < 0)
            throw new ArgumentOutOfRangeException(nameof(principalMinorUnits), "Reversed repayment components cannot be negative.");

        var remaining = new Dictionary<LoanRepaymentComponent, long>
        {
            [LoanRepaymentComponent.Principal] = principalMinorUnits,
            [LoanRepaymentComponent.Interest] = interestMinorUnits,
            [LoanRepaymentComponent.Charges] = chargesMinorUnits,
            [LoanRepaymentComponent.Penalties] = penaltiesMinorUnits
        };
        var reverseOrder = ParseRepaymentStrategy(repaymentStrategy).Reverse().ToList();
        var installmentsInReverse = OrderRepaymentInstallments(
            installments.ToList(), valueDate, advancePaymentStrategy, advancePaymentsAdjustment).Reverse();

        foreach (var installment in installmentsInReverse)
        {
            foreach (var component in reverseOrder)
            {
                var paid = component switch
                {
                    LoanRepaymentComponent.Principal => installment.PrincipalPaidMinorUnits,
                    LoanRepaymentComponent.Interest => installment.InterestPaidMinorUnits,
                    LoanRepaymentComponent.Charges => installment.ChargesPaidMinorUnits,
                    LoanRepaymentComponent.Penalties => installment.PenaltiesPaidMinorUnits,
                    _ => throw new InvalidOperationException("The saved repayment strategy contains an unsupported component.")
                };
                var unapplied = Math.Min(remaining[component], paid);
                switch (component)
                {
                    case LoanRepaymentComponent.Principal:
                        installment.PrincipalPaidMinorUnits -= unapplied;
                        break;
                    case LoanRepaymentComponent.Interest:
                        installment.InterestPaidMinorUnits -= unapplied;
                        break;
                    case LoanRepaymentComponent.Charges:
                        installment.ChargesPaidMinorUnits -= unapplied;
                        break;
                    case LoanRepaymentComponent.Penalties:
                        installment.PenaltiesPaidMinorUnits -= unapplied;
                        break;
                }
                remaining[component] -= unapplied;
            }
        }

        if (remaining.Values.Any(amount => amount != 0))
            throw new InvalidOperationException("The repayment allocation no longer matches the posted schedule; its reversal is unsafe.");
    }

    public static IReadOnlyList<LoanRepaymentComponent> ParseRepaymentStrategy(string repaymentStrategy)
    {
        if (string.IsNullOrWhiteSpace(repaymentStrategy))
            throw new InvalidOperationException("The saved repayment strategy is missing.");

        var components = repaymentStrategy
            .Replace(" and ", ",", StringComparison.OrdinalIgnoreCase)
            .Split(',', StringSplitOptions.TrimEntries);
        var order = new List<LoanRepaymentComponent>(components.Length);
        foreach (var component in components)
        {
            var parsed = component.ToLowerInvariant() switch
            {
                "charges" => LoanRepaymentComponent.Charges,
                "interest" => LoanRepaymentComponent.Interest,
                "penalties" => LoanRepaymentComponent.Penalties,
                "principal" => LoanRepaymentComponent.Principal,
                _ => throw new InvalidOperationException("The saved repayment strategy contains an unsupported component.")
            };
            if (order.Contains(parsed))
                throw new InvalidOperationException("The saved repayment strategy contains a duplicate component.");
            order.Add(parsed);
        }

        if (order.Count == 0)
            throw new InvalidOperationException("The saved repayment strategy has no components.");
        return order;
    }
    private static long CalculateRepaymentChargeForInstallment(
        LoanAccount loan, long principalMinorUnits, int installmentCount, int installmentIndex)
    {
        if (installmentCount <= 0) return 0;
        if (installmentIndex < 0 || installmentIndex >= installmentCount)
            throw new ArgumentOutOfRangeException(nameof(installmentIndex));

        var totalCharges = 0m;
        foreach (var charge in loan.Charges)
        {
            if (!string.Equals(charge.PaymentMode, "Payment Upon Loan Repayment", StringComparison.OrdinalIgnoreCase))
                continue;
            var chargeAmount = charge.ChargeFeeType.Trim().Equals("Percentage", StringComparison.OrdinalIgnoreCase)
                ? principalMinorUnits * charge.Value / 100m
                : charge.Value * 100m;
            totalCharges += chargeAmount;
        }

        var roundedTotal = decimal.ToInt64(decimal.Round(totalCharges, 0, MidpointRounding.AwayFromZero));
        var baseInstallmentAmount = Math.DivRem(roundedTotal, installmentCount, out var remainder);
        return baseInstallmentAmount + (installmentIndex < remainder ? 1 : 0);
    }
}
