using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record LoanDisbursementLine(
    string DisbursementDate,
    string TransactionNumber,
    string AccountNumber,
    string ClientName,
    string ReferenceId,
    string NationalId,
    string DateOfBirth,
    string Gender,
    string Branch,
    int NumberOfDependents,
    string PersonWithDisability,
    string ImpairmentType,
    string LoanProduct,
    string LoanOfficer,
    string MemberType,
    string MembershipPolicy,
    string TenureType,
    int Tenure,
    long TotalLoanAmountMinorUnits,
    long ChargesMinorUnits,
    long TotalDisbursementAmountMinorUnits,
    long TotalInterestMinorUnits,
    string Group,
    string Region);

public sealed record LoanDisbursementReportView(IReadOnlyList<LoanDisbursementLine> Lines);

public sealed class LoanDisbursementReportService(EnterpriseDbContext db)
{
    public async Task<LoanDisbursementReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .OrderBy(l => l.CreatedAt)
            .ToListAsync(ct);

        var lines = loans.Select(l => new LoanDisbursementLine(
            l.CreatedAt.ToString("yyyy-MM-dd"),
            l.Id.ToString("N")[..8],
            l.AccountNumber,
            l.MemberName,
            l.AccountNumber,
            "",
            "",
            "",
            l.BranchId?.ToString() ?? "",
            0,
            "No",
            "",
            l.ProductName,
            l.LoanOfficerName,
            "Member",
            "",
            l.TenureUnit,
            l.Tenure,
            l.DisbursedPrincipalMinorUnits,
            0,
            l.DisbursedPrincipalMinorUnits,
            l.AccruedInterestMinorUnits,
            "",
            ""
        )).ToList();

        return new LoanDisbursementReportView(lines);
    }
}