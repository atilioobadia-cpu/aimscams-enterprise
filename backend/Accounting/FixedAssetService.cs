using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class FixedAssetService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<FixedAssetView>> ListAsync(
        Guid institutionId, string? search, string? status, CancellationToken cancellationToken)
    {
        var query = db.FixedAssets.AsNoTracking().Where(asset => asset.InstitutionId == institutionId);
        var normalizedSearch = search?.Trim();
        if (!string.IsNullOrEmpty(normalizedSearch))
            query = query.Where(asset => asset.Name.Contains(normalizedSearch) ||
                                         asset.AssetNumber.Contains(normalizedSearch) ||
                                         asset.AssetType.Contains(normalizedSearch));
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(asset => asset.Status == status);

        return await query.OrderBy(asset => asset.Name).ThenBy(asset => asset.AssetNumber)
            .Select(asset => new FixedAssetView(asset.Id, asset.Name, asset.AssetNumber, asset.AssetType,
                asset.Status, asset.PurchaseDate, asset.EntryDate, asset.AssetValueMinorUnits,
                asset.IncreaseInValueMinorUnits, asset.AccumulatedDepreciationMinorUnits,
                asset.FairBookValueMinorUnits, asset.SupplierName))
            .ToListAsync(cancellationToken);
    }

    public async Task<(FixedAssetView? Asset, string? Error, bool Conflict)> CreateAsync(
        Guid institutionId, CreateFixedAssetRequest input, CancellationToken cancellationToken)
    {
        var name = input.Name?.Trim() ?? "";
        var assetNumber = string.IsNullOrWhiteSpace(input.AssetNumber)
            ? await new NumberSequenceService(db).NextFixedAssetNumberAsync(institutionId, cancellationToken)
            : input.AssetNumber.Trim();
        var assetType = input.AssetType?.Trim() ?? "";
        var status = input.Status?.Trim().ToUpperInvariant() ?? "";
        var paymentMethod = input.PaymentMethod?.Trim().ToUpperInvariant() ?? "";
        var depreciationMethod = input.DepreciationMethod?.Trim().ToUpperInvariant() ?? "";
        var averagingMethod = input.AveragingMethod?.Trim().ToUpperInvariant() ?? "";

        if (name.Length is < 1 or > 128) return (null, "Asset name is required and must be 128 characters or fewer.", false);
        if (assetNumber.Length is < 1 or > 64) return (null, "Asset number is required and must be 64 characters or fewer.", false);
        if (!NumberSequenceService.IsDigitsOnly(assetNumber)) return (null, "Asset number must contain numbers only (for example 9532120001).", false);
        if (assetType.Length is < 1 or > 128) return (null, "Asset type is required and must be 128 characters or fewer.", false);
        if (status is not ("PURCHASED" or "FIXED_GRANT")) return (null, "Select a valid asset status.", false);
        if (input.PurchaseDate == default || input.EntryDate == default) return (null, "Purchase and entry dates are required.", false);
        if (input.AssetValueMinorUnits < 0 || input.IncreaseInValueMinorUnits < 0 ||
            input.DepreciationDuringYearMinorUnits < 0 || input.AccumulatedDepreciationMinorUnits < 0 ||
            input.FairBookValueMinorUnits < 0) return (null, "Asset amounts cannot be negative.", false);
        if (paymentMethod is not ("CASH" or "JOURNAL")) return (null, "Select a valid payment method.", false);
        if (depreciationMethod is not ("NONE" or "STRAIGHT_LINE" or "DIMINISHING_BALANCE")) return (null, "Select a valid depreciation method.", false);
        if (averagingMethod is not ("MONTHLY" or "YEARLY")) return (null, "Select a valid averaging method.", false);
        if (input.EffectiveLifeYears < 0) return (null, "Effective life cannot be negative.", false);
        if (input.PurchaseDate > input.EntryDate) return (null, "Entry date cannot be before the purchase date.", false);
        if (input.Description?.Length > 2048 || input.SerialNumber?.Length > 128 ||
            input.SupplierName?.Length > 128 || input.SupplierCompany?.Length > 128 || input.SupplierAddress?.Length > 512)
            return (null, "One or more asset details exceed the allowed length.", false);
        if (await db.FixedAssets.AnyAsync(asset => asset.InstitutionId == institutionId && asset.AssetNumber == assetNumber, cancellationToken))
            return (null, "An asset with this number already exists.", true);

        var now = DateTimeOffset.UtcNow;
        var asset = new FixedAsset
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Name = name,
            AssetNumber = assetNumber,
            AssetType = assetType,
            Status = status,
            PurchaseDate = input.PurchaseDate,
            EntryDate = input.EntryDate,
            AssetValueMinorUnits = input.AssetValueMinorUnits,
            Description = EmptyToNull(input.Description),
            SerialNumber = EmptyToNull(input.SerialNumber),
            WarrantyExpiry = input.WarrantyExpiry,
            PaymentMethod = paymentMethod,
            IncreaseInValueMinorUnits = input.IncreaseInValueMinorUnits,
            IncreaseInValueDate = input.IncreaseInValueDate,
            DepreciationMethod = depreciationMethod,
            AveragingMethod = averagingMethod,
            EffectiveLifeYears = input.EffectiveLifeYears,
            DepreciationDuringYearMinorUnits = input.DepreciationDuringYearMinorUnits,
            AccumulatedDepreciationMinorUnits = input.AccumulatedDepreciationMinorUnits,
            FairBookValueMinorUnits = input.FairBookValueMinorUnits,
            SupplierName = EmptyToNull(input.SupplierName),
            SupplierCompany = EmptyToNull(input.SupplierCompany),
            SupplierAddress = EmptyToNull(input.SupplierAddress),
            CreatedAt = now,
            UpdatedAt = now,
        };
        db.FixedAssets.Add(asset);
        await db.SaveChangesAsync(cancellationToken);
        return (new FixedAssetView(asset.Id, asset.Name, asset.AssetNumber, asset.AssetType, asset.Status,
            asset.PurchaseDate, asset.EntryDate, asset.AssetValueMinorUnits, asset.IncreaseInValueMinorUnits,
            asset.AccumulatedDepreciationMinorUnits, asset.FairBookValueMinorUnits, asset.SupplierName), null, false);
    }

    private static string? EmptyToNull(string? value) => string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
