using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record LoanRepaymentLine(
    string TransactionNumber,
    string RepaymentDate,
    string AccountNumber,
    string ClientName,
    string Group,
    string Branch,
    int NumberOfDependents,
    string PersonWithDisability,
    string ImpairmentType,
    string LoanProduct,
    string LoanOfficer,
    string PaymentMethod,
    string MemberType,
    string MembershipPolicy,
    string TenureType,
    int Tenure,
    long PrincipalAmountRepaidMinorUnits,
    long InterestAmountRepaidMinorUnits,
    long ChargesMinorUnits,
    long TotalAmountRepaidMinorUnits);

public sealed record LoanRepaymentReportView(IReadOnlyList<LoanRepaymentLine> Lines);

public sealed class LoanRepaymentReportService(EnterpriseDbContext db)
{
    public async Task<LoanRepaymentReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.RepaidPrincipalMinorUnits > 0)
            .OrderBy(l => l.CreatedAt)
            .ToListAsync(ct);

        var lines = loans.Select(l => new LoanRepaymentLine(
            l.Id.ToString("N")[..8],
            l.CreatedAt.ToString("yyyy-MM-dd"),
            l.AccountNumber,
            l.MemberName,
            "",
            l.BranchId?.ToString() ?? "",
            0,
            "No",
            "",
            l.ProductName,
            l.LoanOfficerName,
            "Cash",
            "Member",
            "",
            l.TenureUnit,
            l.Tenure,
            l.RepaidPrincipalMinorUnits,
            0,
            0,
            l.RepaidPrincipalMinorUnits
        )).ToList();

        return new LoanRepaymentReportView(lines);
    }
}