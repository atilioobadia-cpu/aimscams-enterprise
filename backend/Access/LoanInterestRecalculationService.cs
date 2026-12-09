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
    /// Uses reducing-balance: remaining principal / remaining installments.
    /// Returns the total recalculated interest minor units.
    /// </summary>
    public async Task<long> RecalculateAsync(Guid institutionId, Guid loanAccountId, CancellationToken cancellationToken)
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

        var unpaid = installments.Where(i => i.PrincipalPaidMinorUnits < i.PrincipalDueMinorUnits).ToList();
        if (unpaid.Count == 0) return 0;

        // Outstanding principal = sum of unpaid principal due - paid
        long outstandingPrincipal = unpaid.Sum(i => i.PrincipalDueMinorUnits - i.PrincipalPaidMinorUnits);
        if (outstandingPrincipal <= 0) return 0;

        // Simple reducing-balance: distribute interest proportionally to remaining principal
        // Interest per installment = outstandingPrincipal * rate / 100 / periods
        var monthlyRate = loan.InterestRate / 100m;
        if (loan.InterestRatePeriod?.ToLowerInvariant() == "year")
            monthlyRate = loan.InterestRate / 1200m;
        else if (loan.InterestRatePeriod?.ToLowerInvariant() == "month")
            monthlyRate = loan.InterestRate / 100m;

        long totalInterest = 0;
        var remainingPrincipal = outstandingPrincipal;
        foreach (var inst in unpaid)
        {
            var principalForPeriod = inst.PrincipalDueMinorUnits - inst.PrincipalPaidMinorUnits;
            var interestForPeriod = (long)Math.Round((double)(remainingPrincipal * monthlyRate / 100m));
            if (interestForPeriod < 0) interestForPeriod = 0;
            inst.InterestDueMinorUnits = interestForPeriod;
            totalInterest += interestForPeriod;
            remainingPrincipal -= principalForPeriod;
            if (remainingPrincipal < 0) remainingPrincipal = 0;
        }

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
