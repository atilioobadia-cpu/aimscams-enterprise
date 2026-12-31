using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record GuarantorLine(
    string LoanNumber,
    string AccountNumber,
    string ClientName,
    string GuarantorName,
    string GuarantorPhone,
    string GuarantorNationalId,
    string Relationship,
    string Status);

public sealed record GuarantorsReportView(IReadOnlyList<GuarantorLine> Lines);

public sealed class GuarantorsReportService(EnterpriseDbContext db)
{
    public async Task<GuarantorsReportView> GetAsync(Guid institutionId, CancellationToken ct)
    {
        var guarantors = await db.LoanGuarantors.AsNoTracking()
            .Where(g => g.InstitutionId == institutionId)
            .ToListAsync(ct);

        var loanIds = guarantors.Select(g => g.LoanAccountId).Distinct().ToList();
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => loanIds.Contains(l.Id))
            .ToDictionaryAsync(l => l.Id, ct);

        var clientIds = guarantors.Select(g => g.GuarantorClientId).Distinct().ToList();
        var clients = await db.Clients.AsNoTracking()
            .Where(c => clientIds.Contains(c.Id))
            .ToDictionaryAsync(c => c.Id, ct);

        var lines = guarantors.Select(g =>
        {
            loans.TryGetValue(g.LoanAccountId, out var loan);
            clients.TryGetValue(g.GuarantorClientId, out var guarantorClient);
            return new GuarantorLine(
                loan?.AccountNumber ?? "",
                loan?.AccountNumber ?? "",
                loan?.MemberName ?? "",
                guarantorClient?.FullName ?? "",
                guarantorClient?.Phone ?? "",
                guarantorClient?.NationalId ?? "",
                "Member guarantor",
                loan?.Status ?? guarantorClient?.Status ?? "Active"
            );
        }).ToList();

        return new GuarantorsReportView(lines);
    }
}