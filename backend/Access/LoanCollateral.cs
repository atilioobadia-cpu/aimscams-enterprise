namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Collateral linked to a loan account. Aligned with Fineract's
/// LoanCollateralManagement, supporting release and amendment.
/// </summary>
public sealed class LoanCollateral
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid LoanAccountId { get; set; }
    public string AssetName { get; set; } = "";
    public string Type { get; set; } = "";
    public decimal CurrentValuation { get; set; }
    public decimal BlockAmount { get; set; }
    public bool IsReleased { get; set; }
    public DateTimeOffset? ReleasedAt { get; set; }
    public string? Comment { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}
