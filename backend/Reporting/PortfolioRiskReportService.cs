using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record PortfolioRiskLine(
    string RiskCategory,
    int LoanCount,
    long TotalLoanAmountMinorUnits,
    long TotalOutstandingMinorUnits,
    long TotalArrearsMinorUnits,
    double PortfolioAtRiskPercent);

public sealed record PortfolioRiskReportView(IReadOnlyList<PortfolioRiskLine> Lines);

public sealed class PortfolioRiskReportService(EnterpriseDbContext db)
{
    public async Task<PortfolioRiskReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .ToListAsync(ct);

        var categories = new[] { "Normal", "Watch", "Substandard", "Doubtful", "Loss" };
        var lines = categories.Select(cat => new PortfolioRiskLine(
            cat,
            loans.Count(l => l.Status == cat),
            loans.Where(l => l.Status == cat).Sum(l => l.DisbursedPrincipalMinorUnits),
            loans.Where(l => l.Status == cat).Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits),
            loans.Where(l => l.Status == cat).Sum(l => l.OverdueDays > 0 ? l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits : 0),
            loans.Count > 0 ? (double)loans.Count(l => l.Status == cat) / loans.Count * 100 : 0
        )).ToList();

        return new PortfolioRiskReportView(lines);
    }
}