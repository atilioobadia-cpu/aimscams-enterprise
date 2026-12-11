using Microsoft.EntityFrameworkCore;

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

    public async Task<TaxRate> CreateAsync(Guid institutionId, TaxRateInput input, CancellationToken cancellationToken)
    {
        var taxRate = new TaxRate
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Name = input.Name?.Trim() ?? "",
            Code = input.Code?.Trim() ?? "",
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
        await db.SaveChangesAsync(cancellationToken);
        return taxRate;
    }
}