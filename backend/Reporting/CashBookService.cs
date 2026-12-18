using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record CashBookLine(
    DateOnly Date,
    string LedgerCode,
    string LedgerName,
    string GroupName,
    long DebitMinorUnits,
    long CreditMinorUnits,
    long BalanceMinorUnits);

public sealed record CashBookView(
    string FromDate,
    string ToDate,
    IReadOnlyList<CashBookLine> Lines);

public sealed class CashBookService(EnterpriseDbContext db)
{
    public async Task<CashBookView> GetAsync(Guid institutionId, DateOnly fromDate, DateOnly toDate, CancellationToken cancellationToken)
    {
        var rows = await (from line in db.JournalLines.AsNoTracking()
                          join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                          join transaction in db.FinancialTransactions.AsNoTracking() on entry.TransactionId equals transaction.Id
                          join ledger in db.CoaLedgers.AsNoTracking() on line.LedgerId equals ledger.Id
                          join group_ in db.CoaGroups.AsNoTracking() on ledger.GroupId equals group_.Id
                          where line.InstitutionId == institutionId &&
                                entry.PostingDate >= fromDate && entry.PostingDate <= toDate &&
                                (transaction.BranchId == null || true)
                          orderby entry.PostingDate, entry.CreatedAt, line.LineNo
                          select new { entry.PostingDate, line.LedgerCode, line.LedgerName, group_.Name, line.DebitMinorUnits, line.CreditMinorUnits })
            .ToListAsync(cancellationToken);

        var lines = rows.Select(r => new CashBookLine(
            r.PostingDate,
            r.LedgerCode,
            r.LedgerName,
            r.Name,
            r.DebitMinorUnits,
            r.CreditMinorUnits,
            r.DebitMinorUnits - r.CreditMinorUnits)).ToList();

        return new CashBookView(fromDate.ToString("yyyy-MM-dd"), toDate.ToString("yyyy-MM-dd"), lines);
    }
}