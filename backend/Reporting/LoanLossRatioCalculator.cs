using System.Globalization;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record LoanLossRatioAccount(
    Guid Id,
    long CurrentPrincipalBalanceMinorUnits,
    long DisbursedPrincipalMinorUnits,
    long RepaidPrincipalMinorUnits,
    long WrittenOffPrincipalMinorUnits,
    long RecoveredAfterWriteOffMinorUnits);

public sealed record LoanLossRatioEvent(
    Guid LoanAccountId,
    DateOnly ValueDate,
    string Operation,
    long PrincipalMinorUnits);

public sealed record LoanLossRatioResult(
    bool Available,
    string? Reason,
    IReadOnlyList<IReadOnlyList<string>> Rows);

/// <summary>
/// Calculates portfolio loss ratios from posted loan principal events. It refuses
/// to calculate when the event history does not reconcile to persisted loan totals.
/// </summary>
public static class LoanLossRatioCalculator
{
    public static LoanLossRatioResult Calculate(
        IReadOnlyCollection<LoanLossRatioAccount> accounts,
        IReadOnlyCollection<LoanLossRatioEvent> events,
        DateOnly periodStart,
        DateOnly periodEndExclusive)
    {
        if (periodEndExclusive <= periodStart)
            throw new ArgumentOutOfRangeException(nameof(periodEndExclusive));

        var accountById = accounts.ToDictionary(account => account.Id);
        var relevantEvents = events.Where(item => accountById.ContainsKey(item.LoanAccountId)).ToList();
        if (relevantEvents.Any(item => item.PrincipalMinorUnits < 0))
            return Unavailable("Posted loan principal event history contains a negative source amount.");

        foreach (var account in accounts)
        {
            var accountEvents = relevantEvents.Where(item => item.LoanAccountId == account.Id).ToList();
            var disbursed = Sum(accountEvents, "DISBURSEMENT");
            var repaid = Sum(accountEvents, "REPAYMENT");
            var writtenOff = Sum(accountEvents, "WRITE_OFF");
            var recovered = Sum(accountEvents, "RECOVERY");
            if (disbursed != account.DisbursedPrincipalMinorUnits ||
                repaid != account.RepaidPrincipalMinorUnits ||
                writtenOff != account.WrittenOffPrincipalMinorUnits ||
                recovered != account.RecoveredAfterWriteOffMinorUnits)
                return Unavailable("Loan loss ratios require complete posted disbursement, repayment, and write-off history for every loan in scope.");
            var expectedCurrentPrincipal = checked(disbursed - repaid - writtenOff);
            if (expectedCurrentPrincipal < 0 || expectedCurrentPrincipal != account.CurrentPrincipalBalanceMinorUnits)
                return Unavailable("Posted loan principal history does not reconcile to the current loan subledger balance.");
        }

        decimal portfolioMinorUnitDays = 0m;
        var periodDays = periodEndExclusive.DayNumber - periodStart.DayNumber;
        foreach (var account in accounts)
        {
            var accountEvents = relevantEvents.Where(item => item.LoanAccountId == account.Id)
                .OrderBy(item => item.ValueDate)
                .ToList();
            long balance = 0;
            var cursor = periodStart;
            foreach (var dayGroup in accountEvents.GroupBy(item => item.ValueDate).OrderBy(group => group.Key))
            {
                var eventDate = dayGroup.Key;
                if (eventDate >= periodEndExclusive) break;
                if (eventDate >= periodStart)
                    portfolioMinorUnitDays = checked(portfolioMinorUnitDays + (decimal)balance * (eventDate.DayNumber - cursor.DayNumber));

                foreach (var item in dayGroup)
                {
                    balance = item.Operation.ToUpperInvariant() switch
                    {
                        "DISBURSEMENT" => checked(balance + item.PrincipalMinorUnits),
                        "REPAYMENT" or "WRITE_OFF" => checked(balance - item.PrincipalMinorUnits),
                        "RECOVERY" => balance,
                        _ => balance
                    };
                    if (balance < 0)
                        return Unavailable("Posted loan principal events produce a negative portfolio balance.");
                }

                if (eventDate < periodStart)
                    cursor = periodStart;
                else
                    cursor = eventDate;
            }

            if (cursor < periodEndExclusive)
                portfolioMinorUnitDays = checked(portfolioMinorUnitDays + (decimal)balance * (periodEndExclusive.DayNumber - cursor.DayNumber));
        }

        var averagePortfolio = decimal.Round(portfolioMinorUnitDays / periodDays, 0, MidpointRounding.AwayFromZero);
        if (averagePortfolio == 0m)
            return Unavailable("The selected period has no average outstanding principal, so loss ratios have no valid denominator.");
        var chargeOffs = relevantEvents.Where(item => item.Operation.Equals("WRITE_OFF", StringComparison.OrdinalIgnoreCase) &&
                item.ValueDate >= periodStart && item.ValueDate < periodEndExclusive)
            .Sum(item => item.PrincipalMinorUnits);
        var recoveries = relevantEvents.Where(item => item.Operation.Equals("RECOVERY", StringComparison.OrdinalIgnoreCase) &&
                item.ValueDate >= periodStart && item.ValueDate < periodEndExclusive)
            .Sum(item => item.PrincipalMinorUnits);
        var netChargeOffs = checked(chargeOffs - recoveries);
        var periodMonths = CalendarMonthsBetween(periodStart, periodEndExclusive);

        string Format(decimal? value) => value?.ToString("F2", CultureInfo.InvariantCulture) ?? "—";
        decimal? Ratio(long numerator, decimal denominator) => denominator == 0m
            ? null
            : (decimal)numerator / denominator * 100m;

        var chargeOffRatio = Ratio(chargeOffs, averagePortfolio);
        decimal? recoveryRatio = chargeOffs == 0 ? null : (decimal)recoveries / chargeOffs * 100m;
        var netChargeOffRatio = Ratio(netChargeOffs, averagePortfolio);
        decimal? annualLossRate = Ratio(netChargeOffs, averagePortfolio) is { } netRatio
            ? netRatio * 12m / periodMonths
            : null;

        return new LoanLossRatioResult(true, null,
        [
            ["Charge-off Ratio", Format(chargeOffRatio)],
            ["Recovery Ratio", Format(recoveryRatio)],
            ["Net Charge-off Ratio", Format(netChargeOffRatio)],
            ["Annual Loss Rate", Format(annualLossRate)]
        ]);
    }

    private static long Sum(IEnumerable<LoanLossRatioEvent> events, string operation) =>
        events.Where(item => item.Operation.Equals(operation, StringComparison.OrdinalIgnoreCase))
            .Aggregate(0L, (total, item) => checked(total + item.PrincipalMinorUnits));

    private static decimal CalendarMonthsBetween(DateOnly start, DateOnly endExclusive)
    {
        var wholeMonths = (endExclusive.Year - start.Year) * 12 + endExclusive.Month - start.Month;
        var anchor = start.AddMonths(wholeMonths);
        if (anchor > endExclusive)
        {
            wholeMonths--;
            anchor = start.AddMonths(wholeMonths);
        }
        var remainingDays = endExclusive.DayNumber - anchor.DayNumber;
        var daysInNextMonth = anchor.AddMonths(1).DayNumber - anchor.DayNumber;
        return wholeMonths + (decimal)remainingDays / daysInNextMonth;
    }

    private static LoanLossRatioResult Unavailable(string reason) => new(false, reason,
    [
        ["Charge-off Ratio", "—"],
        ["Recovery Ratio", "—"],
        ["Net Charge-off Ratio", "—"],
        ["Annual Loss Rate", "—"]
    ]);
}
