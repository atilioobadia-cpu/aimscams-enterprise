using Aimscams.Enterprise.Api.Auditing;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class PenaltyPostingSettings
{
    public Guid InstitutionId { get; set; }
    public Guid? DebitLedgerId { get; set; }   // Penalty receivable (Asset)
    public Guid? CreditLedgerId { get; set; }  // Penalty income (Income)
    public Guid? SystemActorUserId { get; set; }
    public string Currency { get; set; } = "TZS";
    public bool Enabled { get; set; }
    public DateOnly? EffectiveFrom { get; set; }
    public Guid? UpdatedByUserId { get; set; }
    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed record PenaltyPostingSettingsView(
    bool Configured,
    Guid? DebitLedgerId,
    string? DebitLedgerCode,
    string? DebitLedgerName,
    Guid? CreditLedgerId,
    string? CreditLedgerCode,
    string? CreditLedgerName,
    Guid? SystemActorUserId,
    string Currency,
    bool Enabled,
    DateOnly? EffectiveFrom);

public sealed record PenaltyPostingSettingsInput(
    Guid? DebitLedgerId,
    Guid? CreditLedgerId,
    Guid? SystemActorUserId,
    string Currency,
    bool Enabled,
    DateOnly? EffectiveFrom);

public sealed class PenaltyPostingSettingsService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<PenaltyPostingSettingsView> GetAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var settings = await db.Set<PenaltyPostingSettings>().AsNoTracking()
            .SingleOrDefaultAsync(s => s.InstitutionId == institutionId, cancellationToken);
        if (settings is null) return new PenaltyPostingSettingsView(false, null, null, null, null, null, null, null, "TZS", false, null);

        var debit = settings.DebitLedgerId is { } d ? await db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(l => l.Id == d, cancellationToken) : null;
        var credit = settings.CreditLedgerId is { } c ? await db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(l => l.Id == c, cancellationToken) : null;
        return new PenaltyPostingSettingsView(
            true, settings.DebitLedgerId, debit?.Code, debit?.Name,
            settings.CreditLedgerId, credit?.Code, credit?.Name,
            settings.SystemActorUserId, settings.Currency, settings.Enabled, settings.EffectiveFrom);
    }

    public async Task<(PenaltyPostingSettingsView? View, string? Error)> SaveAsync(
        Guid institutionId, Guid userId, PenaltyPostingSettingsInput input, CancellationToken cancellationToken)
    {
        if (input.DebitLedgerId is null || input.CreditLedgerId is null)
            return (null, "Both debit and credit ledgers must be selected.");
        if (input.SystemActorUserId is null)
            return (null, "A system actor must be selected.");
        if (string.IsNullOrWhiteSpace(input.Currency))
            return (null, "Currency is required.");

        var assetGroupTypes = CoaGroupTypes.For(CoaAccountClass.Asset);
        var incomeGroupTypes = CoaGroupTypes.For(CoaAccountClass.Income);

        // Validate debit = active Asset ledger
        var debitValid = await (from l in db.CoaLedgers.AsNoTracking()
                                join g in db.CoaGroups.AsNoTracking() on l.GroupId equals g.Id
                                where l.Id == input.DebitLedgerId && l.InstitutionId == institutionId && l.IsActive
                                      && g.InstitutionId == institutionId && g.IsActive && assetGroupTypes.Contains(g.GroupType)
                                select l.Id).AnyAsync(cancellationToken);
        if (!debitValid) return (null, "The debit ledger must be an active Asset ledger.");

        // Validate credit = active Income ledger
        var creditValid = await (from l in db.CoaLedgers.AsNoTracking()
                                 join g in db.CoaGroups.AsNoTracking() on l.GroupId equals g.Id
                                 where l.Id == input.CreditLedgerId && l.InstitutionId == institutionId && l.IsActive
                                       && g.InstitutionId == institutionId && g.IsActive && incomeGroupTypes.Contains(g.GroupType)
                                 select l.Id).AnyAsync(cancellationToken);
        if (!creditValid) return (null, "The credit ledger must be an active Income ledger.");

        var actorExists = await db.Users.AnyAsync(u => u.Id == input.SystemActorUserId && u.InstitutionId == institutionId, cancellationToken);
        if (!actorExists) return (null, "The system actor does not exist in this institution.");

        var settings = await db.Set<PenaltyPostingSettings>().SingleOrDefaultAsync(s => s.InstitutionId == institutionId, cancellationToken);
        if (settings is null)
        {
            settings = new PenaltyPostingSettings { InstitutionId = institutionId };
            db.Set<PenaltyPostingSettings>().Add(settings);
        }
        settings.DebitLedgerId = input.DebitLedgerId;
        settings.CreditLedgerId = input.CreditLedgerId;
        settings.SystemActorUserId = input.SystemActorUserId;
        settings.Currency = input.Currency.Trim().ToUpperInvariant();
        settings.Enabled = input.Enabled;
        settings.EffectiveFrom = input.EffectiveFrom;
        settings.UpdatedByUserId = userId;
        settings.UpdatedAt = clock.GetUtcNow();

        await db.SaveChangesAsync(cancellationToken);

        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, userId, "penalty-posting-settings-updated", "success",
            "penalty-settings", clock.GetUtcNow(),
            "PenaltyPostingSettings", institutionId.ToString()));
        await db.SaveChangesAsync(cancellationToken);

        var view = await GetAsync(institutionId, cancellationToken);
        return (view, null);
    }
}
