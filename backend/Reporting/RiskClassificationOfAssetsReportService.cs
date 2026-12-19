using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record RiskClassificationLine(
    string Category,
    int LoanCount,
    long TotalAmountMinorUnits,
    long ProvisionAmountMinorUnits);

public sealed record RiskClassificationOfAssetsReportView(IReadOnlyList<RiskClassificationLine> Lines);

public sealed class RiskClassificationOfAssetsReportService(EnterpriseDbContext db)
{
    public async Task<RiskClassificationOfAssetsReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .ToListAsync(ct);

        var categories = new[] { "Normal (0%)", "Watch (1%)", "Substandard (25%)", "Doubtful (50%)", "Loss (100%)" };
        var provisions = new[] { 0.0, 0.01, 0.25, 0.50, 1.00 };
        var lines = categories.Select((cat, i) =>
        {
            var amount = loans.Where(l => l.OverdueDays >= i * 30 && l.OverdueDays < (i + 1) * 30).Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits);
            var count = loans.Count(l => l.OverdueDays >= i * 30 && l.OverdueDays < (i + 1) * 30);
            return new RiskClassificationLine(cat, count, amount, (long)(amount * provisions[i]));
        }).ToList();

        return new RiskClassificationOfAssetsReportView(lines);
    }
}