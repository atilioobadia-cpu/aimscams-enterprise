using Microsoft.EntityFrameworkCore;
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
    public async Task<TellerReconciliationView> GetAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var tellers = await db.TellerInfos.AsNoTracking()
            .Where(t => t.InstitutionId == institutionId)
            .ToListAsync(cancellationToken);

        var tellerIds = tellers.Select(t => t.UserId).ToHashSet();

        var transactions = await db.FinancialTransactions.AsNoTracking()
            .Where(t => t.InstitutionId == institutionId && t.MakerUserId != Guid.Empty &&
                        tellerIds.Contains(t.MakerUserId) && t.Status == TransactionStatus.Posted && t.PostedAt.HasValue)
            .ToListAsync(cancellationToken);

        var byTeller = tellers.Select(t =>
        {
            var tellerTxns = transactions.Where(tx => tx.MakerUserId == t.UserId).ToList();
            var cashIn = tellerTxns.Where(tx => tx.AmountMinorUnits > 0).Sum(tx => tx.AmountMinorUnits);
            var cashOut = tellerTxns.Where(tx => tx.AmountMinorUnits < 0).Sum(tx => Math.Abs(tx.AmountMinorUnits));
            return new TellerReconciliationItem(
                t.UserId,
                t.TellerName,
                t.BranchId,
                cashIn,
                cashOut,
                cashIn - cashOut,
                tellerTxns.Count);
        }).ToList();

        return new TellerReconciliationView(
            institutionId,
            byTeller,
            byTeller.Count,
            byTeller.Sum(t => t.NetCashMinorUnits),
            "Teller reconciliation aggregates posted transactions by teller user. Cash in/out derived from transaction amounts.");
    }
}
