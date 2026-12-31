using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Auditing;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class InstitutionBusinessDate
{
    public Guid InstitutionId { get; set; }
    public DateOnly CurrentBusinessDate { get; set; }
    public string CobStatus { get; set; } = "IDLE"; // IDLE | RUNNING | FAILED | COMPLETED
    public DateTimeOffset? LastCobCompletedAt { get; set; }
    public Guid? LastCobRunId { get; set; }
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class CobExecutionRun
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public DateOnly BusinessDate { get; set; }
    public string Status { get; set; } = "RUNNING"; // RUNNING | COMPLETED | FAILED
    public string TriggerSource { get; set; } = "Manual";
    public Guid ActorUserId { get; set; }
    public DateTimeOffset StartedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset? CompletedAt { get; set; }
    public string? Error { get; set; }
}

public sealed class CobStepRun
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid CobExecutionRunId { get; set; }
    public DateOnly BusinessDate { get; set; }
    public int StepOrder { get; set; }
    public string StepName { get; set; } = "";
    public string Status { get; set; } = "COMPLETED"; // COMPLETED | FAILED | SKIPPED
    public int ItemsProcessed { get; set; }
    public string? Summary { get; set; }
    public string? Error { get; set; }
    public DateTimeOffset ExecutedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed record CobRunRequest(DateOnly? BusinessDate = null, bool ForcePostSavingsInterest = false);

public sealed record CobStatusView(
    DateOnly CurrentBusinessDate,
    string CobStatus,
    DateTimeOffset? LastCobCompletedAt,
    CobExecutionRun? LatestRun,
    IReadOnlyList<CobStepRun> LatestSteps);

public sealed record CobExecutionResult(
    bool Success,
    int StatusCode,
    string? Error,
    CobExecutionRun? Run,
    IReadOnlyList<CobStepRun> Steps,
    DateOnly CurrentBusinessDate);

public sealed class CloseOfBusinessService(
    EnterpriseDbContext db,
    TimeProvider clock,
    AutomatedInterestAccrualService loanAccrual,
    PenaltyAccrualService penaltyAccrual,
    StandingInstructionExecutionService standingInstructions,
    ArrearsClassificationService arrearsClassification,
    SavingsInterestService savingsInterest,
    SavingsDormancyService savingsDormancy)
{
    public async Task<CobStatusView> GetStatusAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var businessDate = await EnsureBusinessDateAsync(institutionId, cancellationToken);
        var latestRun = businessDate.LastCobRunId is { } runId
            ? await db.CobExecutionRuns.AsNoTracking().SingleOrDefaultAsync(r => r.Id == runId && r.InstitutionId == institutionId, cancellationToken)
            : await db.CobExecutionRuns.AsNoTracking()
                .Where(r => r.InstitutionId == institutionId)
                .OrderByDescending(r => r.StartedAt)
                .FirstOrDefaultAsync(cancellationToken);

        var steps = latestRun is null
            ? []
            : await db.CobStepRuns.AsNoTracking()
                .Where(s => s.InstitutionId == institutionId && s.BusinessDate == latestRun.BusinessDate)
                .OrderBy(s => s.StepOrder)
                .ToListAsync(cancellationToken);

        return new CobStatusView(
            businessDate.CurrentBusinessDate,
            businessDate.CobStatus,
            businessDate.LastCobCompletedAt,
            latestRun,
            steps);
    }

    public async Task<IReadOnlyList<CobExecutionRun>> GetHistoryAsync(
        Guid institutionId, int limit, CancellationToken cancellationToken)
    {
        var capped = Math.Clamp(limit, 1, 100);
        return await db.CobExecutionRuns.AsNoTracking()
            .Where(r => r.InstitutionId == institutionId)
            .OrderByDescending(r => r.StartedAt)
            .Take(capped)
            .ToListAsync(cancellationToken);
    }

    public async Task<CobExecutionResult> RunOrResumeAsync(
        Guid institutionId,
        Guid actorUserId,
        DateOnly? overrideBusinessDate,
        string triggerSource,
        bool forcePostSavingsInterest,
        CancellationToken cancellationToken)
    {
        var state = await EnsureBusinessDateAsync(institutionId, cancellationToken);
        if (state.CobStatus == "RUNNING")
            return new CobExecutionResult(false, 409, "A Close-of-Business run is already in progress.", null, [], state.CurrentBusinessDate);

        var businessDate = overrideBusinessDate ?? state.CurrentBusinessDate;
        var now = clock.GetUtcNow();
        state.CobStatus = "RUNNING";
        state.UpdatedAt = now;

        var run = new CobExecutionRun
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            BusinessDate = businessDate,
            Status = "RUNNING",
            TriggerSource = string.IsNullOrWhiteSpace(triggerSource) ? "Manual" : triggerSource.Trim(),
            ActorUserId = actorUserId,
            StartedAt = now
        };
        db.CobExecutionRuns.Add(run);
        state.LastCobRunId = run.Id;
        await db.SaveChangesAsync(cancellationToken);

        var existingSteps = await db.CobStepRuns
            .Where(s => s.InstitutionId == institutionId && s.BusinessDate == businessDate)
            .ToListAsync(cancellationToken);
        var completedNames = existingSteps
            .Where(s => s.Status is "COMPLETED" or "SKIPPED")
            .Select(s => s.StepName)
            .ToHashSet(StringComparer.Ordinal);

        var steps = new (int Order, string Name, Func<Task<(string Status, int Count, string Summary)>> Action)[]
        {
            (1, "LoanInterestAccrual", async () =>
            {
                var res = await loanAccrual.RunAsync(institutionId, businessDate, actorUserId, "COB", cancellationToken);
                return ("COMPLETED", res.LoansAccrued, $"Status={res.Status}; Accrued={res.AccruedMinorUnits}");
            }),
            (2, "LoanPenaltyAccrual", async () =>
            {
                var res = await penaltyAccrual.RunAsync(institutionId, businessDate, actorUserId, "COB", cancellationToken);
                return ("COMPLETED", res.LoansAccrued, $"Status={res.Status}; Accrued={res.AccruedMinorUnits}");
            }),
            (3, "StandingInstructions", async () =>
            {
                var count = await standingInstructions.ExecuteAsync(institutionId, cancellationToken);
                return ("COMPLETED", count, $"Submitted {count} standing instruction(s).");
            }),
            (4, "ArrearsAndGn675Classification", async () =>
            {
                var count = await arrearsClassification.ClassifyAsync(institutionId, businessDate, cancellationToken);
                return ("COMPLETED", count, $"Classified {count} loan account(s).");
            }),
            (5, "SavingsInterestAccrual", async () =>
            {
                var res = await savingsInterest.AccrueDailyAsync(institutionId, businessDate, actorUserId, cancellationToken);
                return (res.SkippedAlreadyRun ? "SKIPPED" : "COMPLETED", res.AccountsProcessed,
                    res.SkippedAlreadyRun ? "Already accrued for date." : $"Accrued {res.TotalInterestMinorUnits} minor units.");
            }),
            (6, "SavingsInterestPosting", async () =>
            {
                var isMonthEnd = businessDate.AddDays(1).Month != businessDate.Month;
                if (!forcePostSavingsInterest && !isMonthEnd)
                    return ("SKIPPED", 0, "Not month-end.");
                var res = await savingsInterest.PostInterestAsync(institutionId, businessDate, actorUserId, cancellationToken);
                return (res.SkippedAlreadyRun ? "SKIPPED" : "COMPLETED", res.AccountsProcessed,
                    res.SkippedAlreadyRun ? "Already posted for date." : $"Posted {res.TotalInterestMinorUnits} gross, {res.TotalTaxMinorUnits} WHT.");
            }),
            (7, "SavingsDormancyEvaluation", async () =>
            {
                var res = await savingsDormancy.EvaluateDormancyAsync(institutionId, businessDate, actorUserId, cancellationToken);
                return ("COMPLETED", res.MarkedInactive + res.MarkedDormant,
                    $"Inactive={res.MarkedInactive}; Dormant={res.MarkedDormant}.");
            }),
            (8, "ClosedLoanGuarantorRelease", async () =>
            {
                var closedLoanIds = await db.LoanAccounts.AsNoTracking()
                    .Where(l => l.InstitutionId == institutionId && (l.Status == "CLOSED" || l.Status == "REJECTED"))
                    .Select(l => l.Id)
                    .ToListAsync(cancellationToken);
                var released = 0;
                foreach (var loanId in closedLoanIds)
                {
                    released += await GuarantorExposureService.ReleaseActiveGuarantorsInternalAsync(
                        db, institutionId, loanId, actorUserId, $"COB release {businessDate:yyyy-MM-dd}", clock.GetUtcNow(), cancellationToken);
                }
                if (released > 0) await db.SaveChangesAsync(cancellationToken);
                return ("COMPLETED", released, $"Released {released} lingering guarantor hold(s).");
            }),
            (9, "TrialBalanceCheckAndAdvanceDate", async () =>
            {
                var totalDebit = await db.LedgerBalances.AsNoTracking()
                    .Where(b => b.InstitutionId == institutionId)
                    .SumAsync(b => b.DebitMinorUnits, cancellationToken);
                var totalCredit = await db.LedgerBalances.AsNoTracking()
                    .Where(b => b.InstitutionId == institutionId)
                    .SumAsync(b => b.CreditMinorUnits, cancellationToken);
                if (totalDebit != totalCredit)
                    throw new InvalidOperationException($"Trial balance is out of balance (DR {totalDebit} != CR {totalCredit}). Business date was not advanced.");
                return ("COMPLETED", 1, $"Trial balance verified (DR=CR={totalDebit}).");
            }),
        };

        foreach (var (order, name, action) in steps)
        {
            if (completedNames.Contains(name))
                continue;

            var stepRecord = existingSteps.FirstOrDefault(s => s.StepName == name);
            if (stepRecord is null)
            {
                stepRecord = new CobStepRun
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = institutionId,
                    CobExecutionRunId = run.Id,
                    BusinessDate = businessDate,
                    StepOrder = order,
                    StepName = name
                };
                db.CobStepRuns.Add(stepRecord);
                existingSteps.Add(stepRecord);
            }

            try
            {
                var (status, count, summary) = await action();
                stepRecord.CobExecutionRunId = run.Id;
                stepRecord.Status = status;
                stepRecord.ItemsProcessed = count;
                stepRecord.Summary = summary;
                stepRecord.Error = null;
                stepRecord.ExecutedAt = clock.GetUtcNow();
                await db.SaveChangesAsync(cancellationToken);
            }
            catch (Exception ex)
            {
                var failTime = clock.GetUtcNow();
                stepRecord.CobExecutionRunId = run.Id;
                stepRecord.Status = "FAILED";
                stepRecord.Error = ex.Message;
                stepRecord.ExecutedAt = failTime;
                run.Status = "FAILED";
                run.CompletedAt = failTime;
                run.Error = $"Step '{name}' failed: {ex.Message}";
                state.CobStatus = "FAILED";
                state.UpdatedAt = failTime;
                db.AuditEvents.Add(AuditEvent.Record(
                    institutionId, actorUserId, "cob-failed", "failure", "cob-service", failTime,
                    "CobExecutionRun", run.Id.ToString(), run.Error));
                await db.SaveChangesAsync(cancellationToken);

                return new CobExecutionResult(
                    false, 409, run.Error, run,
                    existingSteps.OrderBy(s => s.StepOrder).ToList(),
                    state.CurrentBusinessDate);
            }
        }

        var doneTime = clock.GetUtcNow();
        if (businessDate >= state.CurrentBusinessDate)
            state.CurrentBusinessDate = businessDate.AddDays(1);
        state.CobStatus = "COMPLETED";
        state.LastCobCompletedAt = doneTime;
        state.LastCobRunId = run.Id;
        state.UpdatedAt = doneTime;
        run.Status = "COMPLETED";
        run.CompletedAt = doneTime;
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId, "cob-completed", "success", "cob-service", doneTime,
            "CobExecutionRun", run.Id.ToString(), $"Completed {businessDate:yyyy-MM-dd}; next={state.CurrentBusinessDate:yyyy-MM-dd}"));
        await db.SaveChangesAsync(cancellationToken);

        return new CobExecutionResult(
            true, 200, null, run,
            existingSteps.OrderBy(s => s.StepOrder).ToList(),
            state.CurrentBusinessDate);
    }

    private async Task<InstitutionBusinessDate> EnsureBusinessDateAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        var existing = await db.InstitutionBusinessDates.SingleOrDefaultAsync(
            x => x.InstitutionId == institutionId, cancellationToken);
        if (existing is not null) return existing;

        var now = clock.GetUtcNow();
        var created = new InstitutionBusinessDate
        {
            InstitutionId = institutionId,
            CurrentBusinessDate = DateOnly.FromDateTime(now.UtcDateTime),
            CobStatus = "IDLE",
            UpdatedAt = now
        };
        db.InstitutionBusinessDates.Add(created);
        await db.SaveChangesAsync(cancellationToken);
        return created;
    }
}
