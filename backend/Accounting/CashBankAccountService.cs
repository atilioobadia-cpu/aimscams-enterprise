using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed record CashBankAccountInput(string? Name, string? Type, string? AccountCode, string? AccountNumber);

public sealed class CashBankAccountService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<CashBankAccount>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.CashBankAccounts
            .AsNoTracking()
            .Where(a => a.InstitutionId == institutionId)
            .OrderBy(a => a.AccountNumber)
            .ThenBy(a => a.Name)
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

        var accountNumber = input.AccountNumber?.Trim();
        if (!string.IsNullOrWhiteSpace(accountNumber))
        {
            if (accountNumber.Length > 32)
                throw new ArgumentException("Account number cannot exceed 32 characters.");
            if (!NumberSequenceService.IsDigitsOnly(accountNumber))
                throw new ArgumentException("Account number must contain numbers only (for example 9532010001).");
            if (await db.CashBankAccounts.AnyAsync(other =>
                    other.InstitutionId == institutionId &&
                    other.Id != id &&
                    other.AccountNumber == accountNumber,
                    cancellationToken))
                throw new InvalidOperationException("A cash/bank account with this account number already exists.");
            account.AccountNumber = accountNumber;
        }

        account.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(cancellationToken);
        return account;
    }
}