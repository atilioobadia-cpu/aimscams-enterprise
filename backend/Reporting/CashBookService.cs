using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record CashBookLeg(
    string LedgerCode,
    string LedgerName,
    string GroupName,
    long DebitMinorUnits,
    long CreditMinorUnits,
    long BalanceMinorUnits);

public sealed record CashBookGroup(
    DateOnly Date,
    string EntryNumber,
    IReadOnlyList<CashBookLeg> Legs);

public sealed record CashBookView(
    string FromDate,
    string ToDate,
    IReadOnlyList<CashBookGroup> Groups);

public sealed class CashBookService(EnterpriseDbContext db)
{
    public async Task<CashBookView> GetAsync(Guid institutionId, DateOnly fromDate, DateOnly toDate, bool cashOnly, CancellationToken cancellationToken)
    {
        // If cashOnly, first find transaction IDs that involve a cash/bank ledger.
        HashSet<Guid>? cashTransactionIds = null;
        if (cashOnly)
        {
            var cashGroupIds = await db.CoaGroups.AsNoTracking()
                .Where(g => g.InstitutionId == institutionId && g.Code == "1000")
                .Select(g => g.Id).ToListAsync(cancellationToken);
            var cashLedgerIds = await db.CoaLedgers.AsNoTracking()
                .Where(l => l.InstitutionId == institutionId && cashGroupIds.Contains(l.GroupId))
                .Select(l => l.Id).ToListAsync(cancellationToken);
            var cashTxIds = await (from line in db.JournalLines.AsNoTracking()
                                   join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                                   where line.InstitutionId == institutionId && cashLedgerIds.Contains(line.LedgerId)
                                   select entry.TransactionId).Distinct().ToListAsync(cancellationToken);
            cashTransactionIds = new HashSet<Guid>(cashTxIds);
        }

        var rows = await (from line in db.JournalLines.AsNoTracking()
                          join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                          join transaction in db.FinancialTransactions.AsNoTracking() on entry.TransactionId equals transaction.Id
                          join ledger in db.CoaLedgers.AsNoTracking() on line.LedgerId equals ledger.Id
                          join group_ in db.CoaGroups.AsNoTracking() on ledger.GroupId equals group_.Id
                          where line.InstitutionId == institutionId &&
                                entry.PostingDate >= fromDate && entry.PostingDate <= toDate &&
                                (cashTransactionIds == null || cashTransactionIds.Contains(transaction.Id))
                          orderby entry.PostingDate, entry.CreatedAt, line.LineNo
                          select new { entry.PostingDate, EntryNumber = entry.Number, TransactionNumber = transaction.Number, line.LedgerCode, line.LedgerName, group_.GroupType, line.DebitMinorUnits, line.CreditMinorUnits, line.LedgerId })
            .ToListAsync(cancellationToken);

        // Group by transaction (entry number)
        var grouped = new Dictionary<string, (DateOnly Date, string EntryNumber, List<CashBookLeg> Legs)>();
        foreach (var row in rows)
        {
            var key = row.EntryNumber;
            if (!grouped.TryGetValue(key, out var group))
            {
                group = (row.PostingDate, row.EntryNumber, new List<CashBookLeg>());
            }
            group.Legs.Add(new CashBookLeg(
                row.LedgerCode,
                row.LedgerName,
                row.GroupType,
                row.DebitMinorUnits,
                row.CreditMinorUnits,
                row.DebitMinorUnits - row.CreditMinorUnits));
            grouped[key] = group;
        }

        // Order legs within each group: cash/bank (ledger code starting with 10) first, then others
        var groups = grouped.Values
            .OrderBy(g => g.Date)
            .ThenBy(g => g.EntryNumber)
            .Select(g =>
            {
                var orderedLegs = g.Legs
                    .OrderBy(l => l.LedgerCode.StartsWith("10") ? 0 : 1)
                    .ThenBy(l => l.LedgerCode)
                    .ToList();
                return new CashBookGroup(g.Date, g.EntryNumber, orderedLegs);
            })
            .ToList();

        return new CashBookView(fromDate.ToString("yyyy-MM-dd"), toDate.ToString("yyyy-MM-dd"), groups);
    }
}