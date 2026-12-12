using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record MemberTotals(long TotalMembers, long ActiveMembers, long NewMembersThisMonth);

public sealed class DashboardMembers(EnterpriseDbContext db, RoleGrantReader grants)
{
    public async Task<MemberTotals?> ReadAsync(Guid userId, CancellationToken cancellationToken)
    {
        var access = await grants.GetGrantsAsync(userId, "dashboard.members.view", cancellationToken);
        if (access.Count == 0)
        {
            return null;
        }

        var institution = access[0].InstitutionId;
        var allBranches = access.Any(grant => grant.InstitutionWide);
        var branches = access.Where(grant => grant.BranchId.HasValue)
            .Select(grant => grant.BranchId!.Value).ToArray();
        var now = DateTimeOffset.UtcNow;
        var monthStart = new DateTimeOffset(now.Year, now.Month, 1, 0, 0, 0, TimeSpan.Zero);
        var totals = await db.Clients.AsNoTracking()
            .Where(client => client.InstitutionId == institution &&
                (allBranches || (client.BranchId.HasValue && branches.Contains(client.BranchId.Value))))
            .GroupBy(_ => 1)
            .Select(group => new MemberTotals(
                group.LongCount(),
                group.LongCount(client => client.Status == "ACTIVE"),
                group.LongCount(client => client.JoinedAt >= monthStart)))
            .SingleOrDefaultAsync(cancellationToken);

        return totals ?? new MemberTotals(0, 0, 0);
    }
}
