using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record GuarantorExposureItem(
    Guid GuarantorClientId,
    string GuarantorName,
    int LoanCount,
    long TotalGuaranteedMinorUnits,
    long TotalOutstandingPrincipalMinorUnits);

public sealed class GuarantorExposureService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<LoanGuarantor>> ListForLoanAsync(Guid institutionId, Guid loanAccountId, CancellationToken cancellationToken)
        => await db.LoanGuarantors.AsNoTracking()
            .Where(g => g.InstitutionId == institutionId && g.LoanAccountId == loanAccountId)
            .ToListAsync(cancellationToken);

    public async Task<LoanGuarantor> AddAsync(Guid institutionId, Guid loanAccountId, Guid guarantorClientId, long amountMinorUnits, CancellationToken cancellationToken)
    {
        if (amountMinorUnits <= 0) throw new InvalidOperationException("Guaranteed amount must be positive.");

        // Eligibility: if a guarantor savings account exists, block funds.
        var savingsAccount = await db.SavingsAccounts
            .FirstOrDefaultAsync(a => a.InstitutionId == institutionId && a.ClientId == guarantorClientId && a.Status == "Active", cancellationToken);
        if (savingsAccount is not null)
        {
            var available = savingsAccount.BalanceMinorUnits - savingsAccount.BlockedAmountMinorUnits;
            if (available < amountMinorUnits) throw new InvalidOperationException("Insufficient available balance to block for guarantee.");
            savingsAccount.BlockedAmountMinorUnits += amountMinorUnits;
        }

        var g = new LoanGuarantor
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            LoanAccountId = loanAccountId,
            GuarantorClientId = guarantorClientId,
            GuaranteedAmountMinorUnits = amountMinorUnits,
            CreatedAt = DateTimeOffset.UtcNow
        };
        db.LoanGuarantors.Add(g);

        // Block funds in the guarantor's savings account.

        await db.SaveChangesAsync(cancellationToken);
        return g;
    }

    public async Task<LoanGuarantor> AmendAsync(Guid institutionId, Guid loanAccountId, Guid guarantorId, long newAmountMinorUnits, CancellationToken cancellationToken)
    {
        if (newAmountMinorUnits <= 0) throw new InvalidOperationException("Guaranteed amount must be positive.");
        var g = await db.LoanGuarantors.FirstOrDefaultAsync(x => x.Id == guarantorId && x.InstitutionId == institutionId && x.LoanAccountId == loanAccountId, cancellationToken);
        if (g is null) throw new InvalidOperationException("Guarantor not found.");

        var oldAmount = g.GuaranteedAmountMinorUnits;
        var delta = newAmountMinorUnits - oldAmount;

        if (delta > 0)
        {
            var savingsAccount = await db.SavingsAccounts
                .FirstOrDefaultAsync(a => a.InstitutionId == institutionId && a.ClientId == g.GuarantorClientId && a.Status == "Active", cancellationToken);
            if (savingsAccount is not null)
            {
                var available = savingsAccount.BalanceMinorUnits - savingsAccount.BlockedAmountMinorUnits;
                if (available < delta) throw new InvalidOperationException("Insufficient available balance to increase guarantee.");
                savingsAccount.BlockedAmountMinorUnits += delta;
            }
        }
        else if (delta < 0)
        {
            var savingsAccount = await db.SavingsAccounts
                .FirstOrDefaultAsync(a => a.InstitutionId == institutionId && a.ClientId == g.GuarantorClientId && a.Status == "Active", cancellationToken);
            if (savingsAccount is not null)
                savingsAccount.BlockedAmountMinorUnits = Math.Max(0, savingsAccount.BlockedAmountMinorUnits + delta);
        }

        g.GuaranteedAmountMinorUnits = newAmountMinorUnits;
        await db.SaveChangesAsync(cancellationToken);
        return g;
    }

    public async Task ReleaseAsync(Guid institutionId, Guid loanAccountId, Guid guarantorId, CancellationToken cancellationToken)
    {
        var g = await db.LoanGuarantors.FirstOrDefaultAsync(x => x.Id == guarantorId && x.InstitutionId == institutionId && x.LoanAccountId == loanAccountId, cancellationToken);
        if (g is null) throw new InvalidOperationException("Guarantor not found.");

        var savingsAccount = await db.SavingsAccounts
            .FirstOrDefaultAsync(a => a.InstitutionId == institutionId && a.ClientId == g.GuarantorClientId && a.Status == "Active", cancellationToken);
        if (savingsAccount is not null)
            savingsAccount.BlockedAmountMinorUnits = Math.Max(0, savingsAccount.BlockedAmountMinorUnits - g.GuaranteedAmountMinorUnits);

        db.LoanGuarantors.Remove(g);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<GuarantorExposureItem>> AggregateAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var guarantors = await db.LoanGuarantors.AsNoTracking()
            .Where(g => g.InstitutionId == institutionId).ToListAsync(cancellationToken);
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId)
            .ToDictionaryAsync(l => l.Id, cancellationToken);
        var clients = await db.Clients.AsNoTracking()
            .Where(c => c.InstitutionId == institutionId)
            .ToDictionaryAsync(c => c.Id, cancellationToken);

        return guarantors
            .GroupBy(g => g.GuarantorClientId)
            .Select(group =>
            {
                var clientName = clients.TryGetValue(group.Key, out var c) ? c.FullName : group.Key.ToString();
                var loanCount = group.Select(g => g.LoanAccountId).Distinct().Count();
                var totalGuaranteed = group.Sum(g => g.GuaranteedAmountMinorUnits);
                var totalOutstanding = group.Sum(g =>
                {
                    if (loans.TryGetValue(g.LoanAccountId, out var l))
                        return l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits;
                    return 0;
                });
                return new GuarantorExposureItem(group.Key, clientName, loanCount, totalGuaranteed, totalOutstanding);
            })
            .OrderByDescending(x => x.TotalGuaranteedMinorUnits)
            .ToList();
    }
}
