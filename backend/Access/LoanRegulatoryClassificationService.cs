namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Schedule-derived Mainland Tier 3 SACCOS aging classifications from GN 675,
/// regulations 2 and 40. This does not calculate a provision amount or assert
/// applicability unless the institution's verified profile says Tier 3 SACCOS.
/// Source: https://www.bot.go.tz/Publications/Acts,%20Regulations,%20Circulars,%20Guidelines/Regulations/en/2020031803513151.pdf
/// </summary>
public static class LoanRegulatoryClassificationService
{
    public static LoanRegulatoryClassification? Classify(
        IReadOnlyCollection<LoanScheduleInstallment> installments,
        DateOnly asOfDate)
    {
        if (installments.Count == 0) return null;
        if (installments.Any(item => item.PrincipalDueMinorUnits < 0 || item.InterestDueMinorUnits < 0 ||
                item.PrincipalPaidMinorUnits < 0 || item.InterestPaidMinorUnits < 0 ||
                item.PrincipalPaidMinorUnits > item.PrincipalDueMinorUnits ||
                item.InterestPaidMinorUnits > item.InterestDueMinorUnits))
            throw new InvalidOperationException("A saved loan schedule contains invalid due or paid amounts.");

        var overdue = installments
            .Where(item => item.PrincipalDueMinorUnits > item.PrincipalPaidMinorUnits ||
                           item.InterestDueMinorUnits > item.InterestPaidMinorUnits)
            .Select(item => new
            {
                Item = item,
                DaysPastDue = Math.Max(0, asOfDate.DayNumber - item.DueDate.DayNumber)
            })
            .Where(item => item.DaysPastDue > 0)
            .ToList();

        var oldestUnpaidDueDate = overdue.Count == 0 ? (DateOnly?)null : overdue.Min(item => item.Item.DueDate);
        var daysPastDue = overdue.Count == 0 ? 0 : overdue.Max(item => item.DaysPastDue);
        var (category, minimumProvisionPercent) = daysPastDue switch
        {
            <= 30 => ("Current", (decimal?)null),
            <= 90 => ("Especially Mentioned", 10m),
            <= 180 => ("Substandard", 30m),
            <= 365 => ("Doubtful", 50m),
            _ => ("Loss", 100m)
        };

        var writeOffThresholdDate = oldestUnpaidDueDate?.AddYears(1);
        var writeOffDueToAge = writeOffThresholdDate is { } threshold && asOfDate > threshold;

        return new LoanRegulatoryClassification(
            asOfDate,
            oldestUnpaidDueDate,
            daysPastDue,
            category,
            minimumProvisionPercent,
            daysPastDue >= 90,
            writeOffDueToAge);
    }
}

public sealed record LoanRegulatoryClassification(
    DateOnly AsOfDate,
    DateOnly? OldestUnpaidDueDate,
    int DaysPastDue,
    string Category,
    decimal? MinimumProvisionPercent,
    bool NonAccrualThresholdReached,
    bool WriteOffAgeConditionReached);
