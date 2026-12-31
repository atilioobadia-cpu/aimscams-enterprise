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
    string DisbursementDate,
    string BranchId = "",
    string ProductId = "");

public sealed record IssuedLoansAndArrearsReportView(IReadOnlyList<IssuedLoanAndArrearsLine> Lines);

public sealed class IssuedLoansAndArrearsReportService(EnterpriseDbContext db)
{
    public async Task<IssuedLoansAndArrearsReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .OrderBy(l => l.AccountNumber)
            .ToListAsync(ct);

        var branches = await db.Branches.AsNoTracking()
            .Where(b => b.InstitutionId == institutionId)
            .ToDictionaryAsync(b => b.Id, ct);

        var lines = loans.Select(l =>
        {
            var branch = l.BranchId.HasValue && branches.TryGetValue(l.BranchId.Value, out var b) ? b : null;
            var loanAmountMinor = l.DisbursedPrincipalMinorUnits > 0
                ? l.DisbursedPrincipalMinorUnits
                : decimal.ToInt64(decimal.Round(l.LoanAmount * 100m, 0, MidpointRounding.AwayFromZero));
            var outstandingMinor = l.DisbursedPrincipalMinorUnits > 0
                ? Math.Max(0L, l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits)
                : decimal.ToInt64(decimal.Round(Math.Max(0m, l.Balance) * 100m, 0, MidpointRounding.AwayFromZero));

            return new IssuedLoanAndArrearsLine(
                l.AccountNumber,
                l.MemberName,
                branch?.Name ?? "",
                l.ProductName,
                loanAmountMinor,
                outstandingMinor,
                l.OverdueDays,
                l.Status,
                l.CreatedAt.ToString("yyyy-MM-dd"),
                l.BranchId?.ToString() ?? "",
                l.ProductId != Guid.Empty ? l.ProductId.ToString() : ""
            );
        }).ToList();

        return new IssuedLoansAndArrearsReportView(lines);
    }
}