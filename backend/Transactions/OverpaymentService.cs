using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Transactions;

public sealed class OverpaymentRecord
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public Guid? TransactionId { get; set; }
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
        await db.SaveChangesAsync(cancellationToken);
        return record;
    }

    public async Task<IReadOnlyList<OverpaymentRecord>> GetPendingAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.Set<OverpaymentRecord>().AsNoTracking()
            .Where(r => r.InstitutionId == institutionId && r.Status == "Pending")
            .OrderByDescending(r => r.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<(bool Success, string? Error)> ResolveAsync(
        Guid institutionId, Guid recordId, string resolution, Guid userId,
        CancellationToken cancellationToken)
    {
        if (resolution is not ("CreditToSavings" or "Refund"))
            return (false, "Resolution must be CreditToSavings or Refund per approved Finance policy.");

        var record = await db.Set<OverpaymentRecord>()
            .SingleOrDefaultAsync(r => r.Id == recordId && r.InstitutionId == institutionId, cancellationToken);
        if (record is null) return (false, "Overpayment record not found.");
        if (record.Status != "Pending") return (false, "Overpayment already resolved.");

        // Approved policy: REFUND (user-confirmed).
        // CreditToSavings requires savings account mapping which is not yet configured.
        if (resolution == "CreditToSavings")
            return (false, "Credit-to-savings requires an approved savings account mapping. Use Refund.");

        // Execute refund through the transaction engine.
        var loan = await db.LoanAccounts.AsNoTracking()
            .SingleOrDefaultAsync(l => l.Id == record.LoanAccountId && l.InstitutionId == institutionId, cancellationToken);
        var branchId = loan?.BranchId ?? Guid.Empty;

        var overpaymentLedger = await db.CoaLedgers.AsNoTracking()
            .SingleOrDefaultAsync(l => l.InstitutionId == institutionId && l.Code == "2004", cancellationToken);
        var cashLedger = await db.CoaLedgers.AsNoTracking()
            .SingleOrDefaultAsync(l => l.InstitutionId == institutionId && l.Code == "1002", cancellationToken);
        if (overpaymentLedger is null || cashLedger is null)
            return (false, "Required ledgers (2004 Overpayments, 1002 Cash) are not configured.");

        var now = clock.GetUtcNow();
        var transaction = new FinancialTransaction
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            BranchId = branchId,
            Number = $"REF-{record.Id.ToString("N")[..8].ToUpperInvariant()}",
            Type = "Overpayment Refund",
            Category = "Refund",
            Status = TransactionStatus.Posted,
            AmountMinorUnits = record.AmountMinorUnits,
            Currency = record.Currency,
            Reference = $"Refund of overpayment {record.Id}",
            Narration = "Overpayment refund posted.",
            ValueDate = DateOnly.FromDateTime(now.UtcDateTime),
            SourceReference = $"REFUND-{record.Id:N}",
            IdempotencyKey = $"refund-{record.Id:N}",
            RequestFingerprint = Convert.ToHexString(System.Security.Cryptography.SHA256.HashData(
                System.Text.Encoding.UTF8.GetBytes($"refund:{record.Id}:{record.AmountMinorUnits}"))),
            LinesJson = System.Text.Json.JsonSerializer.Serialize(new[]
            {
                new PostingLineInput(overpaymentLedger.Id, 0, record.AmountMinorUnits, "OverpaymentLiability"),
                new PostingLineInput(cashLedger.Id, record.AmountMinorUnits, 0, "Cash")
            }),
            MakerUserId = userId,
            CheckerUserId = userId,
            PostedAt = now,
            CreatedAt = now,
            UpdatedAt = now
        };

        // Idempotency check
        var existing = await db.FinancialTransactions.AsNoTracking()
            .AnyAsync(t => t.InstitutionId == institutionId && t.SourceReference == transaction.SourceReference, cancellationToken);
        if (existing) return (false, "Refund already posted.");

        db.FinancialTransactions.Add(transaction);

        var journal = new JournalEntry
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            TransactionId = transaction.Id,
            Number = $"JE-REF-{record.Id.ToString("N")[..8].ToUpperInvariant()}",
            PostingDate = DateOnly.FromDateTime(now.UtcDateTime),
            ValueDate = DateOnly.FromDateTime(now.UtcDateTime),
            Currency = record.Currency,
            TotalDebitMinorUnits = record.AmountMinorUnits,
            TotalCreditMinorUnits = record.AmountMinorUnits,
            ActorUserId = userId,
            CreatedAt = now
        };
        db.JournalEntries.Add(journal);

        db.JournalLines.Add(new JournalLine
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            JournalEntryId = journal.Id,
            LedgerId = overpaymentLedger.Id,
            LedgerCode = overpaymentLedger.Code,
            LedgerName = overpaymentLedger.Name,
            LineNo = 1,
            DebitMinorUnits = 0,
            CreditMinorUnits = record.AmountMinorUnits,
            Component = "OverpaymentLiability",
            Memo = transaction.Reference
        });
        db.JournalLines.Add(new JournalLine
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            JournalEntryId = journal.Id,
            LedgerId = cashLedger.Id,
            LedgerCode = cashLedger.Code,
            LedgerName = cashLedger.Name,
            LineNo = 2,
            DebitMinorUnits = record.AmountMinorUnits,
            CreditMinorUnits = 0,
            Component = "Cash",
            Memo = transaction.Reference
        });

        record.Status = "Resolved";
        record.Resolution = "Refund";
        record.ResolvedByUserId = userId;
        record.ResolvedAt = now;

        await db.SaveChangesAsync(cancellationToken);
        return (true, null);
    }
}
