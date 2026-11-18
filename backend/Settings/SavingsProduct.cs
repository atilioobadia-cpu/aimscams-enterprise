namespace Aimscams.Enterprise.Api.Settings;

/// <summary>
/// A savings product definition. Field names follow the live Wakandi product detail
/// captured on `/settings/products` (Savings Product tab).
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

    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
