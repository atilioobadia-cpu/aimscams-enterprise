using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record LoanOfficerIncomeLine(
    string LoanOfficer,
    string Branch,
    long TotalLoanAmountMinorUnits,
    long TotalInterestMinorUnits,
    long TotalFeesMinorUnits,
    long TotalIncomeMinorUnits,
    int LoanCount,
    string LoanOfficerId = "",
    string BranchId = "",
    string ProductId = "",
    string Region = "");

public sealed record LoanOfficerIncomeReportView(IReadOnlyList<LoanOfficerIncomeLine> Lines);

public sealed class LoanOfficerIncomeReportService(EnterpriseDbContext db)
{
    public async Task<LoanOfficerIncomeReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .ToListAsync(ct);

        var branchIds = loans.Where(l => l.BranchId.HasValue).Select(l => l.BranchId!.Value).Distinct().ToList();
        var branches = await db.Branches.AsNoTracking()
            .Where(b => b.InstitutionId == institutionId && branchIds.Contains(b.Id))
            .ToDictionaryAsync(b => b.Id, ct);

        var lines = loans
            .GroupBy(l => new { l.LoanOfficerId, l.LoanOfficerName, l.BranchId, l.ProductId })
            .Select(g =>
            {
                var branch = g.Key.BranchId.HasValue && branches.TryGetValue(g.Key.BranchId.Value, out var b) ? b : null;
                var officerName = string.IsNullOrWhiteSpace(g.Key.LoanOfficerName) ? "Unassigned" : g.Key.LoanOfficerName.Trim();
                var feesMinor = g.Sum(l => l.ManagementFeeChargedMinorUnits);
                var principalMinor = g.Sum(l => l.DisbursedPrincipalMinorUnits);
                var interestMinor = g.Sum(l => l.AccruedInterestMinorUnits);
                return new LoanOfficerIncomeLine(
                    officerName,
                    branch?.Name ?? (g.Key.BranchId.HasValue ? "Unknown branch" : ""),
                    principalMinor,
                    interestMinor,
                    feesMinor,
                    principalMinor + interestMinor + feesMinor,
                    g.Count(),
                    g.Key.LoanOfficerId != Guid.Empty ? g.Key.LoanOfficerId.ToString() : "",
                    g.Key.BranchId?.ToString() ?? "",
                    g.Key.ProductId != Guid.Empty ? g.Key.ProductId.ToString() : "",
                    branch?.Region ?? "");
            })
            .OrderBy(l => l.LoanOfficer)
            .ToList();

        return new LoanOfficerIncomeReportView(lines);
    }
}