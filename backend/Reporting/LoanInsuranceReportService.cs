using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record LoanInsuranceLine(
    string LoanNumber,
    string AccountNumber,
    string ClientName,
    string Branch,
    string LoanProduct,
    long LoanAmountMinorUnits,
    long InsuranceAmountMinorUnits,
    string Status,
    string BranchId = "",
    string GroupId = "",
    string Region = "",
    string LoanOfficerId = "",
    string ProductId = "");

public sealed record LoanInsuranceReportView(IReadOnlyList<LoanInsuranceLine> Lines);

public sealed class LoanInsuranceReportService(EnterpriseDbContext db)
{
    public async Task<LoanInsuranceReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .OrderBy(l => l.AccountNumber)
            .ToListAsync(ct);

        var branches = await db.Branches.AsNoTracking()
            .Where(b => b.InstitutionId == institutionId)
            .ToDictionaryAsync(b => b.Id, ct);

        var clients = await db.Clients.AsNoTracking()
            .Where(c => c.InstitutionId == institutionId)
            .ToDictionaryAsync(c => c.Id, ct);

        var lines = loans.Select(l =>
        {
            clients.TryGetValue(l.ClientId, out var client);
            var branchId = l.BranchId ?? client?.BranchId;
            var branch = branchId.HasValue && branches.TryGetValue(branchId.Value, out var b) ? b : null;
            var groupId = l.GroupId ?? client?.GroupId;
            var loanAmountMinor = l.DisbursedPrincipalMinorUnits > 0
                ? l.DisbursedPrincipalMinorUnits
                : decimal.ToInt64(decimal.Round(l.LoanAmount * 100m, 0, MidpointRounding.AwayFromZero));

            return new LoanInsuranceLine(
                l.AccountNumber,
                l.AccountNumber,
                l.MemberName,
                branch?.Name ?? "",
                l.ProductName,
                loanAmountMinor,
                0, // insurance amount - not tracked separately
                l.Status,
                branchId?.ToString() ?? "",
                groupId?.ToString() ?? "",
                branch?.Region ?? "",
                l.LoanOfficerId != Guid.Empty ? l.LoanOfficerId.ToString() : "",
                l.ProductId != Guid.Empty ? l.ProductId.ToString() : ""
            );
        }).ToList();

        return new LoanInsuranceReportView(lines);
    }
}