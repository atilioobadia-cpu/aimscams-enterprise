using Aimscams.Enterprise.Api.Auditing;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

/// <summary>
/// Institution-level configuration that authorizes automated interest accrual to
/// post to the general ledger. The values are supplied by Finance through the
/// settings API; nothing is seeded or defaulted here. Automated accrual fails
/// closed for an institution until every field is present and validated against
/// the active chart of accounts (OD-002, OD-003, OD-006, OD-007).
/// </summary>
public sealed class AccrualPostingSettings
{
    public Guid InstitutionId { get; set; }
    /// <summary>Debit ledger for accrued interest, normally the Interest Receivable asset.</summary>
    public Guid? DebitLedgerId { get; set; }
    /// <summary>Credit ledger for accrued interest, normally an interest income ledger.</summary>
    public Guid? CreditLedgerId { get; set; }
    /// <summary>Dedicated least-privilege staff identity recorded as the posting actor.</summary>
    public Guid? SystemActorUserId { get; set; }
    public string Currency { get; set; } = "";
    /// <summary>Automated posting is only attempted when this flag is explicitly enabled.</summary>
    public bool Enabled { get; set; }
    public DateOnly? EffectiveFrom { get; set; }
    public Guid? UpdatedByUserId { get; set; }
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed record AccrualPostingSettingsView(
    Guid InstitutionId,
    Guid? DebitLedgerId,
    string? DebitLedgerCode,
    string? DebitLedgerName,
    Guid? CreditLedgerId,
    string? CreditLedgerCode,
    string? CreditLedgerName,
    Guid? SystemActorUserId,
    string Currency,
    bool Enabled,
    DateOnly? EffectiveFrom,
    bool Configured,
    string? ConfigurationError,
    DateTimeOffset? UpdatedAt);

public sealed record AccrualPostingSettingsInput(
    Guid? DebitLedgerId,
    Guid? CreditLedgerId,
    Guid? SystemActorUserId,
    string? Currency,
    bool Enabled,
    DateOnly? EffectiveFrom);

/// <summary>
/// Validates and persists the automated accrual ledger selection. The service
/// never invents ledger identifiers or currency values; it only accepts values
/// that already exist in the institution's active chart of accounts and staff
/// register.
/// </summary>
public sealed class AccrualPostingSettingsService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<AccrualPostingSettingsView> GetAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var settings = await db.AccrualPostingSettings.AsNoTracking()
            .SingleOrDefaultAsync(item => item.InstitutionId == institutionId, cancellationToken);
        return await BuildViewAsync(institutionId, settings, cancellationToken);
    }

    public async Task<(AccrualPostingSettingsView? View, string? Error)> SaveAsync(
        Guid institutionId, Guid actorUserId, AccrualPostingSettingsInput input, CancellationToken cancellationToken)
    {
        var currency = input.Currency?.Trim().ToUpperInvariant() ?? "";
        if (currency.Length > 8) return (null, "The currency code is too long.");
        if (input.Enabled)
        {
            if (input.DebitLedgerId is null || input.CreditLedgerId is null)
                return (null, "Select both the accrual debit and credit ledgers before enabling automated posting.");
            if (input.SystemActorUserId is null)
                return (null, "Select a dedicated service identity before enabling automated posting.");
            if (string.IsNullOrWhiteSpace(currency))
                return (null, "A currency is required before enabling automated posting.");
            var ledgerError = await ValidateLedgerAsync(institutionId, input.DebitLedgerId.Value, CoaAccountClass.Asset,
                "accrual debit", cancellationToken);
            if (ledgerError is not null) return (null, ledgerError);
            ledgerError = await ValidateLedgerAsync(institutionId, input.CreditLedgerId.Value, CoaAccountClass.Income,
                "accrual credit", cancellationToken);
            if (ledgerError is not null) return (null, ledgerError);
            var actorExists = await db.Users.AnyAsync(
                user => user.Id == input.SystemActorUserId.Value && user.InstitutionId == institutionId,
                cancellationToken);
            if (!actorExists) return (null, "The selected service identity does not exist in this institution.");
        }

        var settings = await db.AccrualPostingSettings
            .SingleOrDefaultAsync(item => item.InstitutionId == institutionId, cancellationToken);
        if (settings is null)
        {
            settings = new AccrualPostingSettings { InstitutionId = institutionId };
            db.AccrualPostingSettings.Add(settings);
        }
        settings.DebitLedgerId = input.DebitLedgerId;
        settings.CreditLedgerId = input.CreditLedgerId;
        settings.SystemActorUserId = input.SystemActorUserId;
        settings.Currency = currency;
        settings.Enabled = input.Enabled;
        settings.EffectiveFrom = input.EffectiveFrom;
        settings.UpdatedByUserId = actorUserId;
        settings.UpdatedAt = clock.GetUtcNow();

        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId, "accrual-posting-settings-updated", "success",
            "accrual-settings-service", settings.UpdatedAt, "AccrualPostingSettings",
            institutionId.ToString(), null));
        await db.SaveChangesAsync(cancellationToken);
        return (await BuildViewAsync(institutionId, settings, cancellationToken), null);
    }

    private async Task<AccrualPostingSettingsView> BuildViewAsync(
        Guid institutionId, AccrualPostingSettings? settings, CancellationToken cancellationToken)
    {
        if (settings is null)
            return new AccrualPostingSettingsView(institutionId, null, null, null, null, null, null, null,
                "", false, null, false,
                "Automated accrual posting is not configured for this institution.", null);

        var ledgerIds = new[] { settings.DebitLedgerId, settings.CreditLedgerId }
            .Where(id => id is not null).Select(id => id!.Value).ToList();
        var ledgers = await db.CoaLedgers.AsNoTracking()
            .Where(ledger => ledger.InstitutionId == institutionId && ledgerIds.Contains(ledger.Id))
            .ToDictionaryAsync(ledger => ledger.Id, cancellationToken);
        CoaLedger? debit = null, credit = null;
        if (settings.DebitLedgerId is { } debitId) ledgers.TryGetValue(debitId, out debit);
        if (settings.CreditLedgerId is { } creditId) ledgers.TryGetValue(creditId, out credit);

        var error = await DescribeConfigurationErrorAsync(institutionId, settings, debit, credit, cancellationToken);
        return new AccrualPostingSettingsView(
            institutionId, settings.DebitLedgerId, debit?.Code, debit?.Name,
            settings.CreditLedgerId, credit?.Code, credit?.Name,
            settings.SystemActorUserId, settings.Currency, settings.Enabled, settings.EffectiveFrom,
            error is null, error, settings.UpdatedAt);
    }

    private async Task<string?> DescribeConfigurationErrorAsync(
        Guid institutionId, AccrualPostingSettings settings, CoaLedger? debit, CoaLedger? credit,
        CancellationToken cancellationToken)
    {
        if (!settings.Enabled) return "Automated accrual posting is disabled.";
        if (settings.DebitLedgerId is null || settings.CreditLedgerId is null)
            return "Both accrual ledgers must be selected.";
        if (settings.SystemActorUserId is null) return "A service identity must be selected.";
        if (string.IsNullOrWhiteSpace(settings.Currency)) return "A currency is required.";
        var debitError = debit is null
            ? "The accrual debit ledger is not in the chart of accounts."
            : await ValidateLedgerAsync(institutionId, debit.Id, CoaAccountClass.Asset, "accrual debit", cancellationToken);
        if (debitError is not null) return debitError;
        var creditError = credit is null
            ? "The accrual credit ledger is not in the chart of accounts."
            : await ValidateLedgerAsync(institutionId, credit.Id, CoaAccountClass.Income, "accrual credit", cancellationToken);
        if (creditError is not null) return creditError;
        var actorExists = await db.Users.AnyAsync(
            user => user.Id == settings.SystemActorUserId.Value && user.InstitutionId == institutionId,
            cancellationToken);
        return actorExists ? null : "The selected service identity does not exist in this institution.";
    }

    private async Task<string?> ValidateLedgerAsync(
        Guid institutionId, Guid ledgerId, CoaAccountClass expectedClass, string label, CancellationToken cancellationToken)
    {
        var acceptedGroupTypes = CoaGroupTypes.For(expectedClass);
        var match = await (from ledger in db.CoaLedgers.AsNoTracking()
                           join ledgerGroup in db.CoaGroups.AsNoTracking() on ledger.GroupId equals ledgerGroup.Id
                           where ledger.Id == ledgerId && ledger.InstitutionId == institutionId &&
                                 ledger.IsActive && ledgerGroup.InstitutionId == institutionId && ledgerGroup.IsActive &&
                                 acceptedGroupTypes.Contains(ledgerGroup.GroupType)
                           select ledger.Id).AnyAsync(cancellationToken);
        return match
            ? null
            : $"The {label} ledger must be an active {expectedClass.ToString().ToLowerInvariant()} ledger in the approved chart of accounts.";
    }
}
