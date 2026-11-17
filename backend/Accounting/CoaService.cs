using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class CoaService(EnterpriseDbContext db)
{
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
}