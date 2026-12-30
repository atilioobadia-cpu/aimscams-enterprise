using Microsoft.EntityFrameworkCore;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Transactions;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed record TellerReconciliationItem(
    Guid TellerUserId,
    string TellerName,
    Guid BranchId,
    long TotalCashInMinorUnits,
    long TotalCashOutMinorUnits,
    long NetCashMinorUnits,
    int TransactionCount);

public sealed record TellerReconciliationView(
    Guid InstitutionId,
    IReadOnlyList<TellerReconciliationItem> Tellers,
    int TotalTellerCount,
    long ConsolidatedNetCashMinorUnits,
    string BasisNote);

public sealed class TellerReconciliationService(EnterpriseDbContext db)
{
    public async Task<TellerReconciliationView> GetAsync(BranchScope scope, CancellationToken cancellationToken)
    {
        var tellers = await db.TellerInfos.AsNoTracking()
            .Where(t => t.InstitutionId == scope.InstitutionId &&
                (scope.InstitutionWide || scope.BranchIds.Contains(t.BranchId)))
            .ToListAsync(cancellationToken);

        var tellerIds = tellers.Select(t => t.UserId).ToHashSet();
        var cashLedgerIds = tellers.Select(t => t.GeneralLedgerId).Where(id => id != Guid.Empty).ToHashSet();

        var cashMovements = await (
            from line in db.JournalLines.AsNoTracking()
            join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
            join transaction in db.FinancialTransactions.AsNoTracking() on entry.TransactionId equals transaction.Id
            where line.InstitutionId == scope.InstitutionId && entry.InstitutionId == scope.InstitutionId &&
                transaction.InstitutionId == scope.InstitutionId && transaction.MakerUserId != Guid.Empty &&
                tellerIds.Contains(transaction.MakerUserId) && cashLedgerIds.Contains(line.LedgerId) &&
                transaction.Status == TransactionStatus.Posted && transaction.PostedAt.HasValue &&
                (scope.InstitutionWide || (transaction.BranchId.HasValue && scope.BranchIds.Contains(transaction.BranchId.Value)))
            select new
            {
                transaction.MakerUserId,
                TransactionId = transaction.Id,
                line.LedgerId,
                line.DebitMinorUnits,
                line.CreditMinorUnits,
            })
            .ToListAsync(cancellationToken);

        var byTeller = tellers.Select(t =>
        {
            var tellerLines = cashMovements.Where(line => line.MakerUserId == t.UserId && line.LedgerId == t.GeneralLedgerId).ToList();
            var cashIn = tellerLines.Sum(line => line.DebitMinorUnits);
            var cashOut = tellerLines.Sum(line => line.CreditMinorUnits);
            return new TellerReconciliationItem(
                t.UserId,
                t.TellerName,
                t.BranchId,
                cashIn,
                cashOut,
                cashIn - cashOut,
                tellerLines.Select(line => line.TransactionId).Distinct().Count());
        }).ToList();

        return new TellerReconciliationView(
            scope.InstitutionId,
            byTeller,
            byTeller.Count,
            byTeller.Sum(t => t.NetCashMinorUnits),
            "Totals use posted journal movements on each teller's assigned cash ledger: debits are cash in and credits are cash out.");
    }
}
