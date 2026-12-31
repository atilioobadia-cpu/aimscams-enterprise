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
    long TotalOutstandingChargesMinorUnits,
    string LoanOfficerId = "",
    string ProductId = "",
    string BranchId = "",
    string GroupId = "",
    string Region = "");

public sealed record DeferredInterestReportView(IReadOnlyList<DeferredInterestLine> Lines);

public sealed class DeferredInterestReportService(EnterpriseDbContext db)
{
    public async Task<DeferredInterestReportView> GetAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .OrderBy(l => l.AccountNumber)
            .ToListAsync(cancellationToken);

        var branches = await db.Branches.AsNoTracking()
            .Where(b => b.InstitutionId == institutionId)
            .ToDictionaryAsync(b => b.Id, cancellationToken);

        var clients = await db.Clients.AsNoTracking()
            .Where(c => c.InstitutionId == institutionId)
            .ToDictionaryAsync(c => c.Id, cancellationToken);

        var groups = await db.MemberGroups.AsNoTracking()
            .Where(g => g.InstitutionId == institutionId)
            .ToDictionaryAsync(g => g.Id, cancellationToken);

        var policies = await db.MembershipPolicies.AsNoTracking()
            .Where(p => p.InstitutionId == institutionId)
            .ToDictionaryAsync(p => p.Id, cancellationToken);

        var lines = loans.Select(l =>
        {
            clients.TryGetValue(l.ClientId, out var client);
            var branchId = l.BranchId ?? client?.BranchId;
            var branch = branchId.HasValue && branches.TryGetValue(branchId.Value, out var b) ? b : null;
            var groupId = l.GroupId ?? client?.GroupId;
            var group = groupId.HasValue && groups.TryGetValue(groupId.Value, out var g) ? g : null;
            var policy = client?.MembershipPolicyId is { } pid && policies.TryGetValue(pid, out var p) ? p : null;
            var principalMinor = l.DisbursedPrincipalMinorUnits > 0
                ? l.DisbursedPrincipalMinorUnits
                : decimal.ToInt64(decimal.Round(l.LoanAmount * 100m, 0, MidpointRounding.AwayFromZero));

            return new DeferredInterestLine(
                l.AccountNumber,
                l.AccountNumber,
                l.MemberName,
                branch?.Name ?? "",
                0, // dependents
                "No", // disability
                "", // impairment
                group?.Name ?? "",
                l.TenureUnit,
                l.Tenure,
                l.LoanOfficerName,
                l.ProductName,
                client?.ClientType ?? "INDIVIDUAL",
                policy?.Name ?? "",
                principalMinor,
                l.AccruedInterestMinorUnits,
                0, // charges
                l.RepaidPrincipalMinorUnits,
                0, // repaid interest
                l.AccruedInterestMinorUnits,
                l.AccruedInterestMinorUnits, // outstanding accrued
                l.SuspendedInterestMinorUnits, // deferred
                Math.Max(0L, l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits), // outstanding principal
                l.AccruedInterestMinorUnits, // outstanding interest
                0, // outstanding charges
                l.LoanOfficerId != Guid.Empty ? l.LoanOfficerId.ToString() : "",
                l.ProductId != Guid.Empty ? l.ProductId.ToString() : "",
                branchId?.ToString() ?? "",
                groupId?.ToString() ?? "",
                branch?.Region ?? ""
            );
        }).ToList();

        return new DeferredInterestReportView(lines);
    }
}