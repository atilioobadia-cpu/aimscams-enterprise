using System.ComponentModel.DataAnnotations;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Configuration for a Fixed Deposit (FD) or Recurring Deposit (RD) product,
/// binding liability, interest expense/payable, WHT, and premature-closure penalty ledgers.
/// </summary>
public sealed class TermDepositProduct
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Name { get; set; } = "";
    public string DepositType { get; set; } = "FIXED"; // FIXED | RECURRING
    public string? Description { get; set; }
    public long MinPrincipalMinorUnits { get; set; }
    public long MaxPrincipalMinorUnits { get; set; }
    public int MinTenureDays { get; set; }
    public int MaxTenureDays { get; set; }
    public decimal AnnualInterestRatePercent { get; set; }
    public decimal WithholdingTaxRatePercent { get; set; }
    public decimal PrematurePenaltyRatePercent { get; set; }
    public string CompoundingFrequency { get; set; } = "MATURITY"; // MATURITY | MONTHLY | QUARTERLY
    public Guid DepositLiabilityLedgerId { get; set; }
    public Guid InterestExpenseLedgerId { get; set; }
    public Guid InterestPayableLedgerId { get; set; }
    public Guid? WithholdingTaxLedgerId { get; set; }
    public Guid? PenaltyIncomeLedgerId { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

/// <summary>
/// A member's Fixed or Recurring Deposit contract with xmin optimistic concurrency.
/// </summary>
public sealed class TermDepositAccount
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid BranchId { get; set; }
    public Guid ProductId { get; set; }
    public Guid ClientId { get; set; }
    public string DepositType { get; set; } = "FIXED"; // FIXED | RECURRING
    public string AccountNumber { get; set; } = "";
    public Guid? LinkedSavingsAccountId { get; set; }
    public long PrincipalMinorUnits { get; set; }
    public long TargetInstallmentMinorUnits { get; set; }
    public int TenureDays { get; set; }
    public decimal AnnualInterestRatePercent { get; set; }
    public decimal WithholdingTaxRatePercent { get; set; }
    public decimal PrematurePenaltyRatePercent { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly MaturityDate { get; set; }
    public long AccruedInterestMinorUnits { get; set; }
    public long TotalTaxWithheldMinorUnits { get; set; }
    public long PenaltyChargedMinorUnits { get; set; }
    public DateOnly? LastAccrualDate { get; set; }
    public string MaturityAction { get; set; } = "PAYOUT_SAVINGS"; // PAYOUT_SAVINGS | ROLLOVER
    public string Status { get; set; } = "ACTIVE"; // ACTIVE | MATURED | CLOSED_PREMATURE | ROLLED_OVER
    public Guid? RolloverToAccountId { get; set; }
    public DateTimeOffset? ClosedAt { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
    public uint Version { get; set; }
}

/// <summary>
/// Expected monthly deposit installment for a Recurring Deposit (RD) account.
/// </summary>
public sealed class TermDepositInstallment
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid TermDepositAccountId { get; set; }
    public int InstallmentNo { get; set; }
    public DateOnly DueDate { get; set; }
    [ConcurrencyCheck]
    public long ExpectedAmountMinorUnits { get; set; }
    public long PaidAmountMinorUnits { get; set; }
    public string Status { get; set; } = "PENDING"; // PENDING | PAID | PARTIAL
    public Guid? FinancialTransactionId { get; set; }
    public DateTimeOffset? PaidAt { get; set; }
}
