using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Transactions;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class InterestAccrualJobRun
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public DateOnly AsOfDate { get; set; }
    public DateTimeOffset StartedAt { get; set; }
    public DateTimeOffset? CompletedAt { get; set; }
    public string Status { get; set; } = "Running"; // Running/Completed/CompletedWithErrors/BlockedConfiguration/Failed
    public int LoansProcessed { get; set; }
    public int LoansAccrued { get; set; }
    public int LoansSkipped { get; set; }
    public int LoansFailed { get; set; }
    public long AccruedMinorUnits { get; set; }
    public string? Error { get; set; }
    public string DetailsJson { get; set; } = "[]";
    public Guid? TriggeredByUserId { get; set; }
    public string TriggerSource { get; set; } = "Manual"; // Manual/Scheduled
}

public sealed record InterestAccrualRunResult(
    Guid RunId,
    DateOnly AsOfDate,
    int LoansProcessed,
    int LoansAccrued,
    int LoansSkipped,
    int LoansFailed,
    long AccruedMinorUnits,
    string Status,
    string? Error);

/// <summary>Per-loan outcome persisted on the run so failures are recoverable and auditable.</summary>
public sealed record InterestAccrualLoanOutcome(
    Guid LoanAccountId,
    string Status, // Posted/AlreadyPosted/Skipped/Failed
    long AccruedMinorUnits,
    Guid? TransactionId,
    Guid? JournalEntryId,
    string? Reason);

/// <summary>
/// Automated interest accrual. When institution-level posting configuration is
/// present and valid, each eligible loan's subledger increase and its balanced
/// general-ledger journal are written in the same unit of work. When the
/// configuration is absent or invalid the run fails closed: no subledger or
/// ledger value is changed, and the run is recorded as BlockedConfiguration.
/// </summary>
public sealed class AutomatedInterestAccrualService(EnterpriseDbContext db, TimeProvider clock)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<InterestAccrualRunResult> RunAsync(
        Guid institutionId, DateOnly asOfDate, Guid? userId, string triggerSource, CancellationToken cancellationToken)
    {
        var run = new InterestAccrualJobRun
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            AsOfDate = asOfDate,
            StartedAt = clock.GetUtcNow(),
            TriggeredByUserId = userId,
            TriggerSource = triggerSource
        };
        db.Add(run);
        await db.SaveChangesAsync(cancellationToken);

        var settings = await db.AccrualPostingSettings.AsNoTracking()
            .SingleOrDefaultAsync(item => item.InstitutionId == institutionId, cancellationToken);
        var configurationError = await ValidateConfigurationAsync(institutionId, asOfDate, settings, cancellationToken);
        if (configurationError is not null)
        {
            run.Status = "BlockedConfiguration";
            run.Error = Truncate(configurationError, 1024);
            run.CompletedAt = clock.GetUtcNow();
            run.DetailsJson = "[]";
            await db.SaveChangesAsync(cancellationToken);
            return new InterestAccrualRunResult(run.Id, asOfDate, 0, 0, 0, 0, 0, run.Status, run.Error);
        }

        var outcomes = new List<InterestAccrualLoanOutcome>();
        int processed = 0, accrued = 0, skipped = 0, failed = 0;
        long accruedMinorUnits = 0;
        string? error = null;
        try
        {
            var loans = await db.LoanAccounts
                .Where(loan => loan.InstitutionId == institutionId &&
                    (loan.Status == "ACTIVE" || loan.Status == "DELINQUENT"))
                .ToListAsync(cancellationToken);

            foreach (var loan in loans)
            {
                processed++;
                var trackedBefore = db.ChangeTracker.Entries().Select(entry => entry.Entity)
                    .ToHashSet(ReferenceEqualityComparer.Instance);
                try
                {
                    var outcome = await AccrueLoanAsync(institutionId, loan, asOfDate, settings!, run.Id, cancellationToken);
                    outcomes.Add(outcome);
                    switch (outcome.Status)
                    {
                        case "Posted":
                            accrued++;
                            accruedMinorUnits = checked(accruedMinorUnits + outcome.AccruedMinorUnits);
                            break;
                        case "Failed":
                            failed++;
                            break;
                        default:
                            skipped++;
                            break;
                    }
                }
                catch (DbUpdateConcurrencyException)
                {
                    await RecoverFailedLoanAsync(loan, trackedBefore, run, cancellationToken);
                    failed++;
                    outcomes.Add(new InterestAccrualLoanOutcome(
                        loan.Id, "Failed", 0, null, null, "The loan changed while accruing; the run will retry."));
                }
                catch (DbUpdateException exception)
                {
                    await RecoverFailedLoanAsync(loan, trackedBefore, run, cancellationToken);
                    failed++;
                    outcomes.Add(new InterestAccrualLoanOutcome(
                        loan.Id, "Failed", 0, null, null, $"The accrual could not be persisted: {RootMessage(exception)}"));
                }
                catch (Exception exception)
                {
                    await RecoverFailedLoanAsync(loan, trackedBefore, run, cancellationToken);
                    failed++;
                    outcomes.Add(new InterestAccrualLoanOutcome(
                        loan.Id, "Failed", 0, null, null, RootMessage(exception)));
                }
            }
            run.Status = failed == 0 ? "Completed" : "CompletedWithErrors";
        }
        catch (Exception exception)
        {
            run.Status = "Failed";
            error = exception.Message;
        }

        run.CompletedAt = clock.GetUtcNow();
        run.LoansProcessed = processed;
        run.LoansAccrued = accrued;
        run.LoansSkipped = skipped;
        run.LoansFailed = failed;
        run.AccruedMinorUnits = accruedMinorUnits;
        run.Error = Truncate(error, 1024);
        run.DetailsJson = JsonSerializer.Serialize(outcomes, JsonOptions);
        await db.SaveChangesAsync(cancellationToken);

        return new InterestAccrualRunResult(
            run.Id, asOfDate, processed, accrued, skipped, failed, accruedMinorUnits, run.Status, error);
    }

    public async Task<IReadOnlyList<InterestAccrualJobRun>> GetHistoryAsync(
        Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.InterestAccrualJobRuns.AsNoTracking()
            .Where(run => run.InstitutionId == institutionId)
            .OrderByDescending(run => run.StartedAt)
            .Take(50)
            .ToListAsync(cancellationToken);
    }

    private async Task<InterestAccrualLoanOutcome> AccrueLoanAsync(
        Guid institutionId, Access.LoanAccount loan, DateOnly asOfDate,
        AccrualPostingSettings settings, Guid runId, CancellationToken cancellationToken)
    {
        if (loan.NonAccrualSince is not null)
            return Skip(loan.Id, "The loan is in non-accrual status.");
        if (!string.Equals(loan.AccrualInterestCalculationTerm, "On Due Date", StringComparison.OrdinalIgnoreCase))
            return Skip(loan.Id, "The product does not use the saved On Due Date accrual term.");

        var schedules = await db.LoanScheduleInstallments.AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && item.LoanAccountId == loan.Id &&
                item.DueDate <= asOfDate)
            .ToListAsync(cancellationToken);
        if (schedules.Count == 0)
            return Skip(loan.Id, "No scheduled interest is due by the accrual date.");

        var scheduledUnpaid = schedules.Sum(item => item.InterestDueMinorUnits - item.InterestPaidMinorUnits);
        var expected = scheduledUnpaid - loan.AccruedInterestMinorUnits - loan.SuspendedInterestMinorUnits;
        if (expected <= 0)
            return Skip(loan.Id, "No newly due, unpaid scheduled interest remains to accrue.");

        var sourceReference = $"AUTO-ACCRUAL-{loan.Id:N}-{asOfDate:yyyyMMdd}";
        var existing = await db.FinancialTransactions.AsNoTracking().SingleOrDefaultAsync(
            item => item.InstitutionId == institutionId && item.SourceReference == sourceReference,
            cancellationToken);
        if (existing is not null)
        {
            return existing.Status == TransactionStatus.Posted
                ? new InterestAccrualLoanOutcome(
                    loan.Id, "AlreadyPosted", 0, existing.Id, null,
                    "A posted automated accrual already exists for this loan and date.")
                : Skip(loan.Id, "A non-posted automated accrual already exists for this loan and date.");
        }

        if (loan.InterestIncomeLedgerId is not { } creditLedgerId)
            return Skip(loan.Id, "The loan has no saved product interest income ledger mapping.");

        var debitLedgerId = settings.DebitLedgerId!.Value;
        var ledgers = await db.CoaLedgers.AsNoTracking()
            .Where(ledger => ledger.InstitutionId == institutionId &&
                (ledger.Id == debitLedgerId || ledger.Id == creditLedgerId))
            .ToDictionaryAsync(ledger => ledger.Id, cancellationToken);
        if (ledgers.Count != 2 || !LoanInterestIncomeLedgerContract.IsApprovedCode(ledgers[creditLedgerId].Code))
            return Skip(loan.Id, "The loan interest income ledger is no longer an active approved account (COA 4001-4005).");
        var creditError = await ValidateLedgerAsync(institutionId, creditLedgerId, CoaAccountClass.Income, "interest income", cancellationToken);
        if (creditError is not null) return Skip(loan.Id, creditError);

        var now = clock.GetUtcNow();
        var actorId = settings.SystemActorUserId!.Value;
        var lines = new[]
        {
            new PostingLineInput(debitLedgerId, expected, 0, "InterestReceivable"),
            new PostingLineInput(creditLedgerId, 0, expected, "Interest")
        };

        await using var unitOfWork = db.Database.IsRelational()
            ? await db.Database.BeginTransactionAsync(cancellationToken)
            : null;

        var sequences = new NumberSequenceService(db);
        var txNumber = await sequences.NextTransactionNumberAsync(institutionId, cancellationToken);
        var journalNumber = await sequences.NextJournalNumberAsync(institutionId, cancellationToken);
        var transaction = new FinancialTransaction
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            BranchId = loan.BranchId,
            Number = txNumber,
            Type = "Loan Interest Accrual",
            Category = "Automated Accrual",
            Status = TransactionStatus.Posted,
            AmountMinorUnits = expected,
            LoanAccountId = loan.Id,
            LoanOperation = "ACCRUE_INTEREST",
            LoanInterestMinorUnits = expected,
            Currency = settings.Currency,
            Reference = $"Automated interest accrual {asOfDate:yyyy-MM-dd}",
            Narration = "Automated interest accrual posted from scheduled interest.",
            Channel = TransactionChannelResolver.Automated,
            ValueDate = asOfDate,
            SourceReference = sourceReference,
            IdempotencyKey = sourceReference,
            RequestFingerprint = Fingerprint(sourceReference, expected),
            LinesJson = JsonSerializer.Serialize(lines, JsonOptions),
            MakerUserId = actorId,
            CheckerUserId = actorId,
            PostedAt = now,
            CreatedAt = now,
            UpdatedAt = now
        };
        db.FinancialTransactions.Add(transaction);

        var journal = new JournalEntry
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            TransactionId = transaction.Id,
            Number = journalNumber,
            PostingDate = DateOnly.FromDateTime(now.UtcDateTime),
            ValueDate = asOfDate,
            Currency = settings.Currency,
            TotalDebitMinorUnits = expected,
            TotalCreditMinorUnits = expected,
            ActorUserId = actorId,
            CreatedAt = now
        };
        db.JournalEntries.Add(journal);

        var index = 1;
        foreach (var line in lines)
        {
            var ledger = ledgers[line.LedgerId];
            db.JournalLines.Add(new JournalLine
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                JournalEntryId = journal.Id,
                LedgerId = line.LedgerId,
                LedgerCode = ledger.Code,
                LedgerName = ledger.Name,
                LineNo = index++,
                DebitMinorUnits = line.DebitMinorUnits,
                CreditMinorUnits = line.CreditMinorUnits,
                Component = line.Component,
                Memo = transaction.Reference
            });

            var balance = await db.LedgerBalances.SingleOrDefaultAsync(
                item => item.InstitutionId == institutionId && item.LedgerId == line.LedgerId, cancellationToken);
            if (balance is null)
            {
                balance = new LedgerBalance { InstitutionId = institutionId, LedgerId = line.LedgerId };
                db.LedgerBalances.Add(balance);
            }
            balance.DebitMinorUnits = checked(balance.DebitMinorUnits + line.DebitMinorUnits);
            balance.CreditMinorUnits = checked(balance.CreditMinorUnits + line.CreditMinorUnits);
            balance.UpdatedAt = now;
        }

        loan.AccruedInterestMinorUnits = checked(loan.AccruedInterestMinorUnits + expected);
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorId, "interest-accrual-posted", "success", "accrual-scheduler", now,
            "InterestAccrualJobRun", runId.ToString(), sourceReference));

        await db.SaveChangesAsync(cancellationToken);
        if (unitOfWork is not null) await unitOfWork.CommitAsync(cancellationToken);

        return new InterestAccrualLoanOutcome(
            loan.Id, "Posted", expected, transaction.Id, journal.Id, null);
    }

    /// <summary>
    /// After a failed save for one loan, remove the half-built graph so the retry
    /// for the next loan starts clean, and restore the in-memory subledger value.
    /// The database itself is unchanged because the per-loan unit of work was not
    /// committed.
    /// </summary>
    private Task RecoverFailedLoanAsync(
        Access.LoanAccount loan, HashSet<object> trackedBefore, InterestAccrualJobRun run,
        CancellationToken cancellationToken)
    {
        foreach (var entry in db.ChangeTracker.Entries().ToList())
        {
            if (ReferenceEquals(entry.Entity, run) || trackedBefore.Contains(entry.Entity)) continue;
            entry.State = EntityState.Detached;
        }

        var loanEntry = db.Entry(loan);
        if (loanEntry.State == EntityState.Modified)
        {
            var accrued = loanEntry.Property(nameof(Access.LoanAccount.AccruedInterestMinorUnits));
            if (accrued.OriginalValue is long original)
            {
                loan.AccruedInterestMinorUnits = original;
                accrued.IsModified = false;
            }
        }
        return Task.CompletedTask;
    }

    private async Task<string?> ValidateConfigurationAsync(
        Guid institutionId, DateOnly asOfDate, AccrualPostingSettings? settings, CancellationToken cancellationToken)
    {
        if (settings is null)
            return "Automated accrual posting is not configured for this institution; no subledger or ledger value was changed.";
        if (!settings.Enabled)
            return "Automated accrual posting is disabled for this institution; no subledger or ledger value was changed.";
        if (settings.DebitLedgerId is null)
            return "The automated accrual debit ledger is not selected; no value was changed.";
        if (settings.SystemActorUserId is null)
            return "The automated accrual service identity is not selected; no value was changed.";
        if (string.IsNullOrWhiteSpace(settings.Currency))
            return "The automated accrual currency is not configured; no value was changed.";
        if (settings.EffectiveFrom is { } effectiveFrom && asOfDate < effectiveFrom)
            return $"Automated accrual posting is not effective until {effectiveFrom:yyyy-MM-dd}; no value was changed.";

        var ledgerError = await ValidateLedgerAsync(
            institutionId, settings.DebitLedgerId.Value, CoaAccountClass.Asset, "debit", cancellationToken);
        if (ledgerError is not null) return ledgerError;

        var actorExists = await db.Users.AnyAsync(
            user => user.Id == settings.SystemActorUserId.Value && user.InstitutionId == institutionId,
            cancellationToken);
        return actorExists
            ? null
            : "The automated accrual service identity does not exist in this institution; no value was changed.";
    }

    private async Task<string?> ValidateLedgerAsync(
        Guid institutionId, Guid ledgerId, CoaAccountClass expectedClass, string label, CancellationToken cancellationToken)
    {
        var acceptedGroupTypes = CoaGroupTypes.For(expectedClass);
        var match = await (from ledger in db.CoaLedgers.AsNoTracking()
                           join ledgerGroup in db.CoaGroups.AsNoTracking() on ledger.GroupId equals ledgerGroup.Id
                           where ledger.Id == ledgerId && ledger.InstitutionId == institutionId &&
                                 ledger.IsActive && ledgerGroup.InstitutionId == institutionId && ledgerGroup.IsActive &&
                                 acceptedGroupTypes.Contains(ledgerGroup.GroupType)
                           select ledger.Id).AnyAsync(cancellationToken);
        return match
            ? null
            : $"The automated accrual {label} ledger is not an active {expectedClass.ToString().ToLowerInvariant()} ledger; no value was changed.";
    }

    private static InterestAccrualLoanOutcome Skip(Guid loanId, string reason) =>
        new(loanId, "Skipped", 0, null, null, reason);

    private static string ShortId() => Guid.NewGuid().ToString("N")[..10].ToUpperInvariant();

    private static string Fingerprint(string sourceReference, long amount) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"{sourceReference}:{amount}")));

    private static string RootMessage(Exception exception)
    {
        var current = exception;
        while (current.InnerException is not null) current = current.InnerException;
        return current.Message;
    }

    private static string? Truncate(string? value, int maxLength) =>
        value is { Length: > 0 } && value.Length > maxLength ? value[..maxLength] : value;
}
