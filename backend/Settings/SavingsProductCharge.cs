using System.Text.Json.Serialization;

namespace Aimscams.Enterprise.Api.Settings;

/// <summary>
/// Configured charge rule for a savings product. This stores configuration only;
/// it does not calculate, post, or move money.
/// </summary>
public sealed class SavingsProductCharge
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid SavingsProductId { get; set; }
    public string TransactionType { get; set; } = "Contribution";
    public string ChargeName { get; set; } = "";
    public string Occurance { get; set; } = "FirstTransaction";
    public string ChargeFeeType { get; set; } = "Fixed";
    public string ComponentType { get; set; } = "Fixed";
    public string Value { get; set; } = "0";
    public int SortOrder { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;

    // EF populates this inverse navigation when charges are loaded with a
    // product. Serializing it would cycle through SavingsProduct.Charges, so
    // the API exposes only SavingsProductId on a charge row.
    [JsonIgnore]
    public SavingsProduct? SavingsProduct { get; set; }
}
