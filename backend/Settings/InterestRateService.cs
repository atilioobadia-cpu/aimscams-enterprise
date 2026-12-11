using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Settings;

public sealed class InterestRateService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<InterestRate>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.InterestRates
            .AsNoTracking()
            .Where(r => r.InstitutionId == institutionId)
            .OrderBy(r => r.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<InterestRate?> GetByIdAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        return await db.InterestRates
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.Id == id && r.InstitutionId == institutionId, cancellationToken);
    }

    public async Task<InterestRate> CreateAsync(Guid institutionId, InterestRate input, CancellationToken cancellationToken)
    {
        input.Id = Guid.NewGuid();
        input.InstitutionId = institutionId;
        input.CreatedAt = DateTimeOffset.UtcNow;
        input.UpdatedAt = DateTimeOffset.UtcNow;
        db.InterestRates.Add(input);
        await db.SaveChangesAsync(cancellationToken);
        return input;
    }

    public async Task UpdateAsync(Guid institutionId, Guid id, InterestRate input, CancellationToken cancellationToken)
    {
        var existing = await db.InterestRates.FirstOrDefaultAsync(r => r.Id == id && r.InstitutionId == institutionId, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Interest rate not found.");

        existing.Name = input.Name;
        existing.Description = input.Description;
        existing.FrequencyType = input.FrequencyType;
        existing.Frequency = input.Frequency;
        existing.StartDate = input.StartDate;
        existing.EndDate = input.EndDate;
        existing.InterestRateType = input.InterestRateType;
        existing.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        var existing = await db.InterestRates.FirstOrDefaultAsync(r => r.Id == id && r.InstitutionId == institutionId, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Interest rate not found.");
        db.InterestRates.Remove(existing);
        await db.SaveChangesAsync(cancellationToken);
    }
}
