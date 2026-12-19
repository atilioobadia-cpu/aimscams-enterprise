using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp01Line(
    string ItemName,
    long MonthToDateMinorUnits,
    long PreviousMonthMinorUnits);

public sealed record Msp01ReportView(IReadOnlyList<Msp01Line> Lines);

public sealed class Msp01ReportService(EnterpriseDbContext db)
{
    public async Task<Msp01ReportView> GetAsync(Guid institutionId, DateOnly asOfDate, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .ToListAsync(ct);

        var shortTerm = loans.Where(l => l.Tenure <= 12 && l.TenureUnit == "Months").Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits);
        var mediumTerm = loans.Where(l => l.Tenure > 12 && l.Tenure <= 36 && l.TenureUnit == "Months").Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits);
        var longTerm = loans.Where(l => l.Tenure > 36 && l.TenureUnit == "Months").Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits);

        var lines = new List<Msp01Line>
        {
            new("Short-term Loans (<= 1 year)", shortTerm, shortTerm),
            new("Medium-term Loans (>1<=3 years)", mediumTerm, mediumTerm),
            new("Long-term Loans (>3 years)", longTerm, longTerm),
            new("Loan Participations*", 0, 0),
            new("(Less the Allowance for Loan Losses)", 0, 0),
            new("Total Net Loans", shortTerm + mediumTerm + longTerm, shortTerm + mediumTerm + longTerm),
        };

        return new Msp01ReportView(lines);
    }
}