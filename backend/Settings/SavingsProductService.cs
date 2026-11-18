using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Settings;

public sealed class SavingsProductService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<SavingsProduct>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.SavingsProducts
            .AsNoTracking()
            .Where(p => p.InstitutionId == institutionId)
            .OrderBy(p => p.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<SavingsProduct?> GetByIdAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        return await db.SavingsProducts
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == id && p.InstitutionId == institutionId, cancellationToken);
    }

    public async Task<SavingsProduct> CreateAsync(Guid institutionId, SavingsProduct input, CancellationToken cancellationToken)
    {
        input.Id = Guid.NewGuid();
        input.InstitutionId = institutionId;
        input.CreatedAt = DateTimeOffset.UtcNow;
        input.UpdatedAt = DateTimeOffset.UtcNow;
        db.SavingsProducts.Add(input);
        await db.SaveChangesAsync(cancellationToken);
        return input;
    }

    public async Task UpdateAsync(Guid institutionId, Guid id, SavingsProduct input, CancellationToken cancellationToken)
    {
        var existing = await db.SavingsProducts.FirstOrDefaultAsync(p => p.Id == id && p.InstitutionId == institutionId, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Savings product not found.");

        existing.Name = input.Name;
        existing.Type = input.Type;
        existing.Description = input.Description;
        existing.MinimumBalance = input.MinimumBalance;
        existing.MinimumTransactionAmount = input.MinimumTransactionAmount;
        existing.MaximumTransactionAmount = input.MaximumTransactionAmount;
        existing.Permission = input.Permission;
        existing.AllowedAsGuarantor = input.AllowedAsGuarantor;
        existing.AllowedAsCollateral = input.AllowedAsCollateral;
        existing.PrimaryAccount = input.PrimaryAccount;
        existing.AllowedMultipleAccounts = input.AllowedMultipleAccounts;
        existing.AllowInterestPayout = input.AllowInterestPayout;
        existing.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        var existing = await db.SavingsProducts.FirstOrDefaultAsync(p => p.Id == id && p.InstitutionId == institutionId, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Savings product not found.");
        db.SavingsProducts.Remove(existing);
        await db.SaveChangesAsync(cancellationToken);
    }
}
