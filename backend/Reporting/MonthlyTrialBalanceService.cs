using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record MonthlyTrialBalanceLine(
    string LedgerId,
    string LedgerCode,
    string LedgerName,
    string GroupType,
    string GroupName,
    string GroupCode,
    int GroupSortOrder,
    long PreviousDebitMinorUnits,
    long PreviousCreditMinorUnits,
    long MovementDebitMinorUnits,
    long MovementCreditMinorUnits,
    long ClosingDebitMinorUnits,
    long ClosingCreditMinorUnits);

public sealed record MonthlyTrialBalanceView(
    int Year,
    int Month,
    string PreviousPeriodLabel,
    string CurrentPeriodLabel,
    string ClosingPeriodLabel,
    IReadOnlyList<MonthlyTrialBalanceLine> Lines);

public sealed class MonthlyTrialBalanceService(EnterpriseDbContext db)
{
    public async Task<MonthlyTrialBalanceView> GetAsync(Guid institutionId, int year, int month, CancellationToken cancellationToken)
    {
        if (month < 1 || month > 12) month = DateTime.UtcNow.Month;
        var currentStart = new DateOnly(year, month, 1);
        var currentEnd = currentStart.AddMonths(1).AddDays(-1);
        var previousEnd = currentStart.AddDays(-1);

        var ledgers = await (from ledger in db.CoaLedgers.AsNoTracking()
                             join group_ in db.CoaGroups.AsNoTracking() on ledger.GroupId equals group_.Id
                             where ledger.InstitutionId == institutionId && ledger.IsActive
                             orderby group_.SortOrder, ledger.Code, ledger.Name
                             select new { ledger, group_ })
            .ToListAsync(cancellationToken);

        var previousNet = await LedgerNetByDateAsync(institutionId, previousEnd, cancellationToken);
        var currentMovement = await LedgerMovementAsync(institutionId, currentStart, currentEnd, cancellationToken);
        var closingNet = await LedgerNetByDateAsync(institutionId, currentEnd, cancellationToken);

        var lines = new List<MonthlyTrialBalanceLine>();
        foreach (var item in ledgers)
        {
            var opening = IncludedOpening(item.ledger.OpeningBalanceMinorUnits, item.ledger.OpeningBalanceDc, item.ledger.OpeningDate, previousEnd);
            var prevNet = opening + (previousNet.GetValueOrDefault(item.ledger.Id));
            var movement = currentMovement.GetValueOrDefault(item.ledger.Id);
            var closing = IncludedOpening(item.ledger.OpeningBalanceMinorUnits, item.ledger.OpeningBalanceDc, item.ledger.OpeningDate, currentEnd) +
                          (closingNet.GetValueOrDefault(item.ledger.Id));

            var (prevDebit, prevCredit) = Split(prevNet);
            var (closingDebit, closingCredit) = Split(closing);

            if (prevDebit == 0 && prevCredit == 0 && movement.Debit == 0 && movement.Credit == 0 && closingDebit == 0 && closingCredit == 0)
                continue;

            lines.Add(new MonthlyTrialBalanceLine(
                item.ledger.Id.ToString(),
                item.ledger.Code,
                item.ledger.Name,
                item.group_.GroupType,
                item.group_.Name,
                item.group_.Code ?? "",
                item.group_.SortOrder,
                prevDebit,
                prevCredit,
                movement.Debit,
                movement.Credit,
                closingDebit,
                closingCredit));
        }

        return new MonthlyTrialBalanceView(
            year,
            month,
            $"Trial balance as end of {previousEnd:MMM yyyy}",
            $"Trial balance as of {currentStart:MMM yyyy}",
            $"Closing Balance at end of {currentEnd:MMM yyyy}",
            lines);
    }

    private static (long Debit, long Credit) Split(long net) =>
        net >= 0 ? (net, 0) : (0, -net);

    private static long IncludedOpening(long? amount, string dc, DateOnly? openingDate, DateOnly asAtDate)
    {
        if (openingDate.HasValue && openingDate.Value > asAtDate) return 0;
        var value = amount ?? 0;
        return string.Equals(dc, "Credit", StringComparison.OrdinalIgnoreCase) ? -value : value;
    }

    private async Task<Dictionary<Guid, long>> LedgerNetByDateAsync(Guid institutionId, DateOnly asAtDate, CancellationToken cancellationToken)
    {
        var rows = await (from line in db.JournalLines.AsNoTracking()
                          join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                          where line.InstitutionId == institutionId && entry.PostingDate <= asAtDate
                          group line by line.LedgerId into grouped
                          select new { LedgerId = grouped.Key, Net = grouped.Sum(x => x.DebitMinorUnits - x.CreditMinorUnits) })
            .ToListAsync(cancellationToken);
        return rows.ToDictionary(row => row.LedgerId, row => row.Net);
    }

    private async Task<Dictionary<Guid, (long Debit, long Credit)>> LedgerMovementAsync(Guid institutionId, DateOnly fromDate, DateOnly toDate, CancellationToken cancellationToken)
    {
        var rows = await (from line in db.JournalLines.AsNoTracking()
                          join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                          where line.InstitutionId == institutionId && entry.PostingDate >= fromDate && entry.PostingDate <= toDate
                          group line by line.LedgerId into grouped
                          select new { LedgerId = grouped.Key, Debit = grouped.Sum(x => x.DebitMinorUnits), Credit = grouped.Sum(x => x.CreditMinorUnits) })
            .ToListAsync(cancellationToken);
        return rows.ToDictionary(row => row.LedgerId, row => (row.Debit, row.Credit));
    }
}