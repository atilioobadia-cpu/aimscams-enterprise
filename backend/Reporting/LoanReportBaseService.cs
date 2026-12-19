using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

/// <summary>
/// Shared helpers for loan report services.
/// </summary>
public static class LoanReportHelpers
{
    public static async Task<List<LoanAccount>> GetLoanAccountsAsync(EnterpriseDbContext db, Guid institutionId, CancellationToken ct)
    {
        return await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .OrderBy(l => l.AccountNumber)
            .ToListAsync(ct);
    }

    public static string Money(long minorUnits) =>
        (Math.Abs(minorUnits) / 100.0).ToString("N2");
}