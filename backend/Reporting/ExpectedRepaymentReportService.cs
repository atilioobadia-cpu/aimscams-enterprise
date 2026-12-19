using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record ExpectedRepaymentLine(
    string AccountNumber,
    string ClientName,
    string MembershipPolicy,
    string PhoneNumber,
    string Branch,
    int NumberOfDependents,
    string PersonWithDisability,
    string ImpairmentType,
    string DueDate,
    long PrincipalBalanceMinorUnits,
    long PrincipalDueMinorUnits,
    long InterestDueMinorUnits,
    long PenaltyDueMinorUnits,
    long TotalDueMinorUnits);

public sealed record ExpectedRepaymentReportView(IReadOnlyList<ExpectedRepaymentLine> Lines);

public sealed class ExpectedRepaymentReportService(EnterpriseDbContext db)
{
    public async Task<ExpectedRepaymentReportView> GetAsync(Guid institutionId, DateOnly fromDate, DateOnly toDate, CancellationToken ct)
    {
        var rows = await (from inst in db.LoanScheduleInstallments.AsNoTracking()
                          join acct in db.LoanAccounts.AsNoTracking() on inst.LoanAccountId equals acct.Id
                          join client in db.Clients.AsNoTracking() on acct.ClientId equals client.Id
                          where inst.InstitutionId == institutionId &&
                                inst.DueDate >= fromDate && inst.DueDate <= toDate
                          orderby inst.DueDate, acct.AccountNumber
                          select new { inst, acct, client })
            .ToListAsync(ct);

        var lines = rows.Select(r => new ExpectedRepaymentLine(
            r.acct.AccountNumber,
            r.client.FullName,
            "", // membership policy
            r.client.Phone ?? "",
            r.acct.BranchId?.ToString() ?? "",
            0, // dependents
            "No", // disability
            "", // impairment
            r.inst.DueDate.ToString("yyyy-MM-dd"),
            r.acct.DisbursedPrincipalMinorUnits - r.acct.RepaidPrincipalMinorUnits,
            r.inst.PrincipalDueMinorUnits,
            r.inst.InterestDueMinorUnits,
            r.inst.PenaltiesDueMinorUnits,
            r.inst.PrincipalDueMinorUnits + r.inst.InterestDueMinorUnits + r.inst.ChargesDueMinorUnits + r.inst.PenaltiesDueMinorUnits
        )).ToList();

        return new ExpectedRepaymentReportView(lines);
    }
}