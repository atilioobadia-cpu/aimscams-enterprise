namespace Aimscams.Enterprise.Api.Accounting;

public sealed class BankStatementLine
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid CashBankAccountId { get; set; }
    public DateOnly StatementDate { get; set; }
    public DateOnly ValueDate { get; set; }
    public string Reference { get; set; } = "";
    public string Description { get; set; } = "";
    public long AmountMinorUnits { get; set; } // positive = inflow to the bank account
    public string Status { get; set; } = "Unmatched"; // Unmatched/Matched/Partial/Duplicate/Exception
    public string? ExceptionReason { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public Guid? ImportedByUserId { get; set; }
}

public sealed class BankReconciliationMatch
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid BankStatementLineId { get; set; }
    public Guid? JournalLineId { get; set; }
    public Guid? FinancialTransactionId { get; set; }
    public long MatchedAmountMinorUnits { get; set; }
    public string MatchType { get; set; } = "Exact"; // Exact/Reference/Partial/Manual
    public string? Notes { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public Guid? CreatedByUserId { get; set; }
}

public sealed record BankStatementLineInput(
    DateOnly StatementDate,
    DateOnly ValueDate,
    string Reference,
    string Description,
    long AmountMinorUnits);

public sealed record BankReconciliationStatusView(
    Guid CashBankAccountId,
    int TotalLines,
    int MatchedLines,
    int UnmatchedLines,
    int PartialLines,
    int DuplicateLines,
    int ExceptionLines,
    long MatchedAmountMinorUnits,
    long UnmatchedAmountMinorUnits,
    bool IsReconciled);

public sealed record BankReconciliationMatchView(
    Guid Id,
    Guid BankStatementLineId,
    Guid? JournalLineId,
    Guid? FinancialTransactionId,
    long MatchedAmountMinorUnits,
    string MatchType,
    string? Notes,
    DateTimeOffset CreatedAt);
