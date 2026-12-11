using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed class SavingsAccountService(EnterpriseDbContext db, NumberSequenceService sequences)
{
    private const int SequenceAttempts = 5;

    public async Task<IReadOnlyList<SavingsAccount>> ListAsync(Guid institutionId, Guid? clientId, CancellationToken cancellationToken)
    {
        var query = db.SavingsAccounts
            .AsNoTracking()
            .Where(a => a.InstitutionId == institutionId);

        if (clientId is { } scopedClientId && scopedClientId != Guid.Empty)
            query = query.Where(a => a.ClientId == scopedClientId);

        return await query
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
        string? excludedNumber = null;
        for (var attempt = 0; attempt < SequenceAttempts; attempt++)
        {
            var created = new SavingsAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                AccountNumber = await sequences.NextSavingsAccountNumberAsync(institutionId, excludedNumber, cancellationToken),
                AccountName = input.AccountName,
                ClientId = input.ClientId,
                ProductId = input.ProductId,
                Type = input.Type,
                Status = input.Status,
                CreatedAt = DateTimeOffset.UtcNow
            };
            db.SavingsAccounts.Add(created);
            try
            {
                await db.SaveChangesAsync(cancellationToken);
                return created;
            }
            catch (DbUpdateException)
            {
                if (!await sequences.SavingsAccountNumberExistsAsync(institutionId, created.AccountNumber, cancellationToken))
                    throw;
                excludedNumber = created.AccountNumber;
                db.Entry(created).State = EntityState.Detached;
            }
        }

        throw new InvalidOperationException("Could not allocate a unique savings account number.");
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
