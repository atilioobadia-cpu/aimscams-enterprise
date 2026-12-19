using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp04Line(
    string LoanType,
    int NumberOfBorrowers,
    long OutstandingLoanAmountMinorUnits,
    decimal WeightedAvgStraightLine,
    decimal NominalStraightLowest,
    decimal NominalStraightHighest,
    decimal WeightedAvgReducing,
    decimal NominalReducingLowest,
    decimal NominalReducingHighest);

public sealed record Msp04ReportView(IReadOnlyList<Msp04Line> Lines);

public sealed class Msp04ReportService(EnterpriseDbContext db)
{
    public async Task<Msp04ReportView> GetAsync(Guid institutionId, DateOnly asOfDate, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.CreatedAt.Date <= asOfDate.ToDateTime(TimeOnly.MinValue))
            .ToListAsync(ct);

        var lines = loans
            .GroupBy(l => l.ProductName)
            .Select(g => new Msp04Line(
                g.Key.Replace(" ", ""),
                g.Count(),
                g.Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits),
                0m, 0m, 0m, 0m, 0m, 0m
            ))
            .OrderBy(l => l.LoanType)
            .ToList();

        // Add Total row
        lines.Add(new Msp04Line(
            "Total",
            lines.Sum(l => l.NumberOfBorrowers),
            lines.Sum(l => l.OutstandingLoanAmountMinorUnits),
            0m, 0m, 0m, 0m, 0m, 0m
        ));

        return new Msp04ReportView(lines);
    }
}