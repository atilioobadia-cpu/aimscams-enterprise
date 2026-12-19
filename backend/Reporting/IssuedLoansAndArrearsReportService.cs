using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record IssuedLoanAndArrearsLine(
    string AccountNumber,
    string ClientName,
    string Branch,
    string LoanProduct,
    long LoanAmountMinorUnits,
    long OutstandingBalanceMinorUnits,
    int OverdueDays,
    string Status,
    string DisbursementDate);

public sealed record IssuedLoansAndArrearsReportView(IReadOnlyList<IssuedLoanAndArrearsLine> Lines);

public sealed class IssuedLoansAndArrearsReportService(EnterpriseDbContext db)
{
    public async Task<IssuedLoansAndArrearsReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .OrderBy(l => l.AccountNumber)
            .ToListAsync(ct);

        var lines = loans.Select(l => new IssuedLoanAndArrearsLine(
            l.AccountNumber,
            l.MemberName,
            l.BranchId?.ToString() ?? "",
            l.ProductName,
            l.DisbursedPrincipalMinorUnits,
            l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits,
            l.OverdueDays,
            l.Status,
            l.CreatedAt.ToString("yyyy-MM-dd")
        )).ToList();

        return new IssuedLoansAndArrearsReportView(lines);
    }
}