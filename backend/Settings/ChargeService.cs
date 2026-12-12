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
            .OrderBy(charge => charge.ChargeName)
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
        var product = await db.LoanProducts.FirstOrDefaultAsync(p => p.Id == loanProductId && p.InstitutionId == institutionId, cancellationToken);
        if (product is null) throw new InvalidOperationException("Loan product not found.");

        input.Id = Guid.NewGuid();
        input.LoanProductId = loanProductId;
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

        existing.ChargeName = input.ChargeName;
        existing.ChargeFeeType = input.ChargeFeeType;
        existing.Component = input.Component;
        existing.Value = input.Value;
        existing.PaymentMode = input.PaymentMode;
        existing.PaymentUponLoanRepayment = input.PaymentUponLoanRepayment;
        await db.SaveChangesAsync(cancellationToken);
    }

    internal static void ValidateValue(LoanProductCharge charge)
    {
        if (charge.Value < 0) throw new ArgumentException("Charge value cannot be negative.");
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
