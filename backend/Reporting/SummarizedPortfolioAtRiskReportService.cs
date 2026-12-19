using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record SummarizedParLine(
    string Range,
    int LoanCount,
    long TotalOutstandingMinorUnits,
    long TotalArrearsMinorUnits,
    double ParPercent);

public sealed record SummarizedPortfolioAtRiskReportView(IReadOnlyList<SummarizedParLine> Lines);

public sealed class SummarizedPortfolioAtRiskReportService(EnterpriseDbContext db)
{
    public async Task<SummarizedPortfolioAtRiskReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .ToListAsync(ct);

        var totalOutstanding = loans.Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits);
        var ranges = new[] { "1-30 days", "31-60 days", "61-90 days", "91-120 days", "120+ days" };
        var lines = ranges.Select((range, i) =>
        {
            var minDays = i * 30 + 1;
            var maxDays = (i + 1) * 30;
            var filtered = loans.Where(l => l.OverdueDays >= minDays && l.OverdueDays <= maxDays).ToList();
            var outstanding = filtered.Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits);
            return new SummarizedParLine(
                range,
                filtered.Count,
                outstanding,
                outstanding,
                totalOutstanding > 0 ? (double)outstanding / totalOutstanding * 100 : 0
            );
        }).ToList();

        return new SummarizedPortfolioAtRiskReportView(lines);
    }
}