namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Configuration for a member share capital product, binding share capital,
/// dividend payable, and retained earnings to approved COA ledgers.
/// </summary>
public sealed class ShareProduct
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Name { get; set; } = "";
    public string? Description { get; set; }
    public long ParValueMinorUnits { get; set; }
    public long MinimumUnits { get; set; }
    public long MaximumUnits { get; set; }
    public int LockInDays { get; set; }
    public Guid ShareCapitalLedgerId { get; set; }
    public Guid? DividendPayableLedgerId { get; set; }
    public Guid? RetainedEarningsLedgerId { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

/// <summary>
/// A member's share capital account. Tracks units held and transactions.
/// </summary>
public sealed class ShareAccount
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid? BranchId { get; set; }
    public Guid? ShareProductId { get; set; }
    public Guid ClientId { get; set; }
    public string AccountNumber { get; set; } = "";
    public long Units { get; set; }
    public long TotalPaidMinorUnits { get; set; }
    public string Status { get; set; } = "ACTIVE";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public uint Version { get; set; }
}

public sealed class ShareTransaction
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid ShareAccountId { get; set; }
    public string Type { get; set; } = ""; // PURCHASE, REDEMPTION, TRANSFER_IN, TRANSFER_OUT, DIVIDEND
    public long Units { get; set; }
    public long AmountMinorUnits { get; set; }
    public Guid? CounterpartyAccountId { get; set; }
    public string? Reference { get; set; }
    public Guid? FinancialTransactionId { get; set; }
    public string Status { get; set; } = "POSTED";
    public Guid? ActorUserId { get; set; }
    public DateOnly? ValueDate { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class ShareDividendDeclaration
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid? BranchId { get; set; }
    public Guid ShareProductId { get; set; }
    public string FinancialYearLabel { get; set; } = "";
    public DateOnly CutoffDate { get; set; }
    public decimal RatePercent { get; set; }
    public long TotalPayoutMinorUnits { get; set; }
    public string Status { get; set; } = "PENDING_APPROVAL"; // PENDING_APPROVAL | APPROVED | PAID | REJECTED
    public Guid MakerUserId { get; set; }
    public Guid? CheckerUserId { get; set; }
    public Guid? DeclarationTransactionId { get; set; }
    public string? Reason { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? ApprovedAt { get; set; }
    public DateTimeOffset? PaidAt { get; set; }
}

public sealed class ShareDividendPayout
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid DeclarationId { get; set; }
    public Guid ShareAccountId { get; set; }
    public Guid ClientId { get; set; }
    public long EligibleUnits { get; set; }
    public long AmountMinorUnits { get; set; }
    public string Status { get; set; } = "PENDING"; // PENDING | PAID
    public Guid? PayoutTransactionId { get; set; }
    public DateTimeOffset? PaidAt { get; set; }
}