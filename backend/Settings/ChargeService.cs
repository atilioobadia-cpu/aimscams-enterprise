using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Settings;

public sealed class ChargeService(EnterpriseDbContext db)
{
    // Do not include LoanProduct when returning charges. EF relationship fix-up can
    // populate LoanProduct.Charges, which creates a JSON reference cycle and closes
    // the response connection. Scope by product id instead; the UI does not need
    // the parent product on a charge row.
    private IQueryable<LoanProductCharge> ScopedCharges(Guid institutionId)
    {
        var productIds = db.LoanProducts
            .Where(product => product.InstitutionId == institutionId)
            .Select(product => product.Id);
        return db.LoanProductCharges.Where(charge => productIds.Contains(charge.LoanProductId));
    }

    public async Task<IReadOnlyList<LoanProductCharge>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await ScopedCharges(institutionId)
            .AsNoTracking()
            .OrderBy(charge => charge.AccountNumber)
            .ThenBy(charge => charge.ChargeName)
            .ToListAsync(cancellationToken);
    }

    public async Task<LoanProductCharge?> GetByIdAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        return await ScopedCharges(institutionId)
            .AsNoTracking()
            .FirstOrDefaultAsync(charge => charge.Id == id, cancellationToken);
    }

    public async Task<LoanProductCharge> CreateAsync(Guid institutionId, Guid loanProductId, LoanProductCharge input, CancellationToken cancellationToken)
    {
        ValidateValue(input);
        await ValidateIncomeLedgerAsync(institutionId, input.IncomeLedgerId, cancellationToken);
        var product = await db.LoanProducts.FirstOrDefaultAsync(p => p.Id == loanProductId && p.InstitutionId == institutionId, cancellationToken);
        if (product is null) throw new InvalidOperationException("Loan product not found.");
        ValidateManagementFeeConflict(product, input);
        await ValidateRepaymentChargeLedgerAsync(institutionId, loanProductId, input, null, cancellationToken);

        input.Id = Guid.NewGuid();
        input.LoanProductId = loanProductId;
        input.AccountNumber = await new NumberSequenceService(db).NextProductChargeAccountNumberAsync(institutionId, null, cancellationToken);
        db.LoanProductCharges.Add(input);
        await db.SaveChangesAsync(cancellationToken);
        return input;
    }

    public async Task UpdateAsync(Guid institutionId, Guid id, LoanProductCharge input, CancellationToken cancellationToken)
    {
        var existing = await ScopedCharges(institutionId)
            .FirstOrDefaultAsync(charge => charge.Id == id, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Charge not found.");
        ValidateValue(input);
        await ValidateIncomeLedgerAsync(institutionId, input.IncomeLedgerId, cancellationToken);
        var product = await db.LoanProducts.AsNoTracking()
            .FirstOrDefaultAsync(item => item.Id == existing.LoanProductId && item.InstitutionId == institutionId, cancellationToken);
        if (product is null) throw new InvalidOperationException("Loan product not found.");
        ValidateManagementFeeConflict(product, input);
        await ValidateRepaymentChargeLedgerAsync(institutionId, existing.LoanProductId, input, existing.Id, cancellationToken);

        existing.ChargeName = input.ChargeName;
        if (string.IsNullOrWhiteSpace(existing.AccountNumber))
            existing.AccountNumber = await new NumberSequenceService(db).NextProductChargeAccountNumberAsync(institutionId, null, cancellationToken);
        existing.ChargeFeeType = input.ChargeFeeType;
        existing.Component = input.Component;
        existing.Value = input.Value;
        existing.PaymentMode = input.PaymentMode;
        existing.PaymentUponLoanRepayment = input.PaymentUponLoanRepayment;
        existing.IncomeLedgerId = input.IncomeLedgerId;
        await db.SaveChangesAsync(cancellationToken);
    }

    private static void ValidateManagementFeeConflict(LoanProduct product, LoanProductCharge charge)
    {
        if (product.ManagementFeeRatePercent is not null &&
            string.Equals(charge.ChargeName.Trim(), "LOAN MANAGEMENT FEE", StringComparison.OrdinalIgnoreCase))
            throw new ArgumentException("This product already has management fee terms. Clear those terms before configuring a Loan Management Fee charge.");
    }

    private async Task ValidateRepaymentChargeLedgerAsync(
        Guid institutionId, Guid loanProductId, LoanProductCharge candidate, Guid? excludedChargeId,
        CancellationToken cancellationToken)
    {
        if (!string.Equals(candidate.PaymentMode, "Payment Upon Loan Repayment", StringComparison.OrdinalIgnoreCase))
            return;
        var conflict = await ScopedCharges(institutionId).AnyAsync(charge =>
            charge.LoanProductId == loanProductId &&
            (excludedChargeId == null || charge.Id != excludedChargeId) &&
            string.Equals(charge.PaymentMode, "Payment Upon Loan Repayment", StringComparison.OrdinalIgnoreCase) &&
            charge.IncomeLedgerId != candidate.IncomeLedgerId, cancellationToken);
        if (conflict)
            throw new ArgumentException("Repayment-time charges must share one approved income ledger until the installment schedule stores charge-level allocations.");
    }

    internal static void ValidateValue(LoanProductCharge charge)
    {
        if (charge.Value < 0) throw new ArgumentException("Charge value cannot be negative.");
        if (string.IsNullOrWhiteSpace(charge.ChargeName) || string.IsNullOrWhiteSpace(charge.ChargeFeeType))
            throw new ArgumentException("Charge name and fee type are required.");
    }

    private async Task ValidateIncomeLedgerAsync(Guid institutionId, Guid? ledgerId, CancellationToken cancellationToken)
    {
        if (ledgerId is null) throw new ArgumentException("Select an active income ledger for this charge.");
        var incomeGroups = CoaGroupTypes.For(CoaAccountClass.Income);
        var valid = await (from ledger in db.CoaLedgers.AsNoTracking()
                           join accountGroup in db.CoaGroups.AsNoTracking() on ledger.GroupId equals accountGroup.Id
                           where ledger.Id == ledgerId && ledger.InstitutionId == institutionId && ledger.IsActive &&
                               accountGroup.InstitutionId == institutionId && accountGroup.IsActive && incomeGroups.Contains(accountGroup.GroupType)
                           select ledger.Id).AnyAsync(cancellationToken);
        if (!valid) throw new ArgumentException("The charge ledger must be an active income ledger in this institution.");
    }

    public async Task DeleteAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        var existing = await ScopedCharges(institutionId)
            .FirstOrDefaultAsync(charge => charge.Id == id, cancellationToken);
        if (existing is null) throw new InvalidOperationException("Charge not found.");
        db.LoanProductCharges.Remove(existing);
        await db.SaveChangesAsync(cancellationToken);
    }
}
