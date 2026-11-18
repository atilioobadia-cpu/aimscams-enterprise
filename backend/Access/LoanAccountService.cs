using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed class LoanAccountService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<LoanAccount>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.LoanAccounts
            .AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .OrderBy(l => l.AccountNumber)
            .ToListAsync(cancellationToken);
    }

    public async Task<LoanAccount?> GetByIdAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        return await db.LoanAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.Id == id && l.InstitutionId == institutionId, cancellationToken);
    }

    public async Task<LoanAccount> CreateAsync(Guid institutionId, LoanAccount input, CancellationToken cancellationToken)
    {
        input.Id = Guid.NewGuid();
        input.InstitutionId = institutionId;
        input.CreatedAt = DateTimeOffset.UtcNow;
        if (string.IsNullOrWhiteSpace(input.AccountNumber))
        {
            input.AccountNumber = $"LN-{Guid.NewGuid().ToString("N")[..8].ToUpper()}";
        }
        db.LoanAccounts.Add(input);
        await db.SaveChangesAsync(cancellationToken);
        return input;
    }

    public async Task UpdateAsync(Guid institutionId, Guid id, LoanAccount input, CancellationToken cancellationToken)
    {
        var existing = await db.LoanAccounts.FirstOrDefaultAsync(l => l.Id == id && l.InstitutionId == institutionId, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Loan account not found.");

        existing.Status = input.Status;
        existing.Balance = input.Balance;
        existing.OverdueDays = input.OverdueDays;
        existing.ProvisioningStatus = input.ProvisioningStatus;
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        var existing = await db.LoanAccounts.FirstOrDefaultAsync(l => l.Id == id && l.InstitutionId == institutionId, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Loan account not found.");
        db.LoanAccounts.Remove(existing);
        await db.SaveChangesAsync(cancellationToken);
    }
}
