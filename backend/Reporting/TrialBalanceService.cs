using Microsoft.EntityFrameworkCore;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record TrialBalanceLine(
    Guid LedgerId,
    string LedgerCode,
    string LedgerName,
    string GroupType,
    long DebitMinorUnits,
    long CreditMinorUnits,
    long NetMinorUnits);

public sealed record TrialBalanceReport(
    Guid InstitutionId,
    DateOnly? AsOfDate,
    IReadOnlyList<TrialBalanceLine> Lines,
    long TotalDebitMinorUnits,
    long TotalCreditMinorUnits,
    bool Balanced);

public sealed class TrialBalanceService(EnterpriseDbContext db)
{
    public async Task<TrialBalanceReport> GetAsync(Guid institutionId, DateOnly? asOfDate, CancellationToken cancellationToken)
    {
        var ledgerGroups = await (from ledger in db.CoaLedgers.AsNoTracking()
                                  join group_ in db.CoaGroups.AsNoTracking() on ledger.GroupId equals group_.Id
                                  where ledger.InstitutionId == institutionId
                                  select new { ledger.Id, ledger.Code, ledger.Name, group_.GroupType })
            .ToListAsync(cancellationToken);

        var journalQuery = from line in db.JournalLines.AsNoTracking()
                           join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                           where line.InstitutionId == institutionId
                           select new { line.LedgerId, line.DebitMinorUnits, line.CreditMinorUnits, entry.PostingDate };
        if (asOfDate.HasValue)
            journalQuery = journalQuery.Where(x => x.PostingDate <= asOfDate.Value);

        var totals = await journalQuery
            .GroupBy(x => x.LedgerId)
            .Select(g => new { LedgerId = g.Key, Debit = g.Sum(x => x.DebitMinorUnits), Credit = g.Sum(x => x.CreditMinorUnits) })
            .ToDictionaryAsync(x => x.LedgerId, x => (x.Debit, x.Credit), cancellationToken);

        var lines = ledgerGroups.Select(lg =>
        {
            var (debit, credit) = totals.GetValueOrDefault(lg.Id, (0L, 0L));
            return new TrialBalanceLine(lg.Id, lg.Code, lg.Name, lg.GroupType, debit, credit, debit - credit);
        }).OrderBy(l => l.LedgerCode).ToList();

        var totalDebit = lines.Sum(l => l.DebitMinorUnits);
        var totalCredit = lines.Sum(l => l.CreditMinorUnits);

        return new TrialBalanceReport(institutionId, asOfDate, lines, totalDebit, totalCredit, totalDebit == totalCredit);
    }
}