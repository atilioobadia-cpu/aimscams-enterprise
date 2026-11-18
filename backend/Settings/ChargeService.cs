using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Settings;

public sealed class ChargeService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<LoanProductCharge>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.LoanProductCharges
            .AsNoTracking()
            .Include(c => c.LoanProduct)
            .Where(c => c.LoanProduct != null && c.LoanProduct.InstitutionId == institutionId)
            .OrderBy(c => c.ChargeName)
            .ToListAsync(cancellationToken);
    }

    public async Task<LoanProductCharge?> GetByIdAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        return await db.LoanProductCharges
            .AsNoTracking()
            .Include(c => c.LoanProduct)
            .FirstOrDefaultAsync(c => c.Id == id && c.LoanProduct != null && c.LoanProduct.InstitutionId == institutionId, cancellationToken);
    }

    public async Task<LoanProductCharge> CreateAsync(Guid institutionId, Guid loanProductId, LoanProductCharge input, CancellationToken cancellationToken)
    {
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
        var existing = await db.LoanProductCharges
            .Include(c => c.LoanProduct)
            .Where(c => c.Id == id && c.LoanProduct != null && c.LoanProduct.InstitutionId == institutionId)
            .FirstOrDefaultAsync(cancellationToken);
        if (existing is null) throw new InvalidOperationException("Charge not found.");

        existing.ChargeName = input.ChargeName;
        existing.ChargeFeeType = input.ChargeFeeType;
        existing.Component = input.Component;
        existing.Value = input.Value;
        existing.PaymentMode = input.PaymentMode;
        existing.PaymentUponLoanRepayment = input.PaymentUponLoanRepayment;
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task DeleteAsync(Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        var existing = await db.LoanProductCharges
            .Include(c => c.LoanProduct)
            .Where(c => c.Id == id && c.LoanProduct != null && c.LoanProduct.InstitutionId == institutionId)
            .FirstOrDefaultAsync(cancellationToken);
        if (existing is null) throw new InvalidOperationException("Charge not found.");
        db.LoanProductCharges.Remove(existing);
        await db.SaveChangesAsync(cancellationToken);
    }
}
