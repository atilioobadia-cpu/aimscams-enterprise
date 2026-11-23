using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class AccountingSettingsService(EnterpriseDbContext db)
{
    public async Task<AccountingSettings?> GetAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.AccountingSettings
            .AsNoTracking()
            .SingleOrDefaultAsync(s => s.InstitutionId == institutionId, cancellationToken);
    }

    public async Task<(AccountingSettings? Settings, string? Error)> SetInterBranchLedgerAsync(
        Guid institutionId,
        Guid? ledgerId,
        CancellationToken cancellationToken)
    {
        if (ledgerId is Guid selectedLedgerId && !await db.CoaLedgers.AnyAsync(
                ledger => ledger.Id == selectedLedgerId && ledger.InstitutionId == institutionId && ledger.IsActive,
                cancellationToken))
            return (null, "Select an active ledger that belongs to this institution.");

        var settings = await db.AccountingSettings
            .SingleOrDefaultAsync(s => s.InstitutionId == institutionId, cancellationToken);
        if (settings is null) return (null, "Accounting settings are not configured for this institution.");

        settings.InterBranchLedgerId = ledgerId;
        settings.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return (settings, null);
    }
}

public sealed record SetInterBranchLedgerRequest(Guid? LedgerId);
