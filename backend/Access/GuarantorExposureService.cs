using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record GuarantorExposureItem(
    Guid GuarantorClientId,
    string GuarantorName,
    int LoanCount,
    long TotalGuaranteedMinorUnits,
    long TotalOutstandingPrincipalMinorUnits);

public sealed record GuarantorEnforcementRequest(long AmountMinorUnits, string Reason);

public sealed class GuarantorExposureService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<LoanGuarantor>> ListForLoanAsync(Guid institutionId, Guid loanAccountId, CancellationToken cancellationToken)
        => await db.LoanGuarantors.AsNoTracking()
            .Where(g => g.InstitutionId == institutionId && g.LoanAccountId == loanAccountId)
            .ToListAsync(cancellationToken);

    public async Task<LoanGuarantor> AddAsync(Guid institutionId, Guid loanAccountId, Guid guarantorClientId, long amountMinorUnits, CancellationToken cancellationToken)
    {
        if (amountMinorUnits <= 0) throw new InvalidOperationException("Guaranteed amount must be positive.");

        // Eligibility: if a guarantor savings account exists, verify product allows guaranteeing and block funds.
        var savingsAccount = await db.SavingsAccounts
            .FirstOrDefaultAsync(a => a.InstitutionId == institutionId && a.ClientId == guarantorClientId && a.Status == "Active", cancellationToken);
        if (savingsAccount is not null)
        {
            var product = await db.SavingsProducts.AsNoTracking()
                .FirstOrDefaultAsync(p => p.Id == savingsAccount.ProductId && p.InstitutionId == institutionId, cancellationToken);
            if (product is not null && !product.AllowedAsGuarantor)
                throw new InvalidOperationException($"Savings product '{product.Name}' is not eligible to guarantee loans.");
            var available = savingsAccount.BalanceMinorUnits - savingsAccount.BlockedAmountMinorUnits;
            if (available < amountMinorUnits) throw new InvalidOperationException("Insufficient available balance to block for guarantee.");
            savingsAccount.BlockedAmountMinorUnits += amountMinorUnits;
        }

        var now = DateTimeOffset.UtcNow;
        var g = new LoanGuarantor
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            LoanAccountId = loanAccountId,
            GuarantorClientId = guarantorClientId,
            SavingsAccountId = savingsAccount?.Id,
            GuaranteedAmountMinorUnits = amountMinorUnits,
            EnforcedAmountMinorUnits = 0,
            Status = "ACTIVE",
            ConsentStatus = "CONFIRMED",
            ConsentAt = now,
            CreatedAt = now
        };
        db.LoanGuarantors.Add(g);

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
            var savingsAccount = await FindLinkedSavingsAsync(institutionId, g, cancellationToken);
            if (savingsAccount is not null)
            {
                var available = savingsAccount.BalanceMinorUnits - savingsAccount.BlockedAmountMinorUnits;
                if (available < delta) throw new InvalidOperationException("Insufficient available balance to increase guarantee.");
                savingsAccount.BlockedAmountMinorUnits += delta;
            }
        }
        else if (delta < 0)
        {
            var savingsAccount = await FindLinkedSavingsAsync(institutionId, g, cancellationToken);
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

        var savingsAccount = await FindLinkedSavingsAsync(institutionId, g, cancellationToken);
        if (savingsAccount is not null && g.Status == "ACTIVE")
        {
            var remaining = Math.Max(0, g.GuaranteedAmountMinorUnits - g.EnforcedAmountMinorUnits);
            savingsAccount.BlockedAmountMinorUnits = Math.Max(0, savingsAccount.BlockedAmountMinorUnits - remaining);
        }

        db.LoanGuarantors.Remove(g);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task<int> ReleaseAllForLoanAsync(
        Guid institutionId, Guid loanAccountId, Guid actorUserId, string reason, CancellationToken cancellationToken)
    {
        var released = await ReleaseActiveGuarantorsInternalAsync(
            db, institutionId, loanAccountId, actorUserId, reason, DateTimeOffset.UtcNow, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);
        return released;
    }

    internal static async Task<int> ReleaseActiveGuarantorsInternalAsync(
        EnterpriseDbContext db,
        Guid institutionId,
        Guid loanAccountId,
        Guid actorUserId,
        string reason,
        DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        var activeGuarantors = await db.LoanGuarantors
            .Where(g => g.InstitutionId == institutionId && g.LoanAccountId == loanAccountId && g.Status == "ACTIVE")
            .ToListAsync(cancellationToken);
        if (activeGuarantors.Count == 0) return 0;

        foreach (var g in activeGuarantors)
        {
            var savings = g.SavingsAccountId is { } savingsId
                ? await db.SavingsAccounts.FirstOrDefaultAsync(a => a.Id == savingsId && a.InstitutionId == institutionId, cancellationToken)
                : await db.SavingsAccounts.FirstOrDefaultAsync(a => a.InstitutionId == institutionId && a.ClientId == g.GuarantorClientId && a.Status == "Active", cancellationToken);
            if (savings is not null)
            {
                var remaining = Math.Max(0, g.GuaranteedAmountMinorUnits - g.EnforcedAmountMinorUnits);
                savings.BlockedAmountMinorUnits = Math.Max(0, savings.BlockedAmountMinorUnits - remaining);
            }
            g.Status = "RELEASED";
            g.ReleasedAt = now;
            db.AuditEvents.Add(AuditEvent.Record(
                institutionId, actorUserId, "guarantor-released", "success", "guarantor-service", now,
                "LoanGuarantor", g.Id.ToString(), reason));
        }

        return activeGuarantors.Count;
    }

    public async Task<(bool Success, string? Error, int StatusCode, Guid? TransactionId)> RequestEnforcementSweepAsync(
        BranchScope scope,
        Guid loanAccountId,
        Guid guarantorId,
        long amountMinorUnits,
        string reason,
        TransactionPostingService transactions,
        TimeProvider clock,
        CancellationToken cancellationToken)
    {
        if (amountMinorUnits <= 0)
            return (false, "Enforcement sweep amount must be positive.", 400, null);
        if (string.IsNullOrWhiteSpace(reason))
            return (false, "Provide a reason for enforcing the guarantor hold.", 400, null);

        var loan = await db.LoanAccounts.AsNoTracking().SingleOrDefaultAsync(
            l => l.Id == loanAccountId && l.InstitutionId == scope.InstitutionId, cancellationToken);
        if (loan is null)
            return (false, "Loan account not found.", 404, null);
        if (loan.BranchId is not { } branchId || !scope.Allows(branchId))
            return (false, "Loan account is outside your granted branch scope.", 403, null);
        if (loan.Status is not ("ACTIVE" or "DELINQUENT" or "WRITTEN_OFF"))
            return (false, "Guarantor enforcement is only allowed for active, delinquent, or written-off loans.", 409, null);

        var guarantor = await db.LoanGuarantors.AsNoTracking().SingleOrDefaultAsync(
            g => g.Id == guarantorId && g.InstitutionId == scope.InstitutionId && g.LoanAccountId == loanAccountId, cancellationToken);
        if (guarantor is null || guarantor.Status != "ACTIVE")
            return (false, "Active guarantor record not found.", 404, null);

        var remainingGuarantee = guarantor.GuaranteedAmountMinorUnits - guarantor.EnforcedAmountMinorUnits;
        if (amountMinorUnits > remainingGuarantee)
            return (false, $"Amount exceeds the remaining guaranteed hold of {remainingGuarantee} minor units.", 409, null);

        var savings = await FindLinkedSavingsAsync(scope.InstitutionId, guarantor, cancellationToken);
        if (savings is null)
            return (false, "No active guarantor savings account is linked to enforce.", 409, null);
        if (savings.BalanceMinorUnits < amountMinorUnits)
            return (false, "Guarantor savings balance is insufficient for the enforcement sweep.", 409, null);

        var product = await db.SavingsProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == savings.ProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
        if (product is null || string.IsNullOrWhiteSpace(product.GeneralLedgerCode))
            return (false, "Guarantor savings product is missing an active control ledger code.", 409, null);

        var savingsLedger = await db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(
            l => l.InstitutionId == scope.InstitutionId && l.Code == product.GeneralLedgerCode && l.IsActive, cancellationToken);
        if (savingsLedger is null)
            return (false, "Guarantor savings control ledger is missing or inactive.", 409, null);

        Accounting.CoaLedger? loanPrincipalLedger = null;
        foreach (var code in new[] { "1201", "1101", "1200" })
        {
            loanPrincipalLedger = await db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(
                l => l.InstitutionId == scope.InstitutionId && l.Code == code && l.IsActive, cancellationToken);
            if (loanPrincipalLedger is not null) break;
        }
        if (loanPrincipalLedger is null)
            return (false, "Loan principal receivable ledger is not configured in the chart of accounts.", 409, null);

        var now = clock.GetUtcNow();
        var tag = Guid.NewGuid().ToString("N")[..8].ToUpperInvariant();
        var request = new CreateTransactionRequest(
            "Guarantor Enforcement",
            "Recovery",
            amountMinorUnits,
            "TZS",
            0,
            0,
            $"Guarantor sweep {loan.AccountNumber} ({savings.AccountNumber})",
            reason.Trim(),
            DateOnly.FromDateTime(now.UtcDateTime).ToString("yyyy-MM-dd"),
            $"GRN-ENF-{tag}",
            $"grn-enf-{guarantorId:N}-{Guid.NewGuid():N}",
            [
                new PostingLineInput(savingsLedger.Id, amountMinorUnits, 0, "Savings"),
                new PostingLineInput(loanPrincipalLedger.Id, 0, amountMinorUnits, "Principal")
            ],
            SavingsAccountId: savings.Id,
            Channel: TransactionChannelResolver.InternalTransfer,
            EnforcedGuarantorId: guarantor.Id);

        var created = await transactions.CreateAsync(scope, branchId, request, cancellationToken);
        if (created.Transaction is null)
            return (false, created.Error ?? "Enforcement transaction could not be created.", created.StatusCode, null);
        var submitted = created.Transaction.Status == TransactionStatus.Draft
            ? await transactions.SubmitAsync(scope, created.Transaction.Id, cancellationToken)
            : created;
        if (submitted.Transaction is null)
            return (false, submitted.Error ?? "Enforcement transaction could not be submitted.", submitted.StatusCode, null);

        return (true, null, 202, submitted.Transaction.Id);
    }

    public async Task<IReadOnlyList<GuarantorExposureItem>> AggregateAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var guarantors = await db.LoanGuarantors.AsNoTracking()
            .Where(g => g.InstitutionId == institutionId && g.Status == "ACTIVE").ToListAsync(cancellationToken);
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
                var totalGuaranteed = group.Sum(g => Math.Max(0, g.GuaranteedAmountMinorUnits - g.EnforcedAmountMinorUnits));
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

    private Task<SavingsAccount?> FindLinkedSavingsAsync(
        Guid institutionId, LoanGuarantor guarantor, CancellationToken cancellationToken) =>
        guarantor.SavingsAccountId is { } savingsId
            ? db.SavingsAccounts.FirstOrDefaultAsync(a => a.Id == savingsId && a.InstitutionId == institutionId, cancellationToken)
            : db.SavingsAccounts.FirstOrDefaultAsync(a => a.InstitutionId == institutionId && a.ClientId == guarantor.GuarantorClientId && a.Status == "Active", cancellationToken);
}
