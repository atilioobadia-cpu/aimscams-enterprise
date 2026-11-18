using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed record CashBankAccountInput(string? Name, string? Type, string? AccountCode);

public sealed class CashBankAccountService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<CashBankAccount>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.CashBankAccounts
            .AsNoTracking()
            .Where(a => a.InstitutionId == institutionId)
            .OrderBy(a => a.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<CashBankAccount?> UpdateAsync(Guid institutionId, Guid id, CashBankAccountInput input, CancellationToken cancellationToken)
    {
        var account = await db.CashBankAccounts
            .SingleOrDefaultAsync(a => a.InstitutionId == institutionId && a.Id == id, cancellationToken);
        if (account is null) return null;

        if (!string.IsNullOrWhiteSpace(input.Name)) account.Name = input.Name.Trim();
        if (!string.IsNullOrWhiteSpace(input.Type)) account.Type = input.Type.Trim();
        if (!string.IsNullOrWhiteSpace(input.AccountCode)) account.AccountCode = input.AccountCode.Trim();
        account.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(cancellationToken);
        return account;
    }
}