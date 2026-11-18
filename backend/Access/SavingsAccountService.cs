using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed class SavingsAccountService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<SavingsAccount>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.SavingsAccounts
            .AsNoTracking()
            .Where(a => a.InstitutionId == institutionId)
            .OrderBy(a => a.AccountNumber)
            .ToListAsync(cancellationToken);
    }

    public async Task<SavingsAccount?> GetByIdAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        return await db.SavingsAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == institutionId, cancellationToken);
    }

    public async Task<SavingsAccount> CreateAsync(Guid institutionId, SavingsAccount input, CancellationToken cancellationToken)
    {
        input.Id = Guid.NewGuid();
        input.InstitutionId = institutionId;
        input.CreatedAt = DateTimeOffset.UtcNow;
        if (string.IsNullOrWhiteSpace(input.AccountNumber))
        {
            input.AccountNumber = $"SAV-{Guid.NewGuid().ToString("N")[..8].ToUpper()}";
        }
        db.SavingsAccounts.Add(input);
        await db.SaveChangesAsync(cancellationToken);
        return input;
    }

    public async Task UpdateAsync(Guid institutionId, Guid id, SavingsAccount input, CancellationToken cancellationToken)
    {
        var existing = await db.SavingsAccounts.FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == institutionId, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Savings account not found.");

        existing.AccountName = input.AccountName;
        existing.Status = input.Status;
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        var existing = await db.SavingsAccounts.FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == institutionId, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Savings account not found.");
        db.SavingsAccounts.Remove(existing);
        await db.SaveChangesAsync(cancellationToken);
    }
}
