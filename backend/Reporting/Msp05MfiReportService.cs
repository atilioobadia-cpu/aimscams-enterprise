using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp05MfiLine(
    string ItemName,
    long AmountMinorUnits);

public sealed record Msp05MfiReportView(IReadOnlyList<Msp05MfiLine> Lines);

public sealed class Msp05MfiReportService(EnterpriseDbContext db)
{
    public async Task<Msp05MfiReportView> GetAsync(Guid institutionId, int year, int quarter, CancellationToken ct)
    {
        var quarterEndMonth = quarter * 3;
        var quarterEndDate = new DateOnly(year, quarterEndMonth, DateTime.DaysInMonth(year, quarterEndMonth));

        // Get total assets from loan accounts
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.CreatedAt.Date <= quarterEndDate.ToDateTime(TimeOnly.MinValue))
            .ToListAsync(ct);

        var totalAssets = loans.Sum(l => l.DisbursedPrincipalMinorUnits);

        var lines = new List<Msp05MfiLine>
        {
            new("A: TOTAL AVAILABLE LIQUID ASSETS", 0),
            new("Cash in hand", 0),
            new("Balances with Banks and Financial Institutions", 0),
            new("Balances with Micro finance Service Providers", 0),
            new("MNOs Float Cash Balances", 0),
            new("Treasury Bills (Unencumbered)", 0),
            new("Other Government Securities with Residual Maturity of One - Year or Less (Unencumbered)", 0),
            new("Private Securities with Residual Maturity of One Year or Less (Unencumbered)", 0),
            new("Other Liquid Assets Maturing within 12 Months", 0),
            new("B. TOTAL ASSETS", totalAssets),
            new("C: Required Minimum Liquid Assets (5%*B)", totalAssets / 20),
            new("D: Excess (Deficiency) Liquid Assets (A-C)", -totalAssets / 20),
            new("E: Liquid Asset Ratio (A / B)", 0),
        };

        return new Msp05MfiReportView(lines);
    }
}