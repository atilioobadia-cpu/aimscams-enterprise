using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record WrittenOffLoanLine(
    string AccountNumber,
    string ClientName,
    string Branch,
    string LoanProduct,
    long LoanAmountMinorUnits,
    long OutstandingBalanceMinorUnits,
    long WrittenOffAmountMinorUnits,
    string WrittenOffDate);

public sealed record WrittenOffLoanReportView(IReadOnlyList<WrittenOffLoanLine> Lines);

public sealed class WrittenOffLoanReportService(EnterpriseDbContext db)
{
    public async Task<WrittenOffLoanReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.Status == "WrittenOff")
            .OrderBy(l => l.AccountNumber)
            .ToListAsync(ct);

        var lines = loans.Select(l => new WrittenOffLoanLine(
            l.AccountNumber,
            l.MemberName,
            l.BranchId?.ToString() ?? "",
            l.ProductName,
            l.DisbursedPrincipalMinorUnits,
            l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits,
            l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits,
            l.CreatedAt.ToString("yyyy-MM-dd")
        )).ToList();

        return new WrittenOffLoanReportView(lines);
    }
}