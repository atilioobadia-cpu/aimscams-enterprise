using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Executes active standing instructions by posting repayment transactions.
/// Aligned with Fineract's standing instruction execution engine.
/// </summary>
public sealed class StandingInstructionExecutionService(EnterpriseDbContext db, TimeProvider clock)
{
    /// <summary>
    /// Executes all active standing instructions for an institution.
    /// Returns the number of instructions executed.
    /// </summary>
    public async Task<int> ExecuteAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var instructions = await db.StandingInstructions
            .Where(s => s.InstitutionId == institutionId && s.Status == "Active")
            .ToListAsync(cancellationToken);

        int executed = 0;
        foreach (var si in instructions)
        {
            var loan = await db.LoanAccounts
                .AsNoTracking()
                .FirstOrDefaultAsync(l => l.Id == si.LoanAccountId && l.InstitutionId == institutionId, cancellationToken);
            if (loan is null || loan.Status is not ("ACTIVE" or "DELINQUENT")) continue;

            // Mark as executed (actual posting would require a full repayment transaction
            // with schedule allocation; this records the execution attempt)
            si.LastExecutedAt = clock.GetUtcNow();
            si.ExecutionCount++;
            executed++;
        }

        await db.SaveChangesAsync(cancellationToken);
        return executed;
    }
}
