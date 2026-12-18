using Microsoft.EntityFrameworkCore;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record TrialBalanceLine(
    Guid LedgerId,
    string LedgerCode,
    string LedgerName,
    string GroupType,
    string GroupName,
    string GroupCode,
    int GroupSortOrder,
    long OpeningBalanceMinorUnits,
    string OpeningBalanceDc,
    long DebitMinorUnits,
    long CreditMinorUnits,
    long NetMinorUnits);

public sealed record TrialBalanceReport(
    Guid InstitutionId,
    DateOnly? FromDate,
    DateOnly? ToDate,
    DateOnly? AsOfDate,
    IReadOnlyList<TrialBalanceLine> Lines,
    long TotalDebitMinorUnits,
    long TotalCreditMinorUnits,
    bool Balanced);

public sealed class TrialBalanceService(EnterpriseDbContext db)
{
    public Task<TrialBalanceReport> GetAsync(Guid institutionId, DateOnly? asOfDate, CancellationToken cancellationToken) =>
        GetAsync(institutionId, null, null, asOfDate, cancellationToken);

    public async Task<TrialBalanceReport> GetAsync(
        Guid institutionId,
        DateOnly? fromDate,
        DateOnly? toDate,
        DateOnly? asOfDate,
        CancellationToken cancellationToken)
    {
        var ledgerGroups = await (from ledger in db.CoaLedgers.AsNoTracking()
                                  join group_ in db.CoaGroups.AsNoTracking() on ledger.GroupId equals group_.Id
                                  where ledger.InstitutionId == institutionId
                                  select new
                                  {
                                      ledger.Id,
                                      ledger.Code,
                                      ledger.Name,
                                      GroupType = group_.GroupType,
                                      GroupName = group_.Name,
                                      GroupCode = group_.Code,
                                      GroupSortOrder = group_.SortOrder,
                                      ledger.OpeningBalanceDc,
                                      ledger.OpeningBalanceMinorUnits
                                  })
            .ToListAsync(cancellationToken);

        var journalQuery = from line in db.JournalLines.AsNoTracking()
                           join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                           where line.InstitutionId == institutionId
                           select new { line.LedgerId, line.DebitMinorUnits, line.CreditMinorUnits, entry.PostingDate };

        var openingCutoff = fromDate.HasValue ? fromDate.Value.AddDays(-1) : (DateOnly?)null;
        var openingTotals = openingCutoff is { } cutoff
            ? await journalQuery.Where(x => x.PostingDate <= cutoff)
                .GroupBy(x => x.LedgerId)
                .Select(g => new { LedgerId = g.Key, Net = g.Sum(x => x.DebitMinorUnits - x.CreditMinorUnits) })
                .ToDictionaryAsync(x => x.LedgerId, x => x.Net, cancellationToken)
            : new Dictionary<Guid, long>();

        var movementQuery = journalQuery;
        var movementEnd = toDate ?? asOfDate;
        if (fromDate.HasValue)
            movementQuery = movementQuery.Where(x => x.PostingDate >= fromDate.Value);
        if (movementEnd.HasValue)
            movementQuery = movementQuery.Where(x => x.PostingDate <= movementEnd.Value);

        var totals = await movementQuery
            .GroupBy(x => x.LedgerId)
            .Select(g => new { LedgerId = g.Key, Debit = g.Sum(x => x.DebitMinorUnits), Credit = g.Sum(x => x.CreditMinorUnits) })
            .ToDictionaryAsync(x => x.LedgerId, x => (x.Debit, x.Credit), cancellationToken);

        var lines = ledgerGroups.Select(lg =>
        {
            var (debit, credit) = totals.GetValueOrDefault(lg.Id, (0L, 0L));
            var configuredOpening = lg.OpeningBalanceMinorUnits ?? 0;
            var openingDc = string.IsNullOrWhiteSpace(lg.OpeningBalanceDc) ? "Debit" : lg.OpeningBalanceDc;
            var openingSigned = openingDc.Equals("Credit", StringComparison.OrdinalIgnoreCase)
                ? -configuredOpening
                : configuredOpening;
            var opening = openingSigned + openingTotals.GetValueOrDefault(lg.Id);
            var net = opening + debit - credit;
            return new TrialBalanceLine(
                lg.Id, lg.Code, lg.Name, lg.GroupType, lg.GroupName, lg.GroupCode, lg.GroupSortOrder,
                opening, opening >= 0 ? "Debit" : "Credit", debit, credit, net);
        })
        .Where(l => l.OpeningBalanceMinorUnits != 0 || l.DebitMinorUnits != 0 || l.CreditMinorUnits != 0 || l.NetMinorUnits != 0)
        .OrderBy(l => l.GroupSortOrder).ThenBy(l => l.LedgerCode).ToList();

        var totalDebit = lines.Sum(l => l.DebitMinorUnits);
        var totalCredit = lines.Sum(l => l.CreditMinorUnits);

        return new TrialBalanceReport(
            institutionId, fromDate, toDate, asOfDate, lines, totalDebit, totalCredit, totalDebit == totalCredit);
    }
}
