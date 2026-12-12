using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Recalculates interest for remaining unpaid installments after a repayment
/// or prepayment, aligned with Fineract's LoanInterestRecalculationDetails.
/// Only active when the loan product has RecalculateInterestOnRepayment enabled.
/// </summary>
public sealed class LoanInterestRecalculationService(EnterpriseDbContext db)
{
    /// <summary>
    /// Recomputes interest for unpaid installments of a loan after a repayment.
    /// Reuses the approved schedule rate, value-date and monthly-rounding rules.
    /// Returns the remaining future interest minor units.
    /// </summary>
    public async Task<long> RecalculateAsync(
        Guid institutionId, Guid loanAccountId, DateOnly asOfDate, CancellationToken cancellationToken)
    {
        var loan = await db.LoanAccounts
            .AsNoTracking()
            .FirstOrDefaultAsync(l => l.Id == loanAccountId && l.InstitutionId == institutionId, cancellationToken);
        if (loan is null) throw new InvalidOperationException("Loan account not found.");
        if (!loan.RecalculateInterestOnRepayment) return 0;

        var installments = await db.LoanScheduleInstallments
            .Where(i => i.InstitutionId == institutionId && i.LoanAccountId == loanAccountId)
            .OrderBy(i => i.Sequence)
            .ToListAsync(cancellationToken);

        var totalInterest = LoanScheduleCalculator.RecalculateFutureInterest(loan, installments, asOfDate);

        // Update recalculation details
        var details = await db.LoanInterestRecalculationDetails
            .FirstOrDefaultAsync(d => d.InstitutionId == institutionId && d.LoanAccountId == loanAccountId, cancellationToken);
        if (details is null)
        {
            details = new LoanInterestRecalculationDetails
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                LoanAccountId = loanAccountId,
                IsEnabled = true,
            };
            db.LoanInterestRecalculationDetails.Add(details);
        }
        details.LastRecalculatedAt = DateTimeOffset.UtcNow;
        details.RecalculatedInterestMinorUnits = totalInterest;

        await db.SaveChangesAsync(cancellationToken);
        return totalInterest;
    }
}
