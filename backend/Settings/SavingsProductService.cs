using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Settings;

public sealed class SavingsProductService(EnterpriseDbContext db, NumberSequenceService sequences)
{
    private const int SequenceAttempts = 5;

    public async Task<IReadOnlyList<SavingsProduct>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.SavingsProducts
            .AsNoTracking()
            .Include(product => product.Charges.OrderBy(charge => charge.SortOrder))
            .Where(product => product.InstitutionId == institutionId)
            .OrderBy(product => product.Name)
            .ToListAsync(cancellationToken);
    }

    public async Task<SavingsProduct?> GetByIdAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        return await db.SavingsProducts
            .AsNoTracking()
            .Include(product => product.Charges.OrderBy(charge => charge.SortOrder))
            .FirstOrDefaultAsync(product => product.Id == id && product.InstitutionId == institutionId, cancellationToken);
    }

    public async Task<SavingsProduct> CreateAsync(Guid institutionId, SavingsProductRequest input, CancellationToken cancellationToken)
    {
        SavingsProductValidation.Validate(input);
        string? excludedNumber = null;

        for (var attempt = 0; attempt < SequenceAttempts; attempt++)
        {
            var product = BuildProduct(institutionId, input);
            product.AccountNumber = await sequences.NextSavingsProductAccountNumberAsync(institutionId, excludedNumber, cancellationToken);
            db.SavingsProducts.Add(product);
            try
            {
                await db.SaveChangesAsync(cancellationToken);
                return product;
            }
            catch (DbUpdateException)
            {
                if (!await sequences.SavingsProductAccountNumberExistsAsync(institutionId, product.AccountNumber, cancellationToken))
                    throw;
                excludedNumber = product.AccountNumber;
                db.Entry(product).State = EntityState.Detached;
                foreach (var charge in product.Charges)
                {
                    db.Entry(charge).State = EntityState.Detached;
                }
            }
        }

        throw new InvalidOperationException("Could not allocate a unique savings product account number.");
    }

    public async Task UpdateAsync(Guid institutionId, Guid id, SavingsProductRequest input, CancellationToken cancellationToken)
    {
        SavingsProductValidation.Validate(input);
        var existing = await db.SavingsProducts
            .Include(product => product.Charges)
            .FirstOrDefaultAsync(product => product.Id == id && product.InstitutionId == institutionId, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Savings product not found.");

        existing.Name = input.Name;
        existing.Type = input.Type;
        existing.Description = input.Description;
        existing.MinimumBalance = input.MinimumBalance;
        existing.MinimumTransactionAmount = input.MinimumTransactionAmount;
        existing.MaximumTransactionAmount = input.MaximumTransactionAmount;
        existing.Permission = input.Permission;
        existing.AllowedAsGuarantor = input.AllowedAsGuarantor;
        existing.AllowedAsCollateral = input.AllowedAsCollateral;
        existing.PrimaryAccount = input.PrimaryAccount;
        existing.AllowedMultipleAccounts = input.AllowedMultipleAccounts;
        existing.AllowInterestPayout = input.AllowInterestPayout;
        existing.AccountName = input.AccountName;
        existing.GeneralLedgerCode = input.GeneralLedgerCode;
        existing.InterestPayoutAccountName = input.InterestPayoutAccountName;
        existing.InterestPayoutGeneralLedgerCode = input.InterestPayoutGeneralLedgerCode;
        existing.InterestRatePercent = input.InterestRatePercent;
        existing.InterestPostingFrequency = NormalizeOptional(input.InterestPostingFrequency) ?? "Monthly";
        existing.WithholdingTaxRatePercent = input.WithholdingTaxRatePercent;
        existing.InterestExpenseLedgerId = input.InterestExpenseLedgerId;
        existing.InterestPayableLedgerId = input.InterestPayableLedgerId;
        existing.WithholdingTaxLedgerId = input.WithholdingTaxLedgerId;
        existing.InactiveDays = input.InactiveDays;
        existing.DormantDays = input.DormantDays;
        existing.AddChargesOnTransfer = input.AddChargesOnTransfer;
        existing.UpdatedAt = DateTimeOffset.UtcNow;

        var desiredCharges = (input.Charges ?? [])
            .Where(charge => !string.IsNullOrWhiteSpace(charge.TransactionType) && !string.IsNullOrWhiteSpace(charge.ChargeName))
            .ToList();
        var currentCount = existing.Charges.Count;

        for (var index = 0; index < desiredCharges.Count; index++)
        {
            if (index < currentCount)
            {
                ApplyCharge(existing.Charges[index], desiredCharges[index], index);
            }
            else
            {
                existing.Charges.Add(BuildCharge(institutionId, existing.Id, desiredCharges[index], index));
            }
        }

        if (currentCount > desiredCharges.Count)
        {
            db.SavingsProductCharges.RemoveRange(existing.Charges.Skip(desiredCharges.Count).ToList());
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        var existing = await db.SavingsProducts
            .Include(product => product.Charges)
            .FirstOrDefaultAsync(product => product.Id == id && product.InstitutionId == institutionId, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Savings product not found.");
        db.SavingsProducts.Remove(existing);
        await db.SaveChangesAsync(cancellationToken);
    }

    private static SavingsProduct BuildProduct(Guid institutionId, SavingsProductRequest input)
    {
        var product = new SavingsProduct
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Name = input.Name.Trim(),
            Type = input.Type.Trim(),
            Description = string.IsNullOrWhiteSpace(input.Description) ? null : input.Description.Trim(),
            MinimumBalance = input.MinimumBalance,
            MinimumTransactionAmount = input.MinimumTransactionAmount,
            MaximumTransactionAmount = input.MaximumTransactionAmount,
            Permission = string.IsNullOrWhiteSpace(input.Permission) ? null : input.Permission.Trim(),
            AllowedAsGuarantor = input.AllowedAsGuarantor,
            AllowedAsCollateral = input.AllowedAsCollateral,
            PrimaryAccount = input.PrimaryAccount,
            AllowedMultipleAccounts = input.AllowedMultipleAccounts,
            AllowInterestPayout = input.AllowInterestPayout,
            AccountName = input.AccountName.Trim(),
            GeneralLedgerCode = input.GeneralLedgerCode.Trim(),
            InterestPayoutAccountName = NormalizeOptional(input.InterestPayoutAccountName),
            InterestPayoutGeneralLedgerCode = NormalizeOptional(input.InterestPayoutGeneralLedgerCode),
            InterestRatePercent = input.InterestRatePercent,
            InterestPostingFrequency = NormalizeOptional(input.InterestPostingFrequency) ?? "Monthly",
            WithholdingTaxRatePercent = input.WithholdingTaxRatePercent,
            InterestExpenseLedgerId = input.InterestExpenseLedgerId,
            InterestPayableLedgerId = input.InterestPayableLedgerId,
            WithholdingTaxLedgerId = input.WithholdingTaxLedgerId,
            InactiveDays = input.InactiveDays,
            DormantDays = input.DormantDays,
            AddChargesOnTransfer = input.AddChargesOnTransfer,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow
        };
        product.Charges = NormalizeCharges(institutionId, product.Id, input.Charges);
        return product;
    }

    private static List<SavingsProductCharge> NormalizeCharges(Guid institutionId, Guid productId, IEnumerable<SavingsProductChargeRequest>? charges)
    {
        return (charges ?? [])
            .Where(charge => !string.IsNullOrWhiteSpace(charge.TransactionType) && !string.IsNullOrWhiteSpace(charge.ChargeName))
            .Select((charge, index) => BuildCharge(institutionId, productId, charge, index))
            .ToList();
    }

    private static SavingsProductCharge BuildCharge(
        Guid institutionId,
        Guid productId,
        SavingsProductChargeRequest charge,
        int sortOrder)
    {
        var created = new SavingsProductCharge
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            SavingsProductId = productId,
            CreatedAt = DateTimeOffset.UtcNow
        };
        ApplyCharge(created, charge, sortOrder);
        return created;
    }

    private static void ApplyCharge(SavingsProductCharge target, SavingsProductChargeRequest charge, int sortOrder)
    {
        target.TransactionType = charge.TransactionType.Trim();
        target.ChargeName = charge.ChargeName.Trim();
        target.Occurance = string.IsNullOrWhiteSpace(charge.Occurance) ? "FirstTransaction" : charge.Occurance.Trim();
        target.ChargeFeeType = string.IsNullOrWhiteSpace(charge.ChargeFeeType) ? "Fixed" : charge.ChargeFeeType.Trim();
        target.ComponentType = string.IsNullOrWhiteSpace(charge.ComponentType) ? "Fixed" : charge.ComponentType.Trim();
        target.Value = string.IsNullOrWhiteSpace(charge.Value) ? "0" : charge.Value.Trim();
        target.SortOrder = sortOrder;
        target.UpdatedAt = DateTimeOffset.UtcNow;
    }

    private static string? NormalizeOptional(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
