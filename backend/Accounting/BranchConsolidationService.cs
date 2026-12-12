using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed record BranchConsolidationItem(
    Guid BranchId,
    string BranchName,
    string BranchCode,
    int TransactionCount,
    long TotalDebitMinorUnits,
    long TotalCreditMinorUnits,
    long NetMinorUnits);

public sealed record BranchConsolidationView(
    Guid InstitutionId,
    Guid? FilterBranchId,
    IReadOnlyList<BranchConsolidationItem> Branches,
    int ConsolidatedTransactionCount,
    long ConsolidatedDebitMinorUnits,
    long ConsolidatedCreditMinorUnits,
    long ConsolidatedNetMinorUnits,
    string BasisNote);

public sealed class BranchConsolidationService(EnterpriseDbContext db)
{
    public async Task<BranchConsolidationView> GetAsync(Guid institutionId, Guid? branchId, CancellationToken cancellationToken)
    {
        var branches = await db.Branches.AsNoTracking()
            .Where(b => b.InstitutionId == institutionId)
            .OrderBy(b => b.Name)
            .ToListAsync(cancellationToken);

        var rows = await (from jl in db.JournalLines.AsNoTracking()
                          join je in db.JournalEntries.AsNoTracking() on jl.JournalEntryId equals je.Id
                          join t in db.FinancialTransactions.AsNoTracking() on je.TransactionId equals t.Id
                          where jl.InstitutionId == institutionId
                          select new { jl.DebitMinorUnits, jl.CreditMinorUnits, t.BranchId, t.Id })
            .ToListAsync(cancellationToken);

        if (branchId.HasValue)
            rows = rows.Where(r => r.BranchId == branchId.Value).ToList();

        var byBranch = branches
            .Where(b => !branchId.HasValue || b.Id == branchId.Value)
            .Select(b =>
            {
                var br = rows.Where(r => r.BranchId == b.Id).ToList();
                return new BranchConsolidationItem(
                    b.Id, b.Name, b.Code,
                    br.Select(r => r.Id).Distinct().Count(),
                    br.Sum(r => r.DebitMinorUnits),
                    br.Sum(r => r.CreditMinorUnits),
                    br.Sum(r => r.DebitMinorUnits - r.CreditMinorUnits));
            }).ToList();

        return new BranchConsolidationView(
            institutionId,
            branchId,
            byBranch,
            rows.Select(r => r.Id).Distinct().Count(),
            rows.Sum(r => r.DebitMinorUnits),
            rows.Sum(r => r.CreditMinorUnits),
            rows.Sum(r => r.DebitMinorUnits - r.CreditMinorUnits),
            "Consolidated totals aggregate posted journal lines by branch; each transaction is counted once under its owning branch to avoid double-counting.");
    }
}
