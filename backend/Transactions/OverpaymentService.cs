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
            .Where(r => r.InstitutionId == institutionId && (r.Status == "Pending" || r.Status == "RefundPending"))
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync(cancellationToken);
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

public sealed record OverpaymentResolutionRequest(string Resolution, Guid? CashLedgerId);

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
        var created = await transactions.CreateAsync(scope, branchId, request, cancellationToken);
        if (created.Transaction is null)
            return (false, created.Error ?? "Refund transaction could not be created.", null);
        if (created.Transaction.Status == TransactionStatus.Draft)
        {
            var submitted = await transactions.SubmitAsync(scope, created.Transaction.Id, cancellationToken);
            if (submitted.Transaction is null)
                return (false, submitted.Error ?? "Refund transaction could not be submitted for checker approval.", created.Transaction.Id);
        }
        else if (created.Transaction.Status != TransactionStatus.PendingApproval)
        {
            return (false, "A refund transaction already exists in a non-pending state; inspect its transaction history.", created.Transaction.Id);
        }

        record.Status = "RefundPending";
        record.Resolution = "Refund";
        record.ResolutionTransactionId = created.Transaction.Id;
        await db.SaveChangesAsync(cancellationToken);
        return (true, "Refund submitted for independent checker approval.", created.Transaction.Id);
    }
}
