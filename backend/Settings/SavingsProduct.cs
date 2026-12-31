namespace Aimscams.Enterprise.Api.Settings;

/// <summary>
/// A savings product definition. Field names follow the live Wakandi product detail
/// captured on `/settings/products` (Savings Product tab). Charges and accounting
/// fields are configuration only and do not create postings or ledger entries.
/// </summary>
public sealed class SavingsProduct
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Name { get; set; } = "";
    public string Type { get; set; } = "Savings";
    public string? Description { get; set; }
    public decimal MinimumBalance { get; set; }
    public decimal MinimumTransactionAmount { get; set; }
    public decimal MaximumTransactionAmount { get; set; }
    public string? Permission { get; set; }
    public bool AllowedAsGuarantor { get; set; } = true;
    public bool AllowedAsCollateral { get; set; } = true;
    public bool PrimaryAccount { get; set; }
    public bool AllowedMultipleAccounts { get; set; }
    public bool AllowInterestPayout { get; set; }

    public string? AccountNumber { get; set; }
    public string AccountName { get; set; } = "";
    public string GeneralLedgerCode { get; set; } = "";
    public string? InterestPayoutAccountName { get; set; }
    public string? InterestPayoutGeneralLedgerCode { get; set; }
    public decimal InterestRatePercent { get; set; }
    public string? InterestPostingFrequency { get; set; } = "Monthly";
    public decimal WithholdingTaxRatePercent { get; set; }
    public Guid? InterestExpenseLedgerId { get; set; }
    public Guid? InterestPayableLedgerId { get; set; }
    public Guid? WithholdingTaxLedgerId { get; set; }
    public int? InactiveDays { get; set; }
    public int? DormantDays { get; set; }
    public bool AddChargesOnTransfer { get; set; }
    public List<SavingsProductCharge> Charges { get; set; } = [];

    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
