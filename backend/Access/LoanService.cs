using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed class LoanService(EnterpriseDbContext db)
{
    public async Task<Loan> CreateAsync(Loan loan, CancellationToken cancellationToken)
    {
        if (loan.InstitutionId == Guid.Empty)
            throw new ArgumentException("Institution is required.");
        if (loan.ClientId == Guid.Empty)
            throw new ArgumentException("Client is required.");
        if (loan.PrincipalAmountMinor <= 0)
            throw new ArgumentException("Principal amount must be positive.");
        if (loan.TermMonths <= 0)
            throw new ArgumentException("Term must be positive.");

        loan.Id = Guid.NewGuid();
        loan.CreatedAt = DateTimeOffset.UtcNow;
        loan.UpdatedAt = DateTimeOffset.UtcNow;
        db.Loans.Add(loan);
        await db.SaveChangesAsync(cancellationToken);
        return loan;
    }

    public async Task<Loan?> GetByIdAsync(Guid institutionId, Guid loanId, CancellationToken cancellationToken)
    {
        return await db.Loans.FirstOrDefaultAsync(
            l => l.Id == loanId && l.InstitutionId == institutionId, cancellationToken);
    }

    public async Task<List<Loan>> ListAsync(Guid institutionId, Guid? clientId, string? status, CancellationToken cancellationToken)
    {
        var query = db.Loans.Where(l => l.InstitutionId == institutionId);
        if (clientId is { } c && c != Guid.Empty)
            query = query.Where(l => l.ClientId == c);
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(l => l.Status == status);
        return await query.OrderByDescending(l => l.CreatedAt).ToListAsync(cancellationToken);
    }

    public async Task<Loan> UpdateAsync(Loan loan, CancellationToken cancellationToken)
    {
        loan.UpdatedAt = DateTimeOffset.UtcNow;
        db.Loans.Update(loan);
        await db.SaveChangesAsync(cancellationToken);
        return loan;
    }
}
