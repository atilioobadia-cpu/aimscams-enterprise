using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record ExpectedPaymentByDateLine(
    string LoanNumber,
    string AccountNumber,
    string ClientName,
    string Branch,
    string DueDate,
    long PrincipalDueMinorUnits,
    long InterestDueMinorUnits,
    long TotalDueMinorUnits);

public sealed record ExpectedPaymentByDateReportView(IReadOnlyList<ExpectedPaymentByDateLine> Lines);

public sealed class ExpectedPaymentByDateReportService(EnterpriseDbContext db)
{
    public async Task<ExpectedPaymentByDateReportView> GetAsync(Guid institutionId, DateOnly fromDate, DateOnly toDate, CancellationToken ct)
    {
        var rows = await (from inst in db.LoanScheduleInstallments.AsNoTracking()
                          join acct in db.LoanAccounts.AsNoTracking() on inst.LoanAccountId equals acct.Id
                          join client in db.Clients.AsNoTracking() on acct.ClientId equals client.Id
                          where inst.InstitutionId == institutionId &&
                                inst.DueDate >= fromDate && inst.DueDate <= toDate
                          orderby inst.DueDate, acct.AccountNumber
                          select new { inst, acct, client })
            .ToListAsync(ct);

        var lines = rows.Select(r => new ExpectedPaymentByDateLine(
            r.acct.AccountNumber,
            r.acct.AccountNumber,
            r.client.FullName,
            r.acct.BranchId?.ToString() ?? "",
            r.inst.DueDate.ToString("yyyy-MM-dd"),
            r.inst.PrincipalDueMinorUnits,
            r.inst.InterestDueMinorUnits,
            r.inst.PrincipalDueMinorUnits + r.inst.InterestDueMinorUnits + r.inst.ChargesDueMinorUnits + r.inst.PenaltiesDueMinorUnits
        )).ToList();

        return new ExpectedPaymentByDateReportView(lines);
    }
}