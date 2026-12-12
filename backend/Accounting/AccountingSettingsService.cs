using Microsoft.EntityFrameworkCore;
using Aimscams.Enterprise.Api.Transactions;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class AccountingSettingsService(EnterpriseDbContext db)
{
    public async Task<AccountingSettings?> GetAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.AccountingSettings
            .AsNoTracking()
            .SingleOrDefaultAsync(s => s.InstitutionId == institutionId, cancellationToken);
    }

    public async Task<(AccountingSettings? Settings, string? Error)> UpdateGeneralSettingsAsync(
        Guid institutionId,
        UpdateAccountingSettingsRequest input,
        CancellationToken cancellationToken)
    {
        var settings = await db.AccountingSettings
            .SingleOrDefaultAsync(s => s.InstitutionId == institutionId, cancellationToken);
        if (settings is null)
        {
            settings = new AccountingSettings { InstitutionId = institutionId, CreatedAt = DateTimeOffset.UtcNow, UpdatedAt = DateTimeOffset.UtcNow };
            db.AccountingSettings.Add(settings);
        }

        if (input.Name is not null) settings.Name = input.Name;
        if (input.Address is not null) settings.Address = input.Address;
        if (input.Email is not null) settings.Email = input.Email;
        if (input.CurrencySymbol is not null) settings.CurrencySymbol = input.CurrencySymbol;
        if (input.CurrencyFormat is not null) settings.CurrencyFormat = input.CurrencyFormat;
        if (input.DecimalPlaces is not null) settings.DecimalPlaces = input.DecimalPlaces.Value;
        if (input.DateFormat is not null) settings.DateFormat = input.DateFormat;
        if (input.Timezone is not null) settings.Timezone = input.Timezone;
        if (input.TaxPercentage is not null) settings.TaxPercentage = input.TaxPercentage.Value;
        if (input.TaxAmount is not null) settings.TaxAmount = input.TaxAmount.Value;
        if (input.CountryId is not null) settings.CountryId = input.CountryId;
        settings.UpdatedAt = DateTimeOffset.UtcNow;
        await db.SaveChangesAsync(cancellationToken);
        return (settings, null);
    }

    public async Task<(AccountingSettings? Settings, string? Error)> SetInterBranchLedgerAsync(
        Guid institutionId,
        Guid? ledgerId,
        CancellationToken cancellationToken)
    {
        if (ledgerId is Guid selectedLedgerId && !await (
                from ledger in db.CoaLedgers.AsNoTracking()
                join coaGroup in db.CoaGroups.AsNoTracking() on ledger.GroupId equals coaGroup.Id
                where ledger.Id == selectedLedgerId &&
                    ledger.InstitutionId == institutionId && ledger.IsActive &&
                    coaGroup.InstitutionId == institutionId && coaGroup.IsActive
                select ledger.Id).AnyAsync(cancellationToken))
            return (null, "Select an active ledger in an active COA group that belongs to this institution.");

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

public sealed record CoaContractValidationRequest(string EventType, IReadOnlyList<PostingLineInput>? Lines);

public sealed record UpdateAccountingSettingsRequest(string? Name, string? Address, string? Email, string? CurrencySymbol, string? CurrencyFormat, int? DecimalPlaces, string? DateFormat, string? Timezone, int? TaxPercentage, long? TaxAmount, int? CountryId);
