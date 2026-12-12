namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Derives operational DPD and scheduled principal/interest arrears from persisted
/// installment balances and terms copied from the saved product. Non-scheduled
/// fees and penalties are not part of this calculation. This is not a regulatory
/// classification.
/// </summary>
public static class LoanDelinquencyService
{
    public static LoanDelinquencySnapshot Calculate(
        LoanAccount loan,
        IReadOnlyCollection<LoanScheduleInstallment> installments,
        DateOnly asOfDate,
        IReadOnlySet<DateOnly>? holidayDates = null)
    {
        if (loan.GracePeriodBeforeArrear < 0)
            throw new InvalidOperationException("The saved arrears grace period cannot be negative.");
        if (loan.DaysBeforeNPA < 0)
            throw new InvalidOperationException("The saved NPA threshold cannot be negative.");

        if (installments.Any(item => item.PrincipalDueMinorUnits < 0 || item.InterestDueMinorUnits < 0 ||
                item.PrincipalPaidMinorUnits < 0 || item.InterestPaidMinorUnits < 0 ||
                item.PrincipalPaidMinorUnits > item.PrincipalDueMinorUnits ||
                item.InterestPaidMinorUnits > item.InterestDueMinorUnits))
            throw new InvalidOperationException("A saved loan schedule contains invalid due or paid amounts.");

        var excludedHolidays = loan.ExcludeHolidaysOnArrears
            ? holidayDates ?? new HashSet<DateOnly>()
            : new HashSet<DateOnly>();
        var overdue = installments
            .Select(item => (Installment: item, DaysPastDue: CalculateDaysPastDue(
                item.DueDate, loan.GracePeriodBeforeArrear, asOfDate, excludedHolidays)))
            .Where(item => item.DaysPastDue > 0)
            .Where(item => item.Installment.PrincipalDueMinorUnits > item.Installment.PrincipalPaidMinorUnits ||
                item.Installment.InterestDueMinorUnits > item.Installment.InterestPaidMinorUnits)
            .ToList();

        var oldestUnpaidDueDate = overdue.Count == 0 ? (DateOnly?)null : overdue.Min(item => item.Installment.DueDate);
        var daysPastDue = overdue.Count == 0 ? 0 : overdue.Max(item => item.DaysPastDue);
        var principal = overdue.Sum(item => item.Installment.PrincipalDueMinorUnits - item.Installment.PrincipalPaidMinorUnits);
        var interest = overdue.Sum(item => item.Installment.InterestDueMinorUnits - item.Installment.InterestPaidMinorUnits);
        var npaThreshold = loan.DaysBeforeNPA > 0 ? loan.DaysBeforeNPA : (int?)null;

        return new LoanDelinquencySnapshot(
            asOfDate,
            oldestUnpaidDueDate,
            daysPastDue,
            GetAgingBucket(daysPastDue),
            principal,
            interest,
            checked(principal + interest),
            npaThreshold,
            npaThreshold is { } threshold && daysPastDue >= threshold);
    }

    public static int CalculateDaysPastDue(
        DateOnly dueDate,
        int graceDays,
        DateOnly asOfDate,
        IReadOnlySet<DateOnly>? excludedHolidayDates = null)
    {
        if (graceDays < 0) throw new ArgumentOutOfRangeException(nameof(graceDays));
        var calendarDaysAfterGrace = asOfDate.DayNumber - dueDate.DayNumber - graceDays;
        if (calendarDaysAfterGrace <= 0) return 0;

        var firstOverdueDate = dueDate.AddDays(graceDays + 1);
        var excludedHolidays = excludedHolidayDates?.Count(date => date >= firstOverdueDate && date <= asOfDate) ?? 0;
        return Math.Max(0, calendarDaysAfterGrace - excludedHolidays);
    }

    public static string GetAgingBucket(int daysPastDue) => daysPastDue switch
    {
        <= 0 => "CURRENT",
        <= 30 => "1-30",
        <= 60 => "31-60",
        <= 90 => "61-90",
        _ => "91+"
    };

    public static DateOnly EastAfricaToday(DateTimeOffset now) =>
        DateOnly.FromDateTime(now.ToOffset(TimeSpan.FromHours(3)).DateTime);
}

public sealed record LoanDelinquencySnapshot(
    DateOnly AsOfDate,
    DateOnly? OldestUnpaidDueDate,
    int DaysPastDue,
    string AgingBucket,
    long OverduePrincipalMinorUnits,
    long OverdueInterestMinorUnits,
    long ScheduledPrincipalAndInterestMinorUnits,
    int? NpaThresholdDays,
    bool NpaThresholdReached);
