using Microsoft.EntityFrameworkCore;
using Aimscams.Enterprise.Api.Transactions;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed record InterBranchReconciliationItem(
    Guid TransactionId,
    Guid SourceBranchId,
    string SourceBranchName,
    Guid? TargetBranchId,
    string? TargetBranchName,
    long AmountMinorUnits,
    string Status,
    DateTimeOffset PostedAt);

public sealed record InterBranchReconciliationView(
    Guid InstitutionId,
    IReadOnlyList<InterBranchReconciliationItem> Items,
    int TotalCount,
    long TotalAmountMinorUnits,
    string BasisNote);

public sealed class InterBranchReconciliationService(EnterpriseDbContext db)
{
    public async Task<InterBranchReconciliationView> GetAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var branches = await db.Branches.AsNoTracking()
            .Where(b => b.InstitutionId == institutionId)
            .ToDictionaryAsync(b => b.Id, cancellationToken);

        var transactions = await db.FinancialTransactions.AsNoTracking()
            .Where(t => t.InstitutionId == institutionId && t.BranchId.HasValue &&
                        t.Status == TransactionStatus.Posted && t.PostedAt.HasValue)
            .OrderByDescending(t => t.PostedAt)
            .ToListAsync(cancellationToken);

        var items = transactions
            .Where(t => t.BranchId.HasValue)
            .Select(t =>
            {
                var sourceBranch = branches.TryGetValue(t.BranchId!.Value, out var sb) ? sb : null;
                return new InterBranchReconciliationItem(
                    t.Id,
                    t.BranchId!.Value,
                    sourceBranch?.Name ?? "Unknown",
                    null,
                    null,
                    t.AmountMinorUnits,
                    "Posted",
                    t.PostedAt!.Value);
            })
            .ToList();

        return new InterBranchReconciliationView(
            institutionId,
            items,
            items.Count,
            items.Sum(i => i.AmountMinorUnits),
            "Only posted transactions are included. Target branch is not recorded for these transactions.");
    }
}
