using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record LoanInsuranceLine(
    string LoanNumber,
    string AccountNumber,
    string ClientName,
    string Branch,
    string LoanProduct,
    long LoanAmountMinorUnits,
    long InsuranceAmountMinorUnits,
    string Status);

public sealed record LoanInsuranceReportView(IReadOnlyList<LoanInsuranceLine> Lines);

public sealed class LoanInsuranceReportService(EnterpriseDbContext db)
{
    public async Task<LoanInsuranceReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .OrderBy(l => l.AccountNumber)
            .ToListAsync(ct);

        var lines = loans.Select(l => new LoanInsuranceLine(
            l.AccountNumber,
            l.AccountNumber,
            l.MemberName,
            l.BranchId?.ToString() ?? "",
            l.ProductName,
            l.DisbursedPrincipalMinorUnits,
            0, // insurance amount - not tracked separately
            l.Status
        )).ToList();

        return new LoanInsuranceReportView(lines);
    }
}