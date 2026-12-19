using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record FeeStatusLine(
    string AccountNumber,
    string ClientName,
    string FeeType,
    long FeeAmountMinorUnits,
    long PaidAmountMinorUnits,
    long OutstandingAmountMinorUnits,
    string Status,
    string DueDate);

public sealed record FeeStatusReportView(IReadOnlyList<FeeStatusLine> Lines);

public sealed class FeeStatusReportService(EnterpriseDbContext db)
{
    public async Task<FeeStatusReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .OrderBy(l => l.AccountNumber)
            .ToListAsync(ct);

        var lines = loans.Select(l => new FeeStatusLine(
            l.AccountNumber,
            l.MemberName,
            "Management Fee",
            l.ManagementFeeChargedMinorUnits * 100,
            0,
            l.ManagementFeeChargedMinorUnits * 100,
            "Outstanding",
            l.CreatedAt.ToString("yyyy-MM-dd")
        )).ToList();

        return new FeeStatusReportView(lines);
    }
}