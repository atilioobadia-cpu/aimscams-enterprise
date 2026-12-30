using Aimscams.Enterprise.Api.Auditing;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record SharePurchaseRequest(long Units, long AmountMinorUnits);

public sealed class ShareAccountService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<ShareAccount> OpenAsync(Guid institutionId, Guid clientId, string accountNumber, Guid actorUserId, CancellationToken cancellationToken)
    {
        var account = new ShareAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            ClientId = clientId,
            AccountNumber = accountNumber,
            Units = 0,
            TotalPaidMinorUnits = 0,
            Status = "ACTIVE",
            CreatedAt = clock.GetUtcNow(),
            UpdatedAt = clock.GetUtcNow()
        };
        db.ShareAccounts.Add(account);
        await db.SaveChangesAsync(cancellationToken);
        return account;
    }

    public async Task<ShareTransaction> PurchaseAsync(Guid institutionId, Guid shareAccountId, long units, long amountMinorUnits, Guid actorUserId, CancellationToken cancellationToken)
    {
        var account = await db.ShareAccounts.FirstOrDefaultAsync(a => a.Id == shareAccountId && a.InstitutionId == institutionId, cancellationToken);
        if (account is null) throw new ArgumentException("Share account not found.");
        account.Units += units;
        account.TotalPaidMinorUnits += amountMinorUnits;
        account.UpdatedAt = clock.GetUtcNow();

        var txn = new ShareTransaction
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            ShareAccountId = shareAccountId,
            Type = "PURCHASE",
            Units = units,
            AmountMinorUnits = amountMinorUnits,
            CreatedAt = clock.GetUtcNow()
        };
        db.ShareTransactions.Add(txn);
        await db.SaveChangesAsync(cancellationToken);
        return txn;
    }

    public async Task<IReadOnlyList<ShareAccount>> ListAsync(Guid institutionId, CancellationToken cancellationToken) =>
        await db.ShareAccounts.AsNoTracking().Where(a => a.InstitutionId == institutionId).OrderBy(a => a.AccountNumber).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<ShareTransaction>> GetTransactionsAsync(Guid institutionId, Guid shareAccountId, CancellationToken cancellationToken) =>
        await db.ShareTransactions.AsNoTracking()
            .Where(t => t.InstitutionId == institutionId && t.ShareAccountId == shareAccountId)
            .OrderByDescending(t => t.CreatedAt)
            .ToListAsync(cancellationToken);
}