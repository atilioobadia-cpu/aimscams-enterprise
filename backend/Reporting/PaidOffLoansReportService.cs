using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record PaidOffLoanLine(
    string AccountNumber,
    string ClientName,
    string Branch,
    string LoanProduct,
    long LoanAmountMinorUnits,
    long TotalRepaidMinorUnits,
    string DisbursementDate,
    string PaidOffDate);

public sealed record PaidOffLoansReportView(IReadOnlyList<PaidOffLoanLine> Lines);

public sealed class PaidOffLoansReportService(EnterpriseDbContext db)
{
    public async Task<PaidOffLoansReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.Status == "PaidOff")
            .OrderBy(l => l.AccountNumber)
            .ToListAsync(ct);

        var lines = loans.Select(l => new PaidOffLoanLine(
            l.AccountNumber,
            l.MemberName,
            l.BranchId?.ToString() ?? "",
            l.ProductName,
            l.DisbursedPrincipalMinorUnits,
            l.RepaidPrincipalMinorUnits,
            l.CreatedAt.ToString("yyyy-MM-dd"),
            l.CreatedAt.ToString("yyyy-MM-dd")
        )).ToList();

        return new PaidOffLoansReportView(lines);
    }
}