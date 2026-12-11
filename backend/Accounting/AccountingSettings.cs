namespace Aimscams.Enterprise.Api.Accounting;

public sealed class AccountingSettings
{
    public Guid InstitutionId { get; set; }
    public string Name { get; set; } = "";
    public string? Address { get; set; }
    public string? Email { get; set; }
    public string? CurrencySymbol { get; set; }
    public string? CurrencyFormat { get; set; }
    public int DecimalPlaces { get; set; }
    public string? DateFormat { get; set; }
    public string? Timezone { get; set; }
    public int TaxPercentage { get; set; }
    public long TaxAmount { get; set; }
    public int? CountryId { get; set; }
    public Guid? InterBranchLedgerId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}
