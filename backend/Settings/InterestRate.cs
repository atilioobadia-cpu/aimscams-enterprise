namespace Aimscams.Enterprise.Api.Settings;

/// <summary>
/// An interest rate definition. Field names follow the live Wakandi product detail
/// captured on `/settings/products` (Interest Rate tab).
/// </summary>
public sealed class InterestRate
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Name { get; set; } = "";
    public string? Description { get; set; }
    public string FrequencyType { get; set; } = "";
    public int Frequency { get; set; }
    public DateTimeOffset StartDate { get; set; }
    public DateTimeOffset EndDate { get; set; }
    public string InterestRateType { get; set; } = "Fixed";

    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
