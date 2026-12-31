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
    private static readonly (string Category, int DaysFrom, int? DaysTo, int RateBasisPoints)[] DefaultBuckets =
    [
        ("Normal (0%)", 0, 29, 0),
        ("Watch (1%)", 30, 59, 100),
        ("Substandard (25%)", 60, 89, 2500),
        ("Doubtful (50%)", 90, 119, 5000),
        ("Loss (100%)", 120, null, 10000),
    ];

    public Task<RiskClassificationOfAssetsReportView> GetAsync(Guid institutionId, CancellationToken ct) =>
        GetAsync(new BranchScope(institutionId, Guid.Empty, true, []), ct);

    public async Task<RiskClassificationOfAssetsReportView> GetAsync(BranchScope scope, CancellationToken ct)
    {
        var loansQuery = db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == scope.InstitutionId);
        if (!scope.InstitutionWide)
        {
            loansQuery = loansQuery.Where(l => l.BranchId.HasValue && scope.BranchIds.Contains(l.BranchId.Value));
        }

        var loans = await loansQuery.ToListAsync(ct);

        var activeRule = await db.LoanProvisioningRules.AsNoTracking()
            .Include(r => r.Criteria)
            .Where(r => r.InstitutionId == scope.InstitutionId && r.Status == "ACTIVE")
            .OrderBy(r => r.Name)
            .FirstOrDefaultAsync(ct);

        var buckets = activeRule is { Criteria.Count: > 0 }
            ? activeRule.Criteria
                .OrderBy(c => c.DaysFrom)
                .Select(c => (
                    Category: $"{c.Category} ({c.RateBasisPoints / 100m:0.##}%)",
                    c.DaysFrom,
                    c.DaysTo,
                    c.RateBasisPoints))
                .ToArray()
            : DefaultBuckets;

        var exposedLoans = loans
            .Select(l => (
                Loan: l,
                Exposure: l.DisbursedPrincipalMinorUnits > 0
                    ? Math.Max(0L, l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits)
                    : decimal.ToInt64(decimal.Round(Math.Max(0m, l.Balance) * 100m, 0, MidpointRounding.AwayFromZero))))
            .Where(x => x.Exposure > 0)
            .ToList();

        var lines = buckets.Select(bucket =>
        {
            var matched = exposedLoans.Where(x =>
                x.Loan.OverdueDays >= bucket.DaysFrom &&
                (bucket.DaysTo is null || x.Loan.OverdueDays <= bucket.DaysTo.Value)).ToList();
            var amount = matched.Sum(x => x.Exposure);
            var provision = decimal.ToInt64(decimal.Round(
                (decimal)amount * bucket.RateBasisPoints / 10000m,
                0,
                MidpointRounding.AwayFromZero));
            return new RiskClassificationLine(bucket.Category, matched.Count, amount, provision);
        }).ToList();

        return new RiskClassificationOfAssetsReportView(lines);
    }
}