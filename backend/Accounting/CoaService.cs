using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class CoaService(EnterpriseDbContext db)
{
    private static readonly string[] GroupTypes = ["Asset", "Liability", "Equity", "Income", "Expense"];

    public async Task<IReadOnlyList<CoaGroup>> ListGroupsAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.CoaGroups
            .AsNoTracking()
            .Where(group => group.InstitutionId == institutionId && group.IsActive)
            .OrderBy(group => group.SortOrder)
            .ThenBy(group => group.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<CoaLedger>> ListLedgersAsync(Guid institutionId, string? search, CancellationToken cancellationToken)
    {
        var query = db.CoaLedgers
            .AsNoTracking()
            .Where(ledger => ledger.InstitutionId == institutionId && ledger.IsActive);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(ledger =>
                ledger.Name.Contains(term) || ledger.Code.Contains(term));
        }

        return await query
            .OrderBy(ledger => ledger.Code)
            .ThenBy(ledger => ledger.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<CoaGroup?> GetGroupAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        return await db.CoaGroups
            .AsNoTracking()
            .SingleOrDefaultAsync(group => group.InstitutionId == institutionId && group.Id == id, cancellationToken);
    }

    public async Task<CoaLedger?> GetLedgerAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        return await db.CoaLedgers
            .AsNoTracking()
            .SingleOrDefaultAsync(ledger => ledger.InstitutionId == institutionId && ledger.Id == id, cancellationToken);
    }

    public async Task<(CoaGroup? Group, string? Error)> CreateGroupAsync(Guid institutionId, CreateCoaGroupRequest input, CancellationToken cancellationToken)
    {
        var name = input.Name?.Trim() ?? "";
        var code = input.Code?.Trim() ?? "";
        var groupType = input.GroupType?.Trim() ?? "";
        if (name.Length is 0 or > 128 || code.Length > 32 || !GroupTypes.Contains(groupType, StringComparer.Ordinal))
            return (null, "Enter a group name, valid group type, and a code no longer than 32 characters.");

        if (input.ParentGroupId is Guid parentId && !await db.CoaGroups.AnyAsync(
                group => group.Id == parentId && group.InstitutionId == institutionId && group.IsActive,
                cancellationToken))
            return (null, "The selected parent group is unavailable.");

        var group = new CoaGroup
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            ParentGroupId = input.ParentGroupId,
            Name = name,
            Code = code,
            GroupType = groupType,
            SortOrder = Math.Clamp(input.SortOrder, 0, 100000),
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };
        db.CoaGroups.Add(group);
        await db.SaveChangesAsync(cancellationToken);
        return (group, null);
    }

    public async Task<(CoaLedger? Ledger, string? Error)> CreateLedgerAsync(Guid institutionId, CreateCoaLedgerRequest input, CancellationToken cancellationToken)
    {
        var name = input.Name?.Trim() ?? "";
        var code = input.Code?.Trim() ?? "";
        var description = input.Description?.Trim();
        if (name.Length is 0 or > 128 || code.Length is 0 or > 32 || description?.Length > 512)
            return (null, "Enter a ledger name, a code up to 32 characters, and a description up to 512 characters.");

        if (!await db.CoaGroups.AnyAsync(
                group => group.Id == input.GroupId && group.InstitutionId == institutionId && group.IsActive,
                cancellationToken))
            return (null, "The selected group is unavailable.");

        var ledger = new CoaLedger
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            GroupId = input.GroupId,
            Name = name,
            Code = code,
            Description = string.IsNullOrEmpty(description) ? null : description,
            IsActive = true,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };
        db.CoaLedgers.Add(ledger);
        await db.SaveChangesAsync(cancellationToken);
        return (ledger, null);
    }
}

public sealed record CreateCoaGroupRequest(string Name, string? Code, string GroupType, Guid? ParentGroupId, int SortOrder);
public sealed record CreateCoaLedgerRequest(string Name, string Code, Guid GroupId, string? Description);
