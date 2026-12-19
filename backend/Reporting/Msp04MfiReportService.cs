using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp04MfiLine(
    string LoanType,
    int NumberOfBorrowers,
    long OutstandingLoanAmountMinorUnits,
    decimal WeightedAvgStraightLineLowest,
    decimal WeightedAvgStraightLineHighest,
    decimal NominalStraightLine,
    decimal WeightedAvgReducingLowest,
    decimal WeightedAvgReducingHighest,
    decimal NominalReducing);

public sealed record Msp04MfiReportView(IReadOnlyList<Msp04MfiLine> Lines);

public sealed class Msp04MfiReportService(EnterpriseDbContext db)
{
    public async Task<Msp04MfiReportView> GetAsync(Guid institutionId, int year, int quarter, CancellationToken ct)
    {
        var quarterEndMonth = quarter * 3;
        var quarterEndDate = new DateOnly(year, quarterEndMonth, DateTime.DaysInMonth(year, quarterEndMonth));

        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.CreatedAt.Date <= quarterEndDate.ToDateTime(TimeOnly.MinValue))
            .ToListAsync(ct);

        var lines = loans
            .GroupBy(l => l.ProductName)
            .Select(g => new Msp04MfiLine(
                g.Key.Replace(" ", ""),
                g.Count(),
                g.Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits),
                0m, 0m, 0m, 0m, 0m, 0m
            ))
            .OrderBy(l => l.LoanType)
            .ToList();

        // Add Total row
        lines.Add(new Msp04MfiLine(
            "Total",
            lines.Sum(l => l.NumberOfBorrowers),
            lines.Sum(l => l.OutstandingLoanAmountMinorUnits),
            0m, 0m, 0m, 0m, 0m, 0m
        ));

        return new Msp04MfiReportView(lines);
    }
}