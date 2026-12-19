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
    int LoanCount);

public sealed record LoanOfficerIncomeReportView(IReadOnlyList<LoanOfficerIncomeLine> Lines);

public sealed class LoanOfficerIncomeReportService(EnterpriseDbContext db)
{
    public async Task<LoanOfficerIncomeReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .ToListAsync(ct);

        var lines = loans
            .GroupBy(l => new { l.LoanOfficerName, l.BranchId })
            .Select(g => new LoanOfficerIncomeLine(
                g.Key.LoanOfficerName,
                g.Key.BranchId?.ToString() ?? "",
                g.Sum(l => l.DisbursedPrincipalMinorUnits),
                g.Sum(l => l.AccruedInterestMinorUnits),
                g.Sum(l => l.ManagementFeeChargedMinorUnits * 100), // fee in minor units
                g.Sum(l => l.DisbursedPrincipalMinorUnits + l.AccruedInterestMinorUnits),
                g.Count()
            ))
            .OrderBy(l => l.LoanOfficer)
            .ToList();

        return new LoanOfficerIncomeReportView(lines);
    }
}