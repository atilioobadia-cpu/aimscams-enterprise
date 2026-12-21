using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record AccruedInstallmentLine(
    string LoanNumber,
    string AccountNumber,
    string MembershipPolicy,
    string ClientName,
    string Branch,
    int NumberOfDependents,
    string PersonWithDisability,
    string ImpairmentType,
    string Group,
    string DueOn,
    string LoanProduct,
    string AccrualType,
    long PrincipalAmountMinorUnits,
    long InterestAmountMinorUnits,
    long AccruedInterestAmountMinorUnits,
    long PaidAccruedInterestAmountMinorUnits,
    long OutstandingAccruedInterestAmountMinorUnits);

public sealed record AccruedInstallmentsReportView(
    IReadOnlyList<AccruedInstallmentLine> Lines);

public sealed class AccruedInstallmentsReportService(EnterpriseDbContext db)
{
    public async Task<AccruedInstallmentsReportView> GetAsync(Guid institutionId, DateOnly fromDate, DateOnly toDate, CancellationToken cancellationToken)
    {
        var installments = await (from inst in db.LoanScheduleInstallments.AsNoTracking()
                                  join account in db.LoanAccounts.AsNoTracking() on inst.LoanAccountId equals account.Id
                                  join client in db.Clients.AsNoTracking() on account.ClientId equals client.Id
                                  where inst.InstitutionId == institutionId &&
                                        inst.DueDate >= fromDate && inst.DueDate <= toDate
                                  orderby inst.DueDate, account.AccountNumber
                                  select new { inst, account, client })
            .ToListAsync(cancellationToken);

        var lines = installments.Select(x => new AccruedInstallmentLine(
            x.account.AccountNumber,
            x.account.AccountNumber,
            "", // membership policy - not available
            x.client.FullName,
            "", // branch - would need join
            0, // dependents - not in client model
            "No", // disability
            "", // impairment type
            "", // group
            x.inst.DueDate.ToString("yyyy-MM-dd"),
            x.account.ProductName,
            "Interest", // accrual type
            x.inst.PrincipalDueMinorUnits,
            x.inst.InterestDueMinorUnits,
            x.inst.InterestDueMinorUnits - x.inst.InterestPaidMinorUnits, // accrued = due - paid
            x.inst.InterestPaidMinorUnits, // paid accrued
            x.inst.InterestDueMinorUnits - x.inst.InterestPaidMinorUnits // outstanding accrued
        )).ToList();

        return new AccruedInstallmentsReportView(lines);
    }
}