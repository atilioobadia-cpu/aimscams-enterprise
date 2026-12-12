using Microsoft.EntityFrameworkCore;
using Aimscams.Enterprise.Api.Auditing;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed record TaxComponentInput(string? Name, string? Code, decimal? Rate, string? LedgerCode);

public sealed record TaxRateInput(string? Name, string? Code, string? Description, bool? IsActive, IReadOnlyList<TaxComponentInput>? Components);

public sealed class TaxRateService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<TaxRate>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.TaxRates
            .AsNoTracking()
            .Include(t => t.Components)
            .Where(t => t.InstitutionId == institutionId)
            .OrderBy(t => t.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<(TaxRate? TaxRate, string? Error)> CreateAsync(
        Guid institutionId, Guid actorUserId, TaxRateInput input, CancellationToken cancellationToken)
    {
        var name = input.Name?.Trim() ?? "";
        var code = input.Code?.Trim() ?? "";
        if (string.IsNullOrWhiteSpace(name) || string.IsNullOrWhiteSpace(code))
            return (null, "Tax rate name and code are required.");
        if (input.Components is not { Count: > 0 })
            return (null, "Add at least one tax component with its approved rate and active COA ledger.");
        if (await db.TaxRates.AsNoTracking().AnyAsync(rate => rate.InstitutionId == institutionId &&
                rate.Code.ToLower() == code.ToLower(), cancellationToken))
            return (null, "A tax rate with this code already exists for the institution.");

        var componentCodes = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var component in input.Components)
        {
            var componentName = component.Name?.Trim() ?? "";
            var componentCode = component.Code?.Trim() ?? "";
            var ledgerCode = component.LedgerCode?.Trim() ?? "";
            if (string.IsNullOrWhiteSpace(componentName) || string.IsNullOrWhiteSpace(componentCode) ||
                string.IsNullOrWhiteSpace(ledgerCode))
                return (null, "Every tax component needs a name, code, rate, and COA ledger.");
            if (component.Rate is not { } rate || rate < 0m || rate > 100m)
                return (null, "Tax component rates must be between 0 and 100 percent.");
            if (!componentCodes.Add(componentCode))
                return (null, "Tax component codes must be unique within a tax rate.");

            var matchingLedgerCount = await (
                from ledger in db.CoaLedgers.AsNoTracking()
                join coaGroup in db.CoaGroups.AsNoTracking() on ledger.GroupId equals coaGroup.Id
                where ledger.InstitutionId == institutionId && ledger.IsActive && ledger.Code == ledgerCode &&
                    coaGroup.InstitutionId == institutionId && coaGroup.IsActive
                select ledger.Id).CountAsync(cancellationToken);
            if (matchingLedgerCount != 1)
                return (null, matchingLedgerCount == 0
                    ? $"COA ledger code {ledgerCode} is not active for this institution."
                    : $"COA ledger code {ledgerCode} is ambiguous; select a ledger with a unique code.");
        }

        var taxRate = new TaxRate
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Name = name,
            Code = code,
            Description = input.Description?.Trim(),
            IsActive = input.IsActive ?? true,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };

        if (input.Components is not null)
        {
            foreach (var comp in input.Components)
            {
                taxRate.Components.Add(new TaxComponent
                {
                    Id = Guid.NewGuid(),
                    TaxRateId = taxRate.Id,
                    Name = comp.Name?.Trim() ?? "",
                    Code = comp.Code?.Trim() ?? "",
                    Rate = comp.Rate ?? 0,
                    LedgerCode = comp.LedgerCode?.Trim() ?? "",
                });
            }
        }

        db.TaxRates.Add(taxRate);
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId, "tax-rate-created", "success", "accounting-settings",
            DateTimeOffset.UtcNow, "TaxRate", taxRate.Id.ToString(), taxRate.Code));
        await db.SaveChangesAsync(cancellationToken);
        return (taxRate, null);
    }
}
