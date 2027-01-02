using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Transactions;

public sealed class OverpaymentRecord
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public Guid? TransactionId { get; set; }
    public Guid? ResolutionTransactionId { get; set; }
    public long AmountMinorUnits { get; set; }
    public string Currency { get; set; } = "TZS";
    public string Status { get; set; } = "Pending"; // Pending/Resolved
    public string? Resolution { get; set; } // CreditToSavings/Refund
    public DateTimeOffset CreatedAt { get; set; }
    public Guid? ResolvedByUserId { get; set; }
    public DateTimeOffset? ResolvedAt { get; set; }
    public uint Version { get; set; }
}

public sealed class OverpaymentService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<OverpaymentRecord?> DetectAsync(
        Guid institutionId, Guid loanAccountId, long repaymentAmount, long outstandingAmount,
        Guid? transactionId, CancellationToken cancellationToken)
    {
        var excess = repaymentAmount - outstandingAmount;
        if (excess <= 0) return null;

        var record = new OverpaymentRecord
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            LoanAccountId = loanAccountId,
            TransactionId = transactionId,
            AmountMinorUnits = excess,
            CreatedAt = clock.GetUtcNow()
        };
        db.Set<OverpaymentRecord>().Add(record);
        return record;
    }

    public async Task<IReadOnlyList<OverpaymentRecord>> GetPendingAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.Set<OverpaymentRecord>().AsNoTracking()
            .Where(r => r.InstitutionId == institutionId && (r.Status == "Pending" || r.Status == "RefundPending" || r.Status == "CreditPending"))
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<OverpaymentRecord>> GetPendingAsync(BranchScope scope, CancellationToken cancellationToken)
    {
        if (scope.InstitutionWide) return await GetPendingAsync(scope.InstitutionId, cancellationToken);
        return await (from r in db.Set<OverpaymentRecord>().AsNoTracking()
                      join l in db.LoanAccounts.AsNoTracking() on r.LoanAccountId equals l.Id
                      where r.InstitutionId == scope.InstitutionId && l.InstitutionId == scope.InstitutionId &&
                            (r.Status == "Pending" || r.Status == "RefundPending" || r.Status == "CreditPending") &&
                            l.BranchId.HasValue && scope.BranchIds.Contains(l.BranchId.Value)
                      orderby r.CreatedAt descending
                      select r).ToListAsync(cancellationToken);
    }

    public Task<(bool Success, string? Error)> ResolveAsync(
        Guid institutionId, Guid recordId, string resolution, Guid userId,
        CancellationToken cancellationToken)
    {
        _ = institutionId;
        _ = recordId;
        _ = resolution;
        _ = userId;
        _ = cancellationToken;
        return Task.FromResult((false, (string?)"Refund resolution must be submitted through the maker-checker transaction workflow; credit-to-savings is closed until a savings-control ledger is configured."));
    }
}

public sealed record OverpaymentResolutionRequest(string Resolution, Guid? CashLedgerId, Guid? SavingsAccountId = null);

public sealed class OverpaymentRefundWorkflowService(
    EnterpriseDbContext db,
    TransactionPostingService transactions,
    TimeProvider clock)
{
    public async Task<(bool Success, string? Error, Guid? TransactionId)> RequestRefundAsync(
        BranchScope scope, Guid recordId, Guid? cashLedgerId, CancellationToken cancellationToken)
    {
        var record = await db.OverpaymentRecords.SingleOrDefaultAsync(
            item => item.Id == recordId && item.InstitutionId == scope.InstitutionId, cancellationToken);
        if (record is null) return (false, "Overpayment record not found.", null);
        if (record.Status == "RefundPending" && record.ResolutionTransactionId is { } existingId)
            return (true, "Refund is already waiting for checker approval.", existingId);
        if (record.Status != "Pending") return (false, "Overpayment is not pending resolution.", null);
        if (clock.GetUtcNow() - record.CreatedAt > TimeSpan.FromHours(48))
            return (false, "The approved refund window has expired; escalate the record through the institution's exception process.", null);

        var loan = await db.LoanAccounts.AsNoTracking().SingleOrDefaultAsync(
            item => item.Id == record.LoanAccountId && item.InstitutionId == scope.InstitutionId, cancellationToken);
        if (loan?.BranchId is not { } branchId || !scope.Allows(branchId))
            return (false, "Loan account is not available in the maker's branch scope.", null);
        if (cashLedgerId is not { } selectedCashLedgerId)
            return (false, "Select an approved cash or bank ledger for the refund.", null);

        var assetMatch = await (from l in db.CoaLedgers.AsNoTracking()
                                join g in db.CoaGroups.AsNoTracking() on l.GroupId equals g.Id
                                where l.InstitutionId == scope.InstitutionId && g.InstitutionId == scope.InstitutionId &&
                                      l.Id == selectedCashLedgerId && l.IsActive && g.IsActive
                                select new { l.Id, g.GroupType }).SingleOrDefaultAsync(cancellationToken);
        var isAssetLedger = assetMatch is not null &&
            (string.Equals(assetMatch.GroupType, "Asset", StringComparison.OrdinalIgnoreCase) ||
             string.Equals(assetMatch.GroupType, "Assets", StringComparison.OrdinalIgnoreCase));
        if (!isAssetLedger)
            return (false, "Refund settlement ledger must be an active cash or bank asset ledger.", null);

        var overpaymentLedgers = await db.CoaLedgers.AsNoTracking()
            .Where(item => item.InstitutionId == scope.InstitutionId && item.Code == "2004" && item.IsActive)
            .ToListAsync(cancellationToken);
        if (overpaymentLedgers.Count != 1)
            return (false, "The approved overpayment liability ledger (2004) is missing or ambiguous.", null);
        var sourceTransaction = await db.FinancialTransactions.AsNoTracking()
            .SingleOrDefaultAsync(item => item.Id == record.TransactionId && item.InstitutionId == scope.InstitutionId, cancellationToken);
        if (sourceTransaction is null || sourceTransaction.Status != TransactionStatus.Posted ||
            !string.Equals(sourceTransaction.LoanOperation, "REPAYMENT", StringComparison.OrdinalIgnoreCase))
            return (false, "The source repayment is not posted; refund cannot be requested.", null);

        var now = clock.GetUtcNow();
        var request = new CreateTransactionRequest(
            "Overpayment Refund", "Refund", record.AmountMinorUnits, record.Currency,
            0, 0, $"Overpayment refund {record.Id:N}", "Approved refund of posted loan overpayment.",
            DateOnly.FromDateTime(now.UtcDateTime).ToString("yyyy-MM-dd"),
            $"OVERPAYMENT-REFUND-{record.Id:N}", $"overpayment-refund-{record.Id:N}",
            [
                new PostingLineInput(overpaymentLedgers[0].Id, record.AmountMinorUnits, 0, "Overpayment"),
                new PostingLineInput(selectedCashLedgerId, 0, record.AmountMinorUnits, "Cash")
            ], null, null, TransactionChannelResolver.Refund);
        await using var dbTransaction = db.Database.IsRelational()
            ? await db.Database.BeginTransactionAsync(cancellationToken)
            : null;
        var created = await transactions.CreateAsync(scope, branchId, request, cancellationToken);
        if (created.Transaction is null)
        {
            if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
            return (false, created.Error ?? "Refund transaction could not be created.", null);
        }
        if (created.Transaction.Status == TransactionStatus.Draft)
        {
            var submitted = await transactions.SubmitAsync(scope, created.Transaction.Id, cancellationToken);
            if (submitted.Transaction is null)
            {
                if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
                return (false, submitted.Error ?? "Refund transaction could not be submitted for checker approval.", created.Transaction.Id);
            }
        }
        else if (created.Transaction.Status != TransactionStatus.PendingApproval)
        {
            if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
            return (false, "A refund transaction already exists in a non-pending state; inspect its transaction history.", created.Transaction.Id);
        }

        record.Status = "RefundPending";
        record.Resolution = "Refund";
        record.ResolutionTransactionId = created.Transaction.Id;
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            if (dbTransaction is not null) await dbTransaction.CommitAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
            db.ChangeTracker.Clear();
            return (false, "This overpayment was already updated by another request. Refresh and try again.", null);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
            db.ChangeTracker.Clear();
            return (false, "This overpayment was already updated by another request. Refresh and try again.", null);
        }
        return (true, "Refund submitted for independent checker approval.", created.Transaction.Id);
    }

    public async Task<(bool Success, string? Error, Guid? TransactionId)> RequestCreditToSavingsAsync(
        BranchScope scope, Guid recordId, Guid savingsAccountId, CancellationToken cancellationToken)
    {
        var record = await db.OverpaymentRecords.SingleOrDefaultAsync(
            item => item.Id == recordId && item.InstitutionId == scope.InstitutionId, cancellationToken);
        if (record is null) return (false, "Overpayment record not found.", null);
        if (record.Status == "CreditPending" && record.ResolutionTransactionId is { } existingId)
            return (true, "Credit-to-savings is already waiting for checker approval.", existingId);
        if (record.Status != "Pending") return (false, "Overpayment is not pending resolution.", null);
        if (clock.GetUtcNow() - record.CreatedAt > TimeSpan.FromHours(48))
            return (false, "The approved resolution window has expired; escalate the record through the institution's exception process.", null);

        var loan = await db.LoanAccounts.AsNoTracking().SingleOrDefaultAsync(
            item => item.Id == record.LoanAccountId && item.InstitutionId == scope.InstitutionId, cancellationToken);
        if (loan?.BranchId is not { } branchId || !scope.Allows(branchId))
            return (false, "Loan account is not available in the maker's branch scope.", null);

        var savings = await db.SavingsAccounts.AsNoTracking().SingleOrDefaultAsync(
            a => a.Id == savingsAccountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
        if (savings is null || !string.Equals(savings.Status, "Active", StringComparison.OrdinalIgnoreCase))
            return (false, "Selected savings account was not found or is not active.", null);
        if (savings.ClientId != loan.ClientId)
            return (false, "The destination savings account must belong to the loan's member.", null);

        var product = await db.SavingsProducts.AsNoTracking().SingleOrDefaultAsync(
            p => p.Id == savings.ProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
        if (product is null || string.IsNullOrWhiteSpace(product.GeneralLedgerCode))
            return (false, "The destination savings product has no approved control ledger code.", null);
        var savingsLedgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == scope.InstitutionId && l.Code == product.GeneralLedgerCode && l.IsActive)
            .ToListAsync(cancellationToken);
        if (savingsLedgers.Count != 1)
            return (false, "The destination savings control ledger is missing or ambiguous.", null);

        var overpaymentLedgers = await db.CoaLedgers.AsNoTracking()
            .Where(item => item.InstitutionId == scope.InstitutionId && item.Code == "2004" && item.IsActive)
            .ToListAsync(cancellationToken);
        if (overpaymentLedgers.Count != 1)
            return (false, "The approved overpayment liability ledger (2004) is missing or ambiguous.", null);

        var sourceTransaction = await db.FinancialTransactions.AsNoTracking()
            .SingleOrDefaultAsync(item => item.Id == record.TransactionId && item.InstitutionId == scope.InstitutionId, cancellationToken);
        if (sourceTransaction is null || sourceTransaction.Status != TransactionStatus.Posted ||
            !string.Equals(sourceTransaction.LoanOperation, "REPAYMENT", StringComparison.OrdinalIgnoreCase))
            return (false, "The source repayment is not posted; credit-to-savings cannot be requested.", null);

        var now = clock.GetUtcNow();
        var request = new CreateTransactionRequest(
            "Overpayment Credit to Savings", "Transfer", record.AmountMinorUnits, record.Currency,
            0, 0, $"Overpayment credit {record.Id:N}", $"Credit posted overpayment to savings {savings.AccountNumber}.",
            DateOnly.FromDateTime(now.UtcDateTime).ToString("yyyy-MM-dd"),
            $"OVERPAYMENT-SAV-{record.Id:N}", $"overpayment-sav-{record.Id:N}",
            [
                new PostingLineInput(overpaymentLedgers[0].Id, record.AmountMinorUnits, 0, "Overpayment"),
                new PostingLineInput(savingsLedgers[0].Id, 0, record.AmountMinorUnits, "Savings")
            ],
            SavingsAccountId: savings.Id,
            Channel: TransactionChannelResolver.InternalTransfer);

        await using var dbTransaction = db.Database.IsRelational()
            ? await db.Database.BeginTransactionAsync(cancellationToken)
            : null;
        var created = await transactions.CreateAsync(scope, branchId, request, cancellationToken);
        if (created.Transaction is null)
        {
            if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
            return (false, created.Error ?? "Credit-to-savings transaction could not be created.", null);
        }
        if (created.Transaction.Status == TransactionStatus.Draft)
        {
            var submitted = await transactions.SubmitAsync(scope, created.Transaction.Id, cancellationToken);
            if (submitted.Transaction is null)
            {
                if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
                return (false, submitted.Error ?? "Credit-to-savings transaction could not be submitted.", created.Transaction.Id);
            }
        }
        else if (created.Transaction.Status != TransactionStatus.PendingApproval)
        {
            if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
            return (false, "A credit-to-savings transaction already exists in a non-pending state; inspect its transaction history.", created.Transaction.Id);
        }

        record.Status = "CreditPending";
        record.Resolution = "CreditToSavings";
        record.ResolutionTransactionId = created.Transaction.Id;
        try
        {
            await db.SaveChangesAsync(cancellationToken);
            if (dbTransaction is not null) await dbTransaction.CommitAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
            db.ChangeTracker.Clear();
            return (false, "This overpayment was already updated by another request. Refresh and try again.", null);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
            db.ChangeTracker.Clear();
            return (false, "This overpayment was already updated by another request. Refresh and try again.", null);
        }
        return (true, "Credit-to-savings submitted for independent checker approval.", created.Transaction.Id);
    }

    private static bool IsUniqueViolation(DbUpdateException exception)
    {
        for (var current = exception as Exception; current is not null; current = current.InnerException)
        {
            if (current is Npgsql.PostgresException { SqlState: "23505" }) return true;
        }
        return false;
    }
}
