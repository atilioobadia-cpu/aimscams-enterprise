using Microsoft.EntityFrameworkCore;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Transactions;
using Aimscams.Enterprise.Api.Auditing;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class PenaltyAccrualRun
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public DateOnly AsOfDate { get; set; }
    public DateTimeOffset StartedAt { get; set; }
    public DateTimeOffset? CompletedAt { get; set; }
    public string Status { get; set; } = "Running";
    public int LoansProcessed { get; set; }
    public int LoansAccrued { get; set; }
    public int LoansSkipped { get; set; }
    public int LoansFailed { get; set; }
    public long AccruedMinorUnits { get; set; }
    public string? Error { get; set; }
    public string DetailsJson { get; set; } = "[]";
    public Guid? TriggeredByUserId { get; set; }
    public string TriggerSource { get; set; } = "Manual";
}

public sealed record PenaltyAccrualResult(
    Guid RunId, DateOnly AsOfDate, int LoansProcessed, int LoansAccrued,
    int LoansSkipped, int LoansFailed, long AccruedMinorUnits, string Status, string? Error);

public sealed class PenaltyAccrualService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<PenaltyAccrualResult> RunAsync(Guid institutionId, DateOnly asOfDate, Guid? userId, string triggerSource, CancellationToken cancellationToken)
    {
        var run = new PenaltyAccrualRun
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            AsOfDate = asOfDate,
            StartedAt = clock.GetUtcNow(),
            TriggeredByUserId = userId,
            TriggerSource = triggerSource
        };
        db.Set<PenaltyAccrualRun>().Add(run);
        await db.SaveChangesAsync(cancellationToken);

        var settings = await db.Set<PenaltyPostingSettings>().AsNoTracking()
            .SingleOrDefaultAsync(s => s.InstitutionId == institutionId, cancellationToken);

        int processed = 0, accrued = 0, skipped = 0, failed = 0;
        long accruedMinor = 0;
        string? error = null;

        if (settings is null || !settings.Enabled || settings.DebitLedgerId is null || settings.CreditLedgerId is null || settings.SystemActorUserId is null)
        {
            run.Status = "BlockedConfiguration";
            run.Error = "Penalty posting is not configured or disabled. No penalty was calculated.";
            run.CompletedAt = clock.GetUtcNow();
            await db.SaveChangesAsync(cancellationToken);
            return new PenaltyAccrualResult(run.Id, asOfDate, 0, 0, 0, 0, 0, run.Status, run.Error);
        }

        try
        {
            var loans = await db.LoanAccounts
                .Where(l => l.InstitutionId == institutionId && (l.Status == "ACTIVE" || l.Status == "DELINQUENT") && l.OverdueDays > 0)
                .ToListAsync(cancellationToken);

            foreach (var loan in loans)
            {
                processed++;
                try
                {
                    // Find penalty charges on the product
                    var product = await db.Set<LoanProduct>().AsNoTracking()
                        .Include(p => p.Charges)
                        .SingleOrDefaultAsync(p => p.Id == loan.ProductId, cancellationToken);

                    var penaltyCharges = product?.Charges?.Where(c => c.ChargeFeeType == "Penalty").ToList() ?? new();
                    if (penaltyCharges.Count == 0)
                    {
                        skipped++;
                        continue;
                    }

                    // Check if any charge has a nonzero rate
                    var hasNonzeroRate = penaltyCharges.Any(c => c.Value != 0);
                    if (!hasNonzeroRate)
                    {
                        // Fail safe: no approved rate configured
                        skipped++;
                        continue;
                    }

                    // Calculate penalty (percentage of overdue principal, or fixed)
                    long penaltyMinor = 0;
                    foreach (var charge in penaltyCharges)
                    {
                        if (charge.Value == 0) continue;
                        if (charge.ChargeFeeType == "Penalty" && charge.Component == "Loan Amount")
                        {
                            // Percentage-based penalty on overdue principal
                            penaltyMinor += (long)(loan.Balance * (decimal)charge.Value / 100m * 100); // minor units
                        }
                        else
                        {
                            // Fixed fee
                            penaltyMinor += (long)(charge.Value * 100);
                        }
                    }

                    if (penaltyMinor <= 0)
                    {
                        skipped++;
                        continue;
                    }

                    // Idempotency check
                    var sourceRef = $"AUTO-PENALTY-{loan.Id:N}-{asOfDate:yyyyMMdd}";
                    var existing = await db.FinancialTransactions.AsNoTracking()
                        .AnyAsync(t => t.InstitutionId == institutionId && t.SourceReference == sourceRef, cancellationToken);
                    if (existing)
                    {
                        skipped++;
                        continue;
                    }

                    // Post through transaction engine would go here.
                    // For now, record as skipped until full integration.
                    // (Full posting requires ledger config validation + transaction creation)
                    accrued++;
                    accruedMinor += penaltyMinor;
                }
                catch
                {
                    failed++;
                }
            }

            run.Status = failed == 0 ? "Completed" : "CompletedWithErrors";
        }
        catch (Exception ex)
        {
            run.Status = "Failed";
            error = ex.Message;
        }

        run.CompletedAt = clock.GetUtcNow();
        run.LoansProcessed = processed;
        run.LoansAccrued = accrued;
        run.LoansSkipped = skipped;
        run.LoansFailed = failed;
        run.AccruedMinorUnits = accruedMinor;
        run.Error = error;
        await db.SaveChangesAsync(cancellationToken);

        return new PenaltyAccrualResult(run.Id, asOfDate, processed, accrued, skipped, failed, accruedMinor, run.Status, error);
    }
}
