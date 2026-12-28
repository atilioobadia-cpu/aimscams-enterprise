namespace Aimscams.Enterprise.Api.Accounting;

public sealed class FixedAsset
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public string Name { get; set; } = "";
    public string AssetNumber { get; set; } = "";
    public string AssetType { get; set; } = "";
    public string Status { get; set; } = "PURCHASED";
    public DateOnly PurchaseDate { get; set; }
    public DateOnly EntryDate { get; set; }
    public long AssetValueMinorUnits { get; set; }
    public string? Description { get; set; }
    public string? SerialNumber { get; set; }
    public DateOnly? WarrantyExpiry { get; set; }
    public string PaymentMethod { get; set; } = "CASH";
    public long IncreaseInValueMinorUnits { get; set; }
    public DateOnly? IncreaseInValueDate { get; set; }
    public string DepreciationMethod { get; set; } = "NONE";
    public string AveragingMethod { get; set; } = "MONTHLY";
    public int? EffectiveLifeYears { get; set; }
    public long DepreciationDuringYearMinorUnits { get; set; }
    public long AccumulatedDepreciationMinorUnits { get; set; }
    public long? FairBookValueMinorUnits { get; set; }
    public string? SupplierName { get; set; }
    public string? SupplierCompany { get; set; }
    public string? SupplierAddress { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed record CreateFixedAssetRequest(
    string? Name,
    string? AssetNumber,
    string? AssetType,
    string? Status,
    DateOnly PurchaseDate,
    DateOnly EntryDate,
    long AssetValueMinorUnits,
    string? Description,
    string? SerialNumber,
    DateOnly? WarrantyExpiry,
    string? PaymentMethod,
    long IncreaseInValueMinorUnits,
    DateOnly? IncreaseInValueDate,
    string? DepreciationMethod,
    string? AveragingMethod,
    int? EffectiveLifeYears,
    long DepreciationDuringYearMinorUnits,
    long AccumulatedDepreciationMinorUnits,
    long? FairBookValueMinorUnits,
    string? SupplierName,
    string? SupplierCompany,
    string? SupplierAddress);

public sealed record FixedAssetView(
    Guid Id,
    string Name,
    string AssetNumber,
    string AssetType,
    string Status,
    DateOnly PurchaseDate,
    DateOnly EntryDate,
    long AssetValueMinorUnits,
    long IncreaseInValueMinorUnits,
    long AccumulatedDepreciationMinorUnits,
    long? FairBookValueMinorUnits,
    string? SupplierName);
