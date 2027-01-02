using System.Text.Json;

namespace Aimscams.Enterprise.Api.Transactions;

/// <summary>
/// A source transaction captured by a maker. Lines are stored on the record and
/// become immutable journal lines only when a different checker approves it.
/// </summary>
public sealed class FinancialTransaction
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid? BranchId { get; set; }
    public string Number { get; set; } = "";
    public string Type { get; set; } = "";
    public string Category { get; set; } = "";
    public string Status { get; set; } = TransactionStatus.Draft;
    public long AmountMinorUnits { get; set; }
    public Guid? LoanAccountId { get; set; }
    public Guid? SavingsAccountId { get; set; }
    public Guid? DestinationSavingsAccountId { get; set; }
    public Guid? LinkedInterBranchTransactionId { get; set; }
    public Guid? EnforcedGuarantorId { get; set; }
    public Guid? ShareAccountId { get; set; }
    public Guid? CounterpartyShareAccountId { get; set; }
    public string? ShareOperation { get; set; }
    public long ShareUnits { get; set; }
    public Guid? ShareDividendDeclarationId { get; set; }
    public Guid? ShareDividendPayoutId { get; set; }
    public string? LoanOperation { get; set; }
    public long LoanPrincipalMinorUnits { get; set; }
    public long LoanInterestMinorUnits { get; set; }
    public long LoanChargesMinorUnits { get; set; }
    public long LoanPenaltiesMinorUnits { get; set; }
    public long LoanManagementFeeMinorUnits { get; set; }
    /// <summary>Repayment interest applied to suspended interest; null identifies legacy transactions without a saved split.</summary>
    public long? LoanSuspendedInterestMinorUnits { get; set; }
    public Guid? LoanRecoveryNoticeId { get; set; }
    public Guid? LoanDisbursementDetailId { get; set; }
    public string Currency { get; set; } = "";
    public long FeeMinorUnits { get; set; }
    public long TaxMinorUnits { get; set; }
    public string Reference { get; set; } = "";
    public string Narration { get; set; } = "";
    /// <summary>
    /// Origin channel for the transaction (e.g. "Teller", "Cash", "Bank Transfer", "Mobile Money").
    /// Empty when not specified; the Ledger Statement narration omits it in that case.
    /// </summary>
    public string Channel { get; set; } = "";
    public DateOnly ValueDate { get; set; }
    public string SourceReference { get; set; } = "";
    public string IdempotencyKey { get; set; } = "";
    public string RequestFingerprint { get; set; } = "";
    public string LinesJson { get; set; } = "[]";
    public Guid MakerUserId { get; set; }
    public Guid? CheckerUserId { get; set; }
    public DateTimeOffset? PostedAt { get; set; }
    public Guid? ReversalOfId { get; set; }
    public Guid? ReversedById { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public uint Version { get; set; }

    public IReadOnlyList<PostingLineInput> ReadLines() =>
        JsonSerializer.Deserialize<List<PostingLineInput>>(
            LinesJson,
            new JsonSerializerOptions { PropertyNameCaseInsensitive = true }) ?? [];
}

public static class TransactionStatus
{
    public const string Draft = "DRAFT";
    public const string PendingApproval = "PENDING_APPROVAL";
    public const string Posted = "POSTED";
    public const string Rejected = "REJECTED";
    public const string Reversed = "REVERSED";
}

public sealed class JournalEntry
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid TransactionId { get; set; }
    public string Number { get; set; } = "";
    public DateOnly PostingDate { get; set; }
    public DateOnly ValueDate { get; set; }
    public string Currency { get; set; } = "";
    public long TotalDebitMinorUnits { get; set; }
    public long TotalCreditMinorUnits { get; set; }
    public Guid? ReversalOfId { get; set; }
    public Guid ActorUserId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class JournalLine
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid JournalEntryId { get; set; }
    public Guid LedgerId { get; set; }
    public string LedgerCode { get; set; } = "";
    public string LedgerName { get; set; } = "";
    public int LineNo { get; set; }
    public long DebitMinorUnits { get; set; }
    public long CreditMinorUnits { get; set; }
    public string? Component { get; set; }
    public string Memo { get; set; } = "";
}

/// <summary>Current posted balance per ledger. Updated only by journal posting.</summary>
public sealed class LedgerBalance
{
    public Guid InstitutionId { get; set; }
    public Guid LedgerId { get; set; }
    public long DebitMinorUnits { get; set; }
    public long CreditMinorUnits { get; set; }
    public long NetMinorUnits => DebitMinorUnits - CreditMinorUnits;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public uint Version { get; set; }
}

public sealed class TransactionApproval
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid TransactionId { get; set; }
    public string Decision { get; set; } = "";
    public string Reason { get; set; } = "";
    public Guid ActorUserId { get; set; }
    public DateTimeOffset OccurredAt { get; set; } = DateTimeOffset.UtcNow;
}

public static class ImportStatus
{
    public const string Preview = "PREVIEW";
    public const string Completed = "COMPLETED";
    public const string PartiallyCompleted = "PARTIALLY_COMPLETED";
    public const string Failed = "FAILED";
}

public sealed class ImportBatch
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid BranchId { get; set; }
    public string FileName { get; set; } = "";
    public string Reference { get; set; } = "";
    public string Status { get; set; } = ImportStatus.Preview;
    public int TotalRows { get; set; }
    public int ValidRows { get; set; }
    public int InvalidRows { get; set; }
    public int ImportedRows { get; set; }
    public Guid UploadedByUserId { get; set; }
    public string ErrorsJson { get; set; } = "[]";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? CompletedAt { get; set; }
}

public sealed class ImportRow
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid BatchId { get; set; }
    public int RowNumber { get; set; }
    public string SourceReference { get; set; } = "";
    public string Type { get; set; } = "";
    public string Category { get; set; } = "";
    public long AmountMinorUnits { get; set; }
    public string Currency { get; set; } = "";
    public string DebitLedgerCode { get; set; } = "";
    public string CreditLedgerCode { get; set; } = "";
    public string ValueDate { get; set; } = "";
    public string Reference { get; set; } = "";
    public string Narration { get; set; } = "";
    public long FeeMinorUnits { get; set; }
    public long TaxMinorUnits { get; set; }
    public string Status { get; set; } = "VALID";
    public string ErrorsJson { get; set; } = "[]";
    public Guid? TransactionId { get; set; }
}

public sealed record PostingLineInput(Guid LedgerId, long DebitMinorUnits, long CreditMinorUnits, string? Component = null);

public sealed record LoanPostingInput(
    Guid LoanAccountId,
    string Operation,
    long PrincipalMinorUnits,
    long InterestMinorUnits,
    long ChargesMinorUnits,
    long PenaltiesMinorUnits,
    long ManagementFeeMinorUnits,
    Guid? RecoveryNoticeId = null,
    Guid? DisbursementDetailId = null);

public sealed record LoanRepaymentQuote(
    Guid LoanAccountId,
    long AmountMinorUnits,
    long PrincipalMinorUnits,
    long InterestMinorUnits,
    long ChargesMinorUnits,
    long PenaltiesMinorUnits,
    string ValueDate,
    long OverpaymentMinorUnits = 0);

public sealed record SharePostingInput(
    Guid? ShareAccountId,
    string Operation,
    long Units,
    Guid? DividendDeclarationId = null,
    Guid? DividendPayoutId = null,
    Guid? CounterpartyShareAccountId = null);

public sealed record CreateTransactionRequest(
    string Type,
    string Category,
    long AmountMinorUnits,
    string Currency,
    long FeeMinorUnits,
    long TaxMinorUnits,
    string Reference,
    string Narration,
    string ValueDate,
    string SourceReference,
    string IdempotencyKey,
    IReadOnlyList<PostingLineInput> Lines,
    LoanPostingInput? LoanPosting = null,
    Guid? SavingsAccountId = null,
    string Channel = "",
    SharePostingInput? SharePosting = null,
    Guid? DestinationSavingsAccountId = null,
    Guid? EnforcedGuarantorId = null);

public sealed record TransactionResult(
    FinancialTransaction? Transaction,
    string? Error,
    int StatusCode)
{
    public static TransactionResult Ok(FinancialTransaction transaction) => new(transaction, null, 200);
    public static TransactionResult Fail(string error, int statusCode = 400) => new(null, error, statusCode);
}

public sealed record LoanDisbursementReportPage(
    IReadOnlyList<LoanDisbursementReportRow> Rows,
    long Total,
    int Page,
    int PageSize);

public sealed record LoanDisbursementReportRow(
    Guid Id,
    string TransactionNumber,
    Guid LoanAccountId,
    DateOnly ValueDate,
    string Currency,
    long PrincipalMinorUnits,
    long ManagementFeeMinorUnits);

public sealed record TransactionView(
    Guid Id,
    Guid InstitutionId,
    Guid? BranchId,
    string Number,
    string Type,
    string Category,
    string Status,
    long AmountMinorUnits,
    Guid? LoanAccountId,
    string? LoanOperation,
    long LoanPrincipalMinorUnits,
    long LoanInterestMinorUnits,
    long LoanChargesMinorUnits,
    long LoanPenaltiesMinorUnits,
    long LoanManagementFeeMinorUnits,
    string Currency,
    long FeeMinorUnits,
    long TaxMinorUnits,
    string Reference,
    string Narration,
    string ValueDate,
    string SourceReference,
    Guid MakerUserId,
    Guid? CheckerUserId,
    DateTimeOffset? PostedAt,
    Guid? ReversalOfId,
    Guid? ReversedById,
    DateTimeOffset CreatedAt,
    long? LoanSuspendedInterestMinorUnits = null,
    string? MakerName = null,
    string? CheckerName = null)
{
    public static TransactionView From(FinancialTransaction transaction, string? makerName = null, string? checkerName = null) => new(
        transaction.Id, transaction.InstitutionId, transaction.BranchId, transaction.Number,
        transaction.Type, transaction.Category, transaction.Status, transaction.AmountMinorUnits,
        transaction.LoanAccountId, transaction.LoanOperation, transaction.LoanPrincipalMinorUnits,
        transaction.LoanInterestMinorUnits, transaction.LoanChargesMinorUnits,
        transaction.LoanPenaltiesMinorUnits, transaction.LoanManagementFeeMinorUnits,
        transaction.Currency, transaction.FeeMinorUnits, transaction.TaxMinorUnits, transaction.Reference,
        transaction.Narration, transaction.ValueDate.ToString("yyyy-MM-dd"), transaction.SourceReference,
        transaction.MakerUserId, transaction.CheckerUserId, transaction.PostedAt, transaction.ReversalOfId,
        transaction.ReversedById, transaction.CreatedAt, transaction.LoanSuspendedInterestMinorUnits, makerName, checkerName);
}

public sealed record JournalLineView(
    Guid Id,
    Guid TransactionId,
    string EntryNumber,
    string TransactionNumber,
    string TransactionType,
    DateOnly PostingDate,
    string LedgerCode,
    string LedgerName,
    long DebitMinorUnits,
    long CreditMinorUnits,
    string? Component,
    string Memo,
    string TransactionNarration,
    string TransactionCategory);

public sealed record LedgerStatementEntryLineView(
    string LedgerCode,
    string LedgerName,
    long DebitMinorUnits,
    long CreditMinorUnits);

public sealed record LedgerStatementEntryView(
    string EntryNumber,
    Guid TransactionId,
    string TransactionNumber,
    string TransactionType,
    DateOnly PostingDate,
    string LedgerLabel,
    IReadOnlyList<LedgerStatementEntryLineView> Lines,
    long DebitMinorUnits,
    long CreditMinorUnits,
    long NetMinorUnits,
    long BalanceMinorUnits,
    string TransactionNarration,
    string TransactionCategory,
    string Channel);

public sealed record LedgerStatementView(
    long OpeningBalanceMinorUnits,
    long ClosingBalanceMinorUnits,
    IReadOnlyList<string> EntryTypes,
    IReadOnlyList<LedgerStatementEntryView> Entries);

public sealed record LedgerBalanceView(
    Guid LedgerId,
    string LedgerCode,
    string LedgerName,
    long DebitMinorUnits,
    long CreditMinorUnits,
    long NetMinorUnits,
    long JournalNetMinorUnits,
    long VarianceMinorUnits);

public sealed record LoanLedgerReconciliationView(
    long PrincipalSubledgerMinorUnits,
    long PrincipalJournalMinorUnits,
    long PrincipalVarianceMinorUnits,
    long ProvisionSubledgerMinorUnits,
    long ProvisionLiabilityJournalMinorUnits,
    long ProvisionVarianceMinorUnits,
    long AccruedInterestSubledgerMinorUnits,
    long AccruedInterestJournalMinorUnits,
    long AccruedInterestVarianceMinorUnits,
    long WrittenOffPrincipalSubledgerMinorUnits,
    long WrittenOffPrincipalJournalMinorUnits,
    long WrittenOffPrincipalVarianceMinorUnits,
    long RecoveredAfterWriteOffSubledgerMinorUnits,
    long RecoveredAfterWriteOffJournalMinorUnits,
    long RecoveredAfterWriteOffVarianceMinorUnits,
    int LoanAccountCount,
    int LoanJournalLineCount)
{
    public bool HasSourceData => LoanAccountCount > 0 && LoanJournalLineCount > 0;
    public bool IsReconciled => HasSourceData && PrincipalVarianceMinorUnits == 0 &&
        ProvisionVarianceMinorUnits == 0 && AccruedInterestVarianceMinorUnits == 0 &&
        WrittenOffPrincipalVarianceMinorUnits == 0 && RecoveredAfterWriteOffVarianceMinorUnits == 0;
}

public sealed record PostingOptionsView(
    IReadOnlyList<CoaOption> Ledgers,
    IReadOnlyList<CashBankOption> CashBankAccounts,
    IReadOnlyList<TaxOption> TaxRates,
    Guid? InterBranchLedgerId);

public sealed record CoaOption(Guid Id, string Code, string Name, string GroupType);
public sealed record CashBankOption(Guid Id, string AccountNumber, string Name, string Type, string AccountCode);
public sealed record TaxOption(Guid Id, string Code, string Name, decimal Percentage, IReadOnlyList<TaxComponentOption> Components);
public sealed record TaxComponentOption(string Name, string Code, string LedgerCode);

public sealed record ImportRowView(
    Guid Id,
    int RowNumber,
    string SourceReference,
    string Type,
    string Category,
    long AmountMinorUnits,
    string Currency,
    string DebitLedgerCode,
    string CreditLedgerCode,
    string ValueDate,
    string Reference,
    string Narration,
    long FeeMinorUnits,
    long TaxMinorUnits,
    string Status,
    IReadOnlyList<string> Errors,
    Guid? TransactionId);

public sealed record ImportBatchView(
    Guid Id,
    string FileName,
    string Reference,
    string Status,
    int TotalRows,
    int ValidRows,
    int InvalidRows,
    int ImportedRows,
    DateTimeOffset CreatedAt,
    DateTimeOffset? CompletedAt,
    IReadOnlyList<string> Errors,
    IReadOnlyList<ImportRowView> Rows);

public sealed record UpdateImportRowRequest(
    string? SourceReference,
    string? Type,
    long? AmountMinorUnits,
    string? Currency,
    string? DebitLedgerCode,
    string? CreditLedgerCode,
    string? ValueDate,
    string? Narration,
    string? Category = null,
    string? Reference = null,
    long? FeeMinorUnits = null,
    long? TaxMinorUnits = null);

public static class TransactionPermissions
{
    public const string Create = "transactions.create";
    public const string Approve = "transactions.approve";
    public const string Reverse = "transactions.reverse";
    public const string View = "transactions.view";
    public const string ImportCreate = "imports.create";
    public const string ImportExecute = "imports.execute";
    public const string ImportView = "imports.view";
}
