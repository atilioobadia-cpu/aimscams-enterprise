using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record SavingsAccountListView(
    Guid Id,
    Guid InstitutionId,
    Guid? BranchId,
    Guid ClientId,
    Guid ProductId,
    string AccountNumber,
    string? AccountName,
    string Type,
    string Status,
    string DormancyStatus,
    DateOnly? LastActivityDate,
    DateOnly? DormantSince,
    long AccruedInterestMinorUnits,
    DateOnly? LastInterestAccrualDate,
    DateOnly? LastInterestPostedDate,
    long BalanceMinorUnits,
    long BlockedAmountMinorUnits,
    DateTimeOffset CreatedAt,
    string MemberNo,
    string MemberName,
    string ProductName);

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

    public async Task<IReadOnlyList<SavingsAccountListView>> ListViewsAsync(Guid institutionId, Guid? clientId, CancellationToken cancellationToken)
    {
        var query = db.SavingsAccounts
            .AsNoTracking()
            .Where(a => a.InstitutionId == institutionId);

        if (clientId is { } scopedClientId && scopedClientId != Guid.Empty)
            query = query.Where(a => a.ClientId == scopedClientId);

        return await (from a in query
                      join c in db.Clients.AsNoTracking().Where(x => x.InstitutionId == institutionId)
                          on a.ClientId equals c.Id into clientJoin
                      from c in clientJoin.DefaultIfEmpty()
                      join p in db.SavingsProducts.AsNoTracking().Where(x => x.InstitutionId == institutionId)
                          on a.ProductId equals p.Id into productJoin
                      from p in productJoin.DefaultIfEmpty()
                      orderby a.AccountNumber
                      select new SavingsAccountListView(
                          a.Id,
                          a.InstitutionId,
                          a.BranchId,
                          a.ClientId,
                          a.ProductId,
                          a.AccountNumber,
                          a.AccountName,
                          a.Type,
                          a.Status,
                          a.DormancyStatus,
                          a.LastActivityDate,
                          a.DormantSince,
                          a.AccruedInterestMinorUnits,
                          a.LastInterestAccrualDate,
                          a.LastInterestPostedDate,
                          a.BalanceMinorUnits,
                          a.BlockedAmountMinorUnits,
                          a.CreatedAt,
                          c != null ? (c.MemberNo ?? "") : "",
                          c != null ? c.FullName : "",
                          p != null ? p.Name : ""))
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
