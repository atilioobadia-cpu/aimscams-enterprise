using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed class MemberGroup
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid? BranchId { get; set; }
    public string Name { get; set; } = "";
    public string? Description { get; set; }
    public string Status { get; set; } = "ACTIVE";
    public Guid? CreatedByUserId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class GroupMember
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid GroupId { get; set; }
    public Guid ClientId { get; set; }
    public DateTimeOffset JoinedAt { get; set; } = DateTimeOffset.UtcNow;
    public Guid? AddedByUserId { get; set; }
    public string Status { get; set; } = "ACTIVE";
}

public sealed class MemberGroupService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<MemberGroup> CreateAsync(Guid institutionId, string name, string? description, Guid? branchId, Guid userId, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(name)) throw new ArgumentException("Group name is required.");
        var group = new MemberGroup
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            BranchId = branchId,
            Name = name.Trim(),
            Description = description,
            CreatedByUserId = userId,
            CreatedAt = clock.GetUtcNow(),
            UpdatedAt = clock.GetUtcNow()
        };
        db.Set<MemberGroup>().Add(group);
        await db.SaveChangesAsync(cancellationToken);
        return group;
    }

    public async Task<IReadOnlyList<MemberGroup>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.Set<MemberGroup>().AsNoTracking()
            .Where(g => g.InstitutionId == institutionId)
            .OrderBy(g => g.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<MemberGroup?> GetByIdAsync(Guid institutionId, Guid groupId, CancellationToken cancellationToken)
    {
        return await db.Set<MemberGroup>().AsNoTracking()
            .SingleOrDefaultAsync(g => g.Id == groupId && g.InstitutionId == institutionId, cancellationToken);
    }

    public async Task<IReadOnlyList<Client>> GetMembersAsync(Guid institutionId, Guid groupId, CancellationToken cancellationToken)
    {
        var memberIds = await db.Set<GroupMember>().AsNoTracking()
            .Where(gm => gm.InstitutionId == institutionId && gm.GroupId == groupId && gm.Status == "ACTIVE")
            .Select(gm => gm.ClientId)
            .ToListAsync(cancellationToken);
        return await db.Clients.AsNoTracking()
            .Where(c => c.InstitutionId == institutionId && memberIds.Contains(c.Id))
            .ToListAsync(cancellationToken);
    }

    public async Task<(bool Success, string? Error)> AddMemberAsync(Guid institutionId, Guid groupId, Guid clientId, Guid userId, CancellationToken cancellationToken)
    {
        var group = await db.Set<MemberGroup>().FindAsync(new object[] { groupId }, cancellationToken);
        if (group is null || group.InstitutionId != institutionId) return (false, "Group not found.");
        var client = await db.Clients.FindAsync(new object[] { clientId }, cancellationToken);
        if (client is null || client.InstitutionId != institutionId) return (false, "Member not found.");

        var existing = await db.Set<GroupMember>().AnyAsync(
            gm => gm.InstitutionId == institutionId && gm.GroupId == groupId && gm.ClientId == clientId && gm.Status == "ACTIVE",
            cancellationToken);
        if (existing) return (false, "Member already in group.");

        db.Set<GroupMember>().Add(new GroupMember
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            GroupId = groupId,
            ClientId = clientId,
            AddedByUserId = userId,
            JoinedAt = clock.GetUtcNow()
        });

        // Update client's GroupId
        client.GroupId = groupId;
        client.UpdatedAt = clock.GetUtcNow();

        await db.SaveChangesAsync(cancellationToken);
        return (true, null);
    }

    public async Task<(bool Success, string? Error)> RemoveMemberAsync(Guid institutionId, Guid groupId, Guid clientId, Guid userId, CancellationToken cancellationToken)
    {
        var gm = await db.Set<GroupMember>()
            .FirstOrDefaultAsync(g => g.InstitutionId == institutionId && g.GroupId == groupId && g.ClientId == clientId && g.Status == "ACTIVE", cancellationToken);
        if (gm is null) return (false, "Membership not found.");

        gm.Status = "REMOVED";
        var client = await db.Clients.FindAsync(new object[] { clientId }, cancellationToken);
        if (client is not null && client.GroupId == groupId) client.GroupId = null;

        await db.SaveChangesAsync(cancellationToken);
        return (true, null);
    }

    public async Task<(bool Success, string? Error)> UpdateAsync(Guid institutionId, Guid groupId, string name, string? description, Guid userId, CancellationToken cancellationToken)
    {
        var group = await db.Set<MemberGroup>().FindAsync(new object[] { groupId }, cancellationToken);
        if (group is null || group.InstitutionId != institutionId) return (false, "Group not found.");
        if (string.IsNullOrWhiteSpace(name)) return (false, "Name is required.");
        group.Name = name.Trim();
        group.Description = description;
        group.UpdatedAt = clock.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
        return (true, null);
    }
}