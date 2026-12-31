namespace Aimscams.Enterprise.Api.Settings;

/// <summary>
/// Request contract for savings-product configuration. Identifier, institution,
/// timestamp, and child foreign-key fields are server-owned and intentionally absent.
/// </summary>
public sealed class SavingsProductRequest
{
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
    public List<SavingsProductChargeRequest> Charges { get; set; } = [];
}

public sealed class SavingsProductChargeRequest
{
    public string TransactionType { get; set; } = "Contribution";
    public string ChargeName { get; set; } = "";
    public string Occurance { get; set; } = "FirstTransaction";
    public string ChargeFeeType { get; set; } = "Fixed";
    public string ComponentType { get; set; } = "Fixed";
    public string Value { get; set; } = "0";
}
