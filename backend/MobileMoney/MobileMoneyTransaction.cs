namespace Aimscams.Enterprise.Api.MobileMoney;

/// <summary>
/// Persisted mobile-money collection record for Tanzania mobile wallets
/// (M-Pesa, Tigo Pesa / Mixx by Yas, Airtel Money) with webhook reconciliation state.
/// </summary>
public sealed class MobileMoneyTransaction
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid? BranchId { get; set; }
    public string Provider { get; set; } = ""; // MPESA_TZ | TIGOPESA_TZ | AIRTELMONEY_TZ
    public string InternalReference { get; set; } = "";
    public string? ProviderReference { get; set; }
    public string PhoneNumber { get; set; } = "";
    public long AmountMinorUnits { get; set; }
    public string Currency { get; set; } = "TZS";
    public string TargetType { get; set; } = "SAVINGS"; // SAVINGS | LOAN
    public Guid? SavingsAccountId { get; set; }
    public Guid? LoanAccountId { get; set; }
    public Guid? ClearingLedgerId { get; set; }
    public string Status { get; set; } = "PENDING"; // PENDING | COMPLETED | FAILED | CANCELLED | EXPIRED
    public string? FailureReason { get; set; }
    public Guid? FinancialTransactionId { get; set; }
    public string? RawCallbackPayload { get; set; }
    public Guid RequestedByUserId { get; set; }
    public uint Version { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? CompletedAt { get; set; }
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
