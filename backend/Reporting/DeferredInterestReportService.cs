using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record DeferredInterestLine(
    string LoanNumber,
    string AccountNumber,
    string ClientName,
    string Branch,
    int NumberOfDependents,
    string PersonWithDisability,
    string ImpairmentType,
    string Group,
    string TenureType,
    int Tenure,
    string LoanOfficer,
    string LoanProduct,
    string MemberType,
    string MembershipPolicy,
    long PrincipalAmountMinorUnits,
    long InterestAmountMinorUnits,
    long ChargesMinorUnits,
    long TotalRepaidPrincipalMinorUnits,
    long TotalRepaidInterestMinorUnits,
    long AccruedInterestMinorUnits,
    long OutstandingAccruedInterestMinorUnits,
    long DeferredInterestMinorUnits,
    long TotalOutstandingPrincipalMinorUnits,
    long TotalOutstandingInterestMinorUnits,
    long TotalOutstandingChargesMinorUnits);

public sealed record DeferredInterestReportView(IReadOnlyList<DeferredInterestLine> Lines);

public sealed class DeferredInterestReportService(EnterpriseDbContext db)
{
    public async Task<DeferredInterestReportView> GetAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .OrderBy(l => l.AccountNumber)
            .ToListAsync(cancellationToken);

        var lines = loans.Select(l => new DeferredInterestLine(
            l.AccountNumber,
            l.AccountNumber,
            l.MemberName,
            l.BranchId?.ToString() ?? "",
            0, // dependents
            "No", // disability
            "", // impairment
            "", // group
            l.TenureUnit,
            l.Tenure,
            l.LoanOfficerName,
            l.ProductName,
            "INDIVIDUAL", // member type
            "", // membership policy
            l.DisbursedPrincipalMinorUnits,
            l.AccruedInterestMinorUnits,
            0, // charges
            l.RepaidPrincipalMinorUnits,
            0, // repaid interest
            l.AccruedInterestMinorUnits,
            l.AccruedInterestMinorUnits, // outstanding accrued
            l.SuspendedInterestMinorUnits, // deferred
            l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits, // outstanding principal
            l.AccruedInterestMinorUnits, // outstanding interest
            0 // outstanding charges
        )).ToList();

        return new DeferredInterestReportView(lines);
    }
}