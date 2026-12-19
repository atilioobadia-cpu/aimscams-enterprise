using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record LoanRepaymentScheduleLine(
    string AccountNumber,
    string ClientName,
    int Sequence,
    string DueDate,
    long PrincipalDueMinorUnits,
    long InterestDueMinorUnits,
    long ChargesDueMinorUnits,
    long TotalDueMinorUnits,
    long PrincipalPaidMinorUnits,
    long InterestPaidMinorUnits,
    long ChargesPaidMinorUnits,
    long TotalPaidMinorUnits);

public sealed record LoanRepaymentScheduleReportView(IReadOnlyList<LoanRepaymentScheduleLine> Lines);

public sealed class LoanRepaymentScheduleReportService(EnterpriseDbContext db)
{
    public async Task<LoanRepaymentScheduleReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var rows = await (from inst in db.LoanScheduleInstallments.AsNoTracking()
                          join acct in db.LoanAccounts.AsNoTracking() on inst.LoanAccountId equals acct.Id
                          join client in db.Clients.AsNoTracking() on acct.ClientId equals client.Id
                          where inst.InstitutionId == institutionId
                          orderby acct.AccountNumber, inst.Sequence
                          select new { inst, acct, client })
            .ToListAsync(ct);

        var lines = rows.Select(r => new LoanRepaymentScheduleLine(
            r.acct.AccountNumber,
            r.client.FullName,
            r.inst.Sequence,
            r.inst.DueDate.ToString("yyyy-MM-dd"),
            r.inst.PrincipalDueMinorUnits,
            r.inst.InterestDueMinorUnits,
            r.inst.ChargesDueMinorUnits,
            r.inst.PrincipalDueMinorUnits + r.inst.InterestDueMinorUnits + r.inst.ChargesDueMinorUnits + r.inst.PenaltiesDueMinorUnits,
            r.inst.PrincipalPaidMinorUnits,
            r.inst.InterestPaidMinorUnits,
            r.inst.ChargesPaidMinorUnits,
            r.inst.PrincipalPaidMinorUnits + r.inst.InterestPaidMinorUnits + r.inst.ChargesPaidMinorUnits + r.inst.PenaltiesPaidMinorUnits
        )).ToList();

        return new LoanRepaymentScheduleReportView(lines);
    }
}