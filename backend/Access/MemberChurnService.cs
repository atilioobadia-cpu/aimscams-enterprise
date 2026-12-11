using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record MemberChurnSummary(
    int TotalMembers,
    int ActiveMembers,
    int ExitedMembers,
    int NewMembersInPeriod,
    DateTimeOffset? PeriodFrom,
    DateTimeOffset? PeriodTo);

public sealed class MemberChurnService(EnterpriseDbContext db)
{
    public async Task<MemberChurnSummary> GetSummaryAsync(Guid institutionId, DateTimeOffset? from, DateTimeOffset? to, CancellationToken cancellationToken)
    {
        var clients = await db.Clients.AsNoTracking()
            .Where(c => c.InstitutionId == institutionId).ToListAsync(cancellationToken);
        var active = clients.Count(c => c.Status == "ACTIVE");
        var exited = clients.Count(c => c.Status == "EXITED" || c.ExitedAt.HasValue);
        var newInPeriod = (from.HasValue && to.HasValue)
            ? clients.Count(c => c.JoinedAt >= from.Value && c.JoinedAt <= to.Value)
            : clients.Count;
        return new MemberChurnSummary(clients.Count, active, exited, newInPeriod, from, to);
    }
}
