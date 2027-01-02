using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Transactions;

/// <summary>
/// Double-entry transaction engine. Drafts are created by a maker, submitted,
/// then posted only by a different authorized checker. Posting writes an
/// immutable journal and updates ledger balances in one transaction boundary.
/// </summary>
public sealed class TransactionPostingService(
    EnterpriseDbContext db,
    TimeProvider clock,
    LoanInterestRecalculationService recalculationService,
    CoaContractService coaContract,
    OverpaymentService? overpaymentService = null)
{
    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase
    };

    public async Task<TransactionResult> CreateAsync(
        BranchScope scope, Guid branchId,
        CreateTransactionRequest request, CancellationToken cancellationToken)
    {
        if (!scope.Allows(branchId))
            return await FailAsync(scope, "transaction-created", "The selected branch is outside your granted scope.", 403,
                "FinancialTransaction", null, request.SourceReference, cancellationToken);
        var institutionId = scope.InstitutionId;
        var userId = scope.UserId;

        var validation = Validate(request);
        if (validation is not null)
            return await FailAsync(scope, "transaction-created", validation, 400,
                "FinancialTransaction", null, request.SourceReference, cancellationToken);

        var loanPostingState = new LoanPostingValidationState();
        var loanValidation = await ValidateLoanPostingAsync(scope, branchId, request, loanPostingState, cancellationToken);
        if (loanValidation is not null)
            return await FailAsync(scope, "loan-transaction-created", loanValidation, 400,
                "FinancialTransaction", null, request.SourceReference, cancellationToken);

        var savingsValidation = await ValidateSavingsPostingAsync(scope, request, cancellationToken);
        if (savingsValidation is not null)
            return await FailAsync(scope, "savings-transaction-created", savingsValidation, 400,
                "FinancialTransaction", null, request.SourceReference, cancellationToken);

        var shareValidation = await ValidateSharePostingAsync(scope, branchId, request, cancellationToken);
        if (shareValidation is not null)
            return await FailAsync(scope, "share-transaction-created", shareValidation, 400,
                "FinancialTransaction", null, request.SourceReference, cancellationToken);

        // Resolve channel server-side. Never trust a client-supplied value.
        // Priority: validated input channel (workflow-supplied) > cash/bank
        // account mapping > empty (unknown origin).
        var resolvedChannel = TransactionChannelResolver.Validate(request.Channel);
        if (string.IsNullOrWhiteSpace(resolvedChannel))
        {
            // Derive from cash/bank account mappings in the journal lines.
            var requestLedgerIds = request.Lines.Select(line => line.LedgerId).Distinct().ToList();
            var accountChannels = await db.CoaLedgers.AsNoTracking()
                .Where(ledger => ledger.InstitutionId == institutionId && requestLedgerIds.Contains(ledger.Id))
                .Join(db.CashBankAccounts.AsNoTracking().Where(a => a.InstitutionId == institutionId),
                    ledger => ledger.BankCashAccountId, account => account.Id,
                    (ledger, account) => account.Channel != "" ? account.Channel : account.Type)
                .ToListAsync(cancellationToken);
            var firstChannel = accountChannels.FirstOrDefault(c => !string.IsNullOrWhiteSpace(c));
            if (!string.IsNullOrWhiteSpace(firstChannel))
            {
                var validated = TransactionChannelResolver.Validate(firstChannel);
                resolvedChannel = !string.IsNullOrWhiteSpace(validated)
                    ? validated
                    : TransactionChannelResolver.ResolveFromAccount(firstChannel, firstChannel);
            }
        }


        var fingerprint = Fingerprint(request);
        var existing = await db.FinancialTransactions.AsNoTracking()
            .SingleOrDefaultAsync(transaction => transaction.InstitutionId == institutionId &&
                transaction.IdempotencyKey == request.IdempotencyKey, cancellationToken);
        if (existing is not null)
        {
            return existing.RequestFingerprint == fingerprint
                ? TransactionResult.Ok(existing)
                : await FailAsync(scope, "transaction-created", "The idempotency key was already used for a different request.", 409,
                    "FinancialTransaction", existing.Id.ToString(), request.SourceReference, cancellationToken);
        }

        if (await db.FinancialTransactions.AsNoTracking().AnyAsync(
                transaction => transaction.InstitutionId == institutionId &&
                transaction.SourceReference == request.SourceReference, cancellationToken))
        {
            return await FailAsync(scope, "transaction-created", "The source reference is already registered.", 409,
                "FinancialTransaction", null, request.SourceReference, cancellationToken);
        }

        var ledgerIds = request.Lines.Select(line => line.LedgerId).Distinct().ToList();
        var validLedgerCount = await db.CoaLedgers.CountAsync(
            ledger => ledger.InstitutionId == institutionId && ledger.IsActive &&
                db.CoaGroups.Any(group => group.Id == ledger.GroupId &&
                    group.InstitutionId == institutionId && group.IsActive) &&
                ledgerIds.Contains(ledger.Id), cancellationToken);
        if (validLedgerCount != ledgerIds.Count)
            return await FailAsync(scope, "transaction-created", "Every posting line must use an active ledger from the approved chart of accounts.", 400,
                "FinancialTransaction", null, request.SourceReference, cancellationToken);

        var coaEventType = ResolveCoaEventType(request);
        if (coaEventType is not null)
        {
            var coaError = await coaContract.ValidateEventPostingAsync(
                institutionId, coaEventType, request.Lines, cancellationToken);
            if (coaError is not null)
                return await FailAsync(scope, "transaction-created", coaError, 400,
                    "FinancialTransaction", null, request.SourceReference, cancellationToken);
        }

        if (!DateOnly.TryParse(request.ValueDate, out var valueDate))
            return await FailAsync(scope, "transaction-created", "A valid value date is required.", 400,
                "FinancialTransaction", null, request.SourceReference, cancellationToken);

        var periodLockError = await CheckFiscalPeriodLockAsync(institutionId, valueDate, cancellationToken);
        if (periodLockError is not null)
            return await FailAsync(scope, "transaction-created", periodLockError, 409,
                "FinancialTransaction", null, request.SourceReference, cancellationToken);

        var number = await NextNumberAsync(institutionId, cancellationToken);
        var now = clock.GetUtcNow();
        var transaction = new FinancialTransaction
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            BranchId = branchId,
            Number = number,
            Type = request.Type.Trim(),
            Category = request.Category.Trim(),
            Status = TransactionStatus.Draft,
            AmountMinorUnits = request.AmountMinorUnits,
            LoanAccountId = request.LoanPosting?.LoanAccountId,
            SavingsAccountId = request.SavingsAccountId,
            DestinationSavingsAccountId = request.DestinationSavingsAccountId,
            EnforcedGuarantorId = request.EnforcedGuarantorId,
            ShareAccountId = request.SharePosting?.ShareAccountId,
            CounterpartyShareAccountId = request.SharePosting?.CounterpartyShareAccountId,
            ShareOperation = request.SharePosting?.Operation.Trim().ToUpperInvariant(),
            ShareUnits = request.SharePosting?.Units ?? 0,
            ShareDividendDeclarationId = request.SharePosting?.DividendDeclarationId,
            ShareDividendPayoutId = request.SharePosting?.DividendPayoutId,
            LoanOperation = request.LoanPosting?.Operation.Trim().ToUpperInvariant(),
            LoanPrincipalMinorUnits = request.LoanPosting?.PrincipalMinorUnits ?? 0,
            LoanInterestMinorUnits = request.LoanPosting?.InterestMinorUnits ?? 0,
            LoanChargesMinorUnits = request.LoanPosting?.ChargesMinorUnits ?? 0,
            LoanPenaltiesMinorUnits = request.LoanPosting?.PenaltiesMinorUnits ?? 0,
            LoanManagementFeeMinorUnits = request.LoanPosting?.ManagementFeeMinorUnits ?? 0,
            LoanSuspendedInterestMinorUnits = loanPostingState.SuspendedInterestMinorUnits,
            LoanRecoveryNoticeId = request.LoanPosting?.RecoveryNoticeId,
            LoanDisbursementDetailId = request.LoanPosting?.DisbursementDetailId,
            Currency = request.Currency.Trim().ToUpperInvariant(),
            FeeMinorUnits = request.FeeMinorUnits,
            TaxMinorUnits = request.TaxMinorUnits,
            Reference = request.Reference.Trim(),
            Narration = request.Narration.Trim(),
            Channel = resolvedChannel,
            ValueDate = valueDate,
            SourceReference = request.SourceReference.Trim(),
            IdempotencyKey = request.IdempotencyKey.Trim(),
            RequestFingerprint = fingerprint,
            LinesJson = JsonSerializer.Serialize(NormalizeLines(request.Lines), JsonOptions),
            MakerUserId = userId,
            CreatedAt = now,
            UpdatedAt = now
        };

        db.FinancialTransactions.Add(transaction);
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, userId, "transaction-created", "success", "transaction-service", now,
            "FinancialTransaction", transaction.Id.ToString(), request.SourceReference));
        await db.SaveChangesAsync(cancellationToken);
        return TransactionResult.Ok(transaction);
    }

    public async Task<TransactionResult> SubmitAsync(
        BranchScope scope, Guid id, CancellationToken cancellationToken)
    {
        var institutionId = scope.InstitutionId;
        var userId = scope.UserId;
        var transaction = await db.FinancialTransactions
            .SingleOrDefaultAsync(item => item.Id == id && item.InstitutionId == institutionId, cancellationToken);
        if (transaction is null)
            return await FailAsync(scope, "transaction-submitted", "Transaction not found.", 404,
                "FinancialTransaction", id.ToString(), null, cancellationToken);
        if (!scope.Allows(transaction.BranchId))
            return await FailAsync(scope, "transaction-submitted", "The transaction is outside your granted branch scope.", 403,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
        if (transaction.MakerUserId != userId)
            return await FailAsync(scope, "transaction-submitted", "Only the maker can submit this transaction.", 403,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
        if (transaction.Status != TransactionStatus.Draft)
            return await FailAsync(scope, "transaction-submitted", "Only a draft transaction can be submitted.", 409,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);

        transaction.Status = TransactionStatus.PendingApproval;
        transaction.UpdatedAt = clock.GetUtcNow();
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, userId, "transaction-submitted", "success", "transaction-service", transaction.UpdatedAt,
            "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference));
        await db.SaveChangesAsync(cancellationToken);
        return TransactionResult.Ok(transaction);
    }

    public async Task<TransactionResult> ApproveAsync(
        BranchScope scope, Guid id, string reason, CancellationToken cancellationToken)
    {
        var institutionId = scope.InstitutionId;
        var userId = scope.UserId;
        var transaction = await db.FinancialTransactions
            .SingleOrDefaultAsync(item => item.Id == id && item.InstitutionId == institutionId, cancellationToken);
        if (transaction is null)
            return await FailAsync(scope, "transaction-approved", "Transaction not found.", 404,
                "FinancialTransaction", id.ToString(), null, cancellationToken);
        if (!scope.Allows(transaction.BranchId))
            return await FailAsync(scope, "transaction-approved", "The transaction is outside your granted branch scope.", 403,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
        if (transaction.Status != TransactionStatus.PendingApproval)
            return await FailAsync(scope, "transaction-approved", "Only a submitted transaction can be approved.", 409,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
        if (transaction.MakerUserId == userId)
            return await FailAsync(scope, "transaction-approved", "A maker cannot approve their own transaction.", 403,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
        FinancialTransaction? reversalSource = null;
        JournalEntry? sourceJournal = null;
        if (transaction.ReversalOfId is { } reversalSourceId)
        {
            reversalSource = await db.FinancialTransactions
                .SingleOrDefaultAsync(item => item.Id == reversalSourceId && item.InstitutionId == institutionId, cancellationToken);
            if (reversalSource is null)
                return await FailAsync(scope, "transaction-approved", "The original transaction for this reversal was not found.", 409,
                    "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
            if (reversalSource.MakerUserId == userId)
                return await FailAsync(scope, "transaction-approved", "The original creator cannot approve a reversal.", 403,
                    "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
            if (reversalSource.Status != TransactionStatus.Posted)
                return await FailAsync(scope, "transaction-approved", "Only a posted transaction can be reversed.", 409,
                    "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
            if (reversalSource.ReversedById is not null)
                return await FailAsync(scope, "transaction-approved", "This transaction has already been reversed.", 409,
                    "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);

            if (reversalSource.LoanAccountId is { } loanAccountId)
            {
                if (await db.OverpaymentRecords.AsNoTracking().AnyAsync(
                    item => item.InstitutionId == institutionId && item.TransactionId == reversalSource.Id,
                    cancellationToken))
                    return await FailAsync(scope, "transaction-approved", "A repayment with an overpayment liability cannot be reversed until its refund resolution is reversed through the transaction workflow.", 409,
                        "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
                if (!string.Equals(reversalSource.LoanOperation, "REPAYMENT", StringComparison.OrdinalIgnoreCase) ||
                    !string.Equals(transaction.LoanOperation, "REPAYMENT_REVERSAL", StringComparison.OrdinalIgnoreCase) ||
                    transaction.LoanAccountId != loanAccountId ||
                    transaction.LoanPrincipalMinorUnits != reversalSource.LoanPrincipalMinorUnits ||
                    transaction.LoanInterestMinorUnits != reversalSource.LoanInterestMinorUnits ||
                    transaction.LoanChargesMinorUnits != reversalSource.LoanChargesMinorUnits ||
                    transaction.LoanPenaltiesMinorUnits != reversalSource.LoanPenaltiesMinorUnits ||
                    transaction.LoanSuspendedInterestMinorUnits != reversalSource.LoanSuspendedInterestMinorUnits)
                    return await FailAsync(scope, "transaction-approved", "The loan repayment reversal no longer matches its original transaction.", 409,
                        "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);

                var latestEventError = await ValidateLatestPostedLoanEventAsync(
                    institutionId, loanAccountId, reversalSource, cancellationToken);
                if (latestEventError is not null)
                    return await FailAsync(scope, "transaction-approved", latestEventError, 409,
                        "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);

                var expectedReversalLines = NormalizeLines(reversalSource.ReadLines().Select(line =>
                    new PostingLineInput(line.LedgerId, line.CreditMinorUnits, line.DebitMinorUnits, line.Component)));
                if (!transaction.ReadLines().SequenceEqual(expectedReversalLines))
                    return await FailAsync(scope, "transaction-approved", "The reversal journal lines no longer exactly offset the original repayment.", 409,
                        "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
            }

            sourceJournal = await db.JournalEntries.AsNoTracking()
                .SingleOrDefaultAsync(entry => entry.TransactionId == reversalSource.Id, cancellationToken);
            if (sourceJournal is null)
                return await FailAsync(scope, "transaction-approved", "The original transaction has no posted journal.", 409,
                    "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
        }

        var lines = transaction.ReadLines();
        var balanceError = ValidateLines(lines, allowSharedLedger: transaction.DestinationSavingsAccountId.HasValue || transaction.CounterpartyShareAccountId.HasValue);
        if (balanceError is not null)
            return await FailAsync(scope, "transaction-approved", balanceError, 400,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);

        var periodLockError = await CheckFiscalPeriodLockAsync(institutionId, transaction.ValueDate, cancellationToken);
        if (periodLockError is not null)
            return await FailAsync(scope, "transaction-approved", periodLockError, 409,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);

        var now = clock.GetUtcNow();
        var ledgerIds = lines.Select(line => line.LedgerId).Distinct().ToList();
        var ledgers = await db.CoaLedgers.AsNoTracking()
            .Where(ledger => ledger.InstitutionId == institutionId && ledger.IsActive &&
                db.CoaGroups.Any(group => group.Id == ledger.GroupId &&
                    group.InstitutionId == institutionId && group.IsActive) &&
                ledgerIds.Contains(ledger.Id))
            .ToDictionaryAsync(ledger => ledger.Id, cancellationToken);
        if (ledgers.Count != ledgerIds.Count)
            return await FailAsync(scope, "transaction-approved", "A posting ledger is no longer available in the approved chart of accounts.", 409,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);

        await using var dbTransaction = db.Database.IsRelational()
            ? await db.Database.BeginTransactionAsync(cancellationToken)
            : null;

        var tellerClose = await db.TellerCashCloseRecords.SingleOrDefaultAsync(
            item => item.InstitutionId == institutionId && item.TransactionId == transaction.Id, cancellationToken);
        if (tellerClose is not null)
        {
            if (tellerClose.Status != "PendingApproval")
            {
                if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
                db.ChangeTracker.Clear();
                return await FailAsync(scope, "transaction-approved", "The linked teller cash close is no longer awaiting approval.", 409,
                    "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
            }
            var tellerCloseError = await TellerCashCloseService.ValidateCloseBalanceAsync(db, tellerClose, cancellationToken);
            if (tellerCloseError is not null)
            {
                if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
                db.ChangeTracker.Clear();
                return await FailAsync(scope, "transaction-approved", tellerCloseError, 409,
                    "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
            }
        }

        var chargeActionError = await ApplyLoanChargeActionAsync(scope, transaction, approved: true,
            clock.GetUtcNow(), cancellationToken);
        if (chargeActionError is not null)
        {
            if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
            db.ChangeTracker.Clear();
            return await FailAsync(scope, "transaction-approved", chargeActionError, 409,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
        }

        var journalNumber = await NextJournalNumberAsync(institutionId, cancellationToken);
        var journal = new JournalEntry
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            TransactionId = transaction.Id,
            Number = journalNumber,
            PostingDate = DateOnly.FromDateTime(now.UtcDateTime),
            ValueDate = transaction.ValueDate,
            Currency = transaction.Currency,
            TotalDebitMinorUnits = lines.Sum(line => line.DebitMinorUnits),
            TotalCreditMinorUnits = lines.Sum(line => line.CreditMinorUnits),
            ReversalOfId = sourceJournal?.Id,
            ActorUserId = userId,
            CreatedAt = now
        };
        db.JournalEntries.Add(journal);

        var ordered = lines.OrderBy(line => line.LedgerId).ToList();
        for (var index = 0; index < ordered.Count; index++)
        {
            var line = ordered[index];
            var ledger = ledgers[line.LedgerId];
            db.JournalLines.Add(new JournalLine
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                JournalEntryId = journal.Id,
                LedgerId = line.LedgerId,
                LedgerCode = ledger.Code,
                LedgerName = ledger.Name,
                LineNo = index + 1,
                DebitMinorUnits = line.DebitMinorUnits,
                CreditMinorUnits = line.CreditMinorUnits,
                Component = line.Component,
                Memo = transaction.Reference
            });

            var balance = db.LedgerBalances.Local
                .FirstOrDefault(item => item.InstitutionId == institutionId && item.LedgerId == line.LedgerId)
                ?? await db.LedgerBalances
                    .SingleOrDefaultAsync(item => item.InstitutionId == institutionId && item.LedgerId == line.LedgerId, cancellationToken);
            if (balance is null)
            {
                balance = new LedgerBalance { InstitutionId = institutionId, LedgerId = line.LedgerId };
                db.LedgerBalances.Add(balance);
            }
            balance.DebitMinorUnits += line.DebitMinorUnits;
            balance.CreditMinorUnits += line.CreditMinorUnits;
            balance.UpdatedAt = now;
        }

        var loanError = await ApplyLoanPostingAsync(scope, transaction, transaction.ValueDate, cancellationToken);
        if (loanError is null)
            loanError = await ApplySavingsPostingAsync(scope, transaction, lines, cancellationToken);
        if (loanError is null)
            loanError = await ApplySharePostingAsync(scope, transaction, lines, cancellationToken);
        if (loanError is not null)
        {
            if (dbTransaction is not null)
            {
                await dbTransaction.RollbackAsync(cancellationToken);
                await dbTransaction.DisposeAsync();
            }
            db.ChangeTracker.Clear();
            return await FailAsync(scope, "loan-transaction-approved", loanError, 409,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
        }

        transaction.Status = TransactionStatus.Posted;
        transaction.CheckerUserId = userId;
        transaction.PostedAt = now;
        transaction.UpdatedAt = now;
        if (tellerClose is not null)
        {
            tellerClose.Status = "Posted";
            tellerClose.UpdatedAt = now;
        }
        var standingInstruction = await db.StandingInstructions.SingleOrDefaultAsync(item =>
            item.InstitutionId == institutionId && item.LastTransactionId == transaction.Id &&
            item.Status == "Active", cancellationToken);
        if (standingInstruction is not null &&
            string.Equals(standingInstruction.LastExecutionIdempotencyKey, transaction.IdempotencyKey, StringComparison.Ordinal))
        {
            standingInstruction.NextExecutionDate = StandingInstructionExecutionService.NextDate(
                standingInstruction.NextExecutionDate, standingInstruction.Frequency, standingInstruction.Interval);
            standingInstruction.ExecutionCount++;
            standingInstruction.LastExecutedAt = now;
        }
        if (reversalSource is not null)
        {
            reversalSource.Status = TransactionStatus.Reversed;
            reversalSource.ReversedById = transaction.Id;
            reversalSource.UpdatedAt = now;
            var reversedTellerClose = await db.TellerCashCloseRecords.SingleOrDefaultAsync(item =>
                item.InstitutionId == institutionId && item.TransactionId == reversalSource.Id, cancellationToken);
            if (reversedTellerClose is not null)
            {
                reversedTellerClose.Status = "Reversed";
                reversedTellerClose.UpdatedAt = now;
            }
            var reversedStandingInstruction = await db.StandingInstructions.SingleOrDefaultAsync(item =>
                item.InstitutionId == institutionId && item.LastTransactionId == reversalSource.Id &&
                item.Status == "Active", cancellationToken);
            if (reversedStandingInstruction is not null)
                reversedStandingInstruction.Status = "NeedsReview";
        }
        if (string.Equals(transaction.Type, "Overpayment Refund", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(transaction.Type, "Overpayment Credit to Savings", StringComparison.OrdinalIgnoreCase))
        {
            var expectedStatus = string.Equals(transaction.Type, "Overpayment Refund", StringComparison.OrdinalIgnoreCase)
                ? "RefundPending"
                : "CreditPending";
            var overpayment = await db.OverpaymentRecords.SingleOrDefaultAsync(
                item => item.InstitutionId == institutionId && item.ResolutionTransactionId == transaction.Id,
                cancellationToken);
            if (overpayment is null || overpayment.Status != expectedStatus)
            {
                if (dbTransaction is not null) await dbTransaction.RollbackAsync(cancellationToken);
                db.ChangeTracker.Clear();
                return await FailAsync(scope, "transaction-approved", "The linked overpayment request is no longer awaiting approval.", 409,
                    "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
            }
            overpayment.Status = "Resolved";
            overpayment.ResolvedByUserId = userId;
            overpayment.ResolvedAt = now;
        }
        db.TransactionApprovals.Add(new TransactionApproval
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            TransactionId = transaction.Id,
            Decision = reversalSource is null ? "APPROVED" : "REVERSED",
            Reason = reason ?? "",
            ActorUserId = userId,
            OccurredAt = now
        });
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, userId, reversalSource is null ? "transaction-approved" : "transaction-reversed",
            "success", "transaction-service", now,
            "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference));

        try
        {
            await db.SaveChangesAsync(cancellationToken);
            if (dbTransaction is not null) await dbTransaction.CommitAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException) when (dbTransaction is not null)
        {
            await dbTransaction.RollbackAsync(cancellationToken);
            db.ChangeTracker.Clear();
            return await FailAsync(scope, "transaction-approved", "The loan or ledger balances changed while this approval was being posted. Refresh and review the transaction again.", 409,
                "FinancialTransaction", id.ToString(), transaction.SourceReference, cancellationToken);
        }
        catch (DbUpdateException exception) when (dbTransaction is not null && IsUniqueViolation(exception))
        {
            await dbTransaction.RollbackAsync(cancellationToken);
            db.ChangeTracker.Clear();
            return await FailAsync(scope, "transaction-approved", "Another approval for this transaction or journal was posted first. Refresh and review the transaction again.", 409,
                "FinancialTransaction", id.ToString(), transaction.SourceReference, cancellationToken);
        }
        return TransactionResult.Ok(transaction);
    }

    public async Task<TransactionResult> RejectAsync(
        BranchScope scope, Guid id, string reason, CancellationToken cancellationToken)
    {
        var institutionId = scope.InstitutionId;
        var userId = scope.UserId;
        var transaction = await db.FinancialTransactions
            .SingleOrDefaultAsync(item => item.Id == id && item.InstitutionId == institutionId, cancellationToken);
        if (transaction is null)
            return await FailAsync(scope, "transaction-rejected", "Transaction not found.", 404,
                "FinancialTransaction", id.ToString(), null, cancellationToken);
        if (!scope.Allows(transaction.BranchId))
            return await FailAsync(scope, "transaction-rejected", "The transaction is outside your granted branch scope.", 403,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
        if (transaction.Status != TransactionStatus.PendingApproval)
            return await FailAsync(scope, "transaction-rejected", "Only a submitted transaction can be rejected.", 409,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
        if (transaction.MakerUserId == userId)
            return await FailAsync(scope, "transaction-rejected", "A maker cannot reject their own transaction.", 403,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);
        if (string.IsNullOrWhiteSpace(reason))
            return await FailAsync(scope, "transaction-rejected", "A rejection reason is required.", 400,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);

        var chargeActionError = await ApplyLoanChargeActionAsync(scope, transaction, approved: false,
            clock.GetUtcNow(), cancellationToken);
        if (chargeActionError is not null)
            return await FailAsync(scope, "transaction-rejected", chargeActionError, 409,
                "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference, cancellationToken);

        var now = clock.GetUtcNow();
        transaction.Status = TransactionStatus.Rejected;
        transaction.CheckerUserId = userId;
        transaction.UpdatedAt = now;
        var rejectedStandingInstruction = await db.StandingInstructions.SingleOrDefaultAsync(item =>
            item.InstitutionId == institutionId && item.LastTransactionId == transaction.Id &&
            item.Status == "Active", cancellationToken);
        if (rejectedStandingInstruction is not null)
            rejectedStandingInstruction.Status = "NeedsReview";
        if (string.Equals(transaction.Type, "Overpayment Refund", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(transaction.Type, "Overpayment Credit to Savings", StringComparison.OrdinalIgnoreCase))
        {
            var overpayment = await db.OverpaymentRecords.SingleOrDefaultAsync(
                item => item.InstitutionId == institutionId && item.ResolutionTransactionId == transaction.Id,
                cancellationToken);
            if (overpayment is not null && overpayment.Status is "RefundPending" or "CreditPending")
            {
                overpayment.Status = "Pending";
                overpayment.Resolution = null;
                overpayment.ResolutionTransactionId = null;
            }
        }
        if (transaction.ShareDividendDeclarationId is { } rejectedDeclarationId &&
            string.Equals(transaction.ShareOperation, "DIVIDEND_DECLARATION", StringComparison.OrdinalIgnoreCase))
        {
            var declaration = await db.ShareDividendDeclarations.SingleOrDefaultAsync(
                item => item.Id == rejectedDeclarationId && item.InstitutionId == institutionId,
                cancellationToken);
            if (declaration is not null && declaration.Status == "PENDING_APPROVAL")
            {
                declaration.Status = "REJECTED";
                declaration.CheckerUserId = userId;
            }
        }
        var rejectedTellerClose = await db.TellerCashCloseRecords.SingleOrDefaultAsync(item =>
            item.InstitutionId == institutionId && item.TransactionId == transaction.Id, cancellationToken);
        if (rejectedTellerClose is not null && rejectedTellerClose.Status == "PendingApproval")
        {
            rejectedTellerClose.Status = "Rejected";
            rejectedTellerClose.UpdatedAt = now;
        }
        db.TransactionApprovals.Add(new TransactionApproval
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            TransactionId = transaction.Id,
            Decision = "REJECTED",
            Reason = reason.Trim(),
            ActorUserId = userId,
            OccurredAt = now
        });
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, userId, "transaction-rejected", "success", "transaction-service", now,
            "FinancialTransaction", transaction.Id.ToString(), transaction.SourceReference));
        await db.SaveChangesAsync(cancellationToken);
        return TransactionResult.Ok(transaction);
    }

    private async Task<string?> ApplyLoanChargeActionAsync(
        BranchScope scope, FinancialTransaction transaction, bool approved, DateTimeOffset now,
        CancellationToken cancellationToken)
    {
        const string paymentPrefix = "loan-charge-payment:";
        const string reversalPrefix = "loan-charge-reversal:";
        var sourceReference = transaction.SourceReference;
        var isPayment = sourceReference.StartsWith(paymentPrefix, StringComparison.Ordinal);
        var isReversal = sourceReference.StartsWith(reversalPrefix, StringComparison.Ordinal);
        if (!isPayment && !isReversal) return null;

        var parts = sourceReference.Split(':', 4, StringSplitOptions.TrimEntries);
        if (parts.Length != 4 || !Guid.TryParse(parts[1], out var loanId) || !Guid.TryParse(parts[2], out var chargeId))
            return "The loan charge transaction reference is invalid.";

        var loan = await db.LoanAccounts.Include(item => item.Charges).SingleOrDefaultAsync(
            item => item.Id == loanId && item.InstitutionId == scope.InstitutionId, cancellationToken);
        if (loan is null || !scope.Allows(loan.BranchId)) return "The loan charge is outside your granted branch scope.";
        var charge = loan.Charges.SingleOrDefault(item => item.Id == chargeId);
        if (charge is null) return "The loan charge is no longer available.";
        var teller = await db.TellerInfos.AsNoTracking().SingleOrDefaultAsync(item =>
            item.UserId == transaction.MakerUserId && item.InstitutionId == scope.InstitutionId,
            cancellationToken);
        if (teller is null || teller.GeneralLedgerId == Guid.Empty || teller.BranchId != transaction.BranchId ||
            !scope.Allows(teller.BranchId))
            return "The transaction maker no longer has a teller cash ledger in this branch.";
        if (charge.IncomeLedgerId is not { } incomeLedgerId)
            return "The loan charge has no mapped income ledger.";

        long expectedMinorUnits;
        try
        {
            expectedMinorUnits = isPayment
                ? CalculateChargeMinorUnits(charge, decimal.ToInt64(decimal.Round(
                    loan.LoanAmount * 100m, 0, MidpointRounding.AwayFromZero)))
                : decimal.ToInt64(decimal.Round(charge.AmountPaid * 100m, 0, MidpointRounding.AwayFromZero));
        }
        catch (OverflowException) { return "The loan charge amount is outside the supported range."; }
        if (expectedMinorUnits <= 0 || transaction.AmountMinorUnits != expectedMinorUnits || transaction.Currency != "TZS")
            return "The loan charge amount or currency changed before approval.";

        var expectedLines = isPayment
            ? NormalizeLines([
                new PostingLineInput(teller.GeneralLedgerId, expectedMinorUnits, 0, "Cash"),
                new PostingLineInput(incomeLedgerId, 0, expectedMinorUnits, "Charges")])
            : NormalizeLines([
                new PostingLineInput(incomeLedgerId, expectedMinorUnits, 0, "Charges"),
                new PostingLineInput(teller.GeneralLedgerId, 0, expectedMinorUnits, "Cash")]);
        if (!transaction.ReadLines().SequenceEqual(expectedLines))
            return "The loan charge journal no longer matches the teller cash and mapped income ledgers.";

        if (isPayment)
        {
            if (transaction.Type != "Loan Charge Payment") return "The loan charge payment transaction type is invalid.";
            if (approved)
            {
                if (charge.Status != "PAYMENT_PENDING" || charge.PaymentTransactionId != transaction.Id)
                    return "The loan charge is no longer awaiting this payment approval.";
                charge.AmountPaid = expectedMinorUnits / 100m;
                charge.Status = "PAID";
            }
            else
            {
                if (charge.Status != "PAYMENT_PENDING" || charge.PaymentTransactionId != transaction.Id)
                    return "The loan charge is no longer awaiting this payment decision.";
                charge.PaymentTransactionId = null;
                charge.Status = "ASSESSED";
            }
        }
        else
        {
            if (transaction.Type != "Loan Charge Reversal") return "The loan charge reversal transaction type is invalid.";
            if (approved)
            {
                if (charge.Status != "REVERSAL_PENDING" || charge.ReversalTransactionId != transaction.Id)
                    return "The loan charge is no longer awaiting this reversal approval.";
                charge.Status = "REVERSED";
            }
            else
            {
                if (charge.Status != "REVERSAL_PENDING" || charge.ReversalTransactionId != transaction.Id)
                    return "The loan charge is no longer awaiting this reversal decision.";
                charge.ReversalTransactionId = null;
                charge.Status = "PAID";
            }
        }

        return null;
    }

    public async Task<TransactionResult> ReverseAsync(
        BranchScope scope, Guid id, string reason,
        string idempotencyKey, CancellationToken cancellationToken)
    {
        var institutionId = scope.InstitutionId;
        var userId = scope.UserId;
        if (string.IsNullOrWhiteSpace(reason))
            return await FailAsync(scope, "transaction-reversal-requested", "A reversal reason is required.", 400,
                "FinancialTransaction", id.ToString(), null, cancellationToken);
        if (string.IsNullOrWhiteSpace(idempotencyKey))
            return await FailAsync(scope, "transaction-reversal-requested", "A reversal idempotency key is required.", 400,
                "FinancialTransaction", id.ToString(), null, cancellationToken);

        var original = await db.FinancialTransactions
            .SingleOrDefaultAsync(item => item.Id == id && item.InstitutionId == institutionId, cancellationToken);
        if (original is null)
            return await FailAsync(scope, "transaction-reversal-requested", "Transaction not found.", 404,
                "FinancialTransaction", id.ToString(), null, cancellationToken);
        if (!scope.Allows(original.BranchId))
            return await FailAsync(scope, "transaction-reversal-requested", "The transaction is outside your granted branch scope.", 403,
                "FinancialTransaction", original.Id.ToString(), original.SourceReference, cancellationToken);
        if (original.Status != TransactionStatus.Posted)
            return await FailAsync(scope, "transaction-reversal-requested", "Only a posted transaction can be reversed.", 409,
                "FinancialTransaction", original.Id.ToString(), original.SourceReference, cancellationToken);
        if (original.LoanAccountId is not null)
        {
            if (!string.Equals(original.LoanOperation, "REPAYMENT", StringComparison.OrdinalIgnoreCase))
                return await FailAsync(scope, "transaction-reversal-requested", "Only a posted loan repayment can be reversed through this workflow.", 409,
                    "FinancialTransaction", original.Id.ToString(), original.SourceReference, cancellationToken);
            var latestEventError = await ValidateLatestPostedLoanEventAsync(
                institutionId, original.LoanAccountId.Value, original, cancellationToken);
            if (latestEventError is not null)
                return await FailAsync(scope, "transaction-reversal-requested", latestEventError, 409,
                    "FinancialTransaction", original.Id.ToString(), original.SourceReference, cancellationToken);
            if (original.LoanSuspendedInterestMinorUnits is null)
                return await FailAsync(scope, "transaction-reversal-requested",
                    "This historical repayment has no saved suspended-interest allocation and cannot be reversed safely.", 409,
                    "FinancialTransaction", original.Id.ToString(), original.SourceReference, cancellationToken);
        }

        var originalJournal = await db.JournalEntries.AsNoTracking()
            .SingleOrDefaultAsync(entry => entry.TransactionId == original.Id, cancellationToken);
        if (originalJournal is null)
            return await FailAsync(scope, "transaction-reversal-requested", "The original transaction has no posted journal.", 409,
                "FinancialTransaction", original.Id.ToString(), original.SourceReference, cancellationToken);

        var lines = original.ReadLines();
        var lineValidation = ValidateLines(lines, allowSharedLedger: original.DestinationSavingsAccountId.HasValue || original.CounterpartyShareAccountId.HasValue);
        if (lineValidation is not null)
            return await FailAsync(scope, "transaction-reversal-requested", lineValidation, 400,
                "FinancialTransaction", original.Id.ToString(), original.SourceReference, cancellationToken);
        var reversalLines = NormalizeLines(lines.Select(line =>
            new PostingLineInput(line.LedgerId, line.CreditMinorUnits, line.DebitMinorUnits, line.Component)));

        var ledgerIds = reversalLines.Select(line => line.LedgerId).Distinct().ToList();
        var ledgerCount = await db.CoaLedgers.CountAsync(
            ledger => ledger.InstitutionId == institutionId && ledgerIds.Contains(ledger.Id), cancellationToken);
        if (ledgerCount != ledgerIds.Count)
            return await FailAsync(scope, "transaction-reversal-requested", "A reversal ledger is no longer available in the approved chart of accounts.", 409,
                "FinancialTransaction", original.Id.ToString(), original.SourceReference, cancellationToken);

        var fingerprint = Fingerprint(
            "reversal-request", id.ToString(), reason.Trim(),
            string.Join("|", reversalLines.Select(line =>
                $"{line.LedgerId}:{line.DebitMinorUnits}:{line.CreditMinorUnits}")));
        var existingReversal = await db.FinancialTransactions.AsNoTracking()
            .SingleOrDefaultAsync(item => item.InstitutionId == institutionId &&
                item.IdempotencyKey == idempotencyKey.Trim(), cancellationToken);
        if (existingReversal is not null)
            return existingReversal.RequestFingerprint == fingerprint
                ? TransactionResult.Ok(existingReversal)
                : await FailAsync(scope, "transaction-reversal-requested", "The idempotency key was already used for a different reversal.", 409,
                    "FinancialTransaction", existingReversal.Id.ToString(), original.SourceReference, cancellationToken);

        if (original.ReversedById is not null)
            return await FailAsync(scope, "transaction-reversal-requested", "This transaction has already been reversed.", 409,
                "FinancialTransaction", original.Id.ToString(), original.SourceReference, cancellationToken);
        if (await db.FinancialTransactions.AsNoTracking().AnyAsync(
                item => item.InstitutionId == institutionId && item.ReversalOfId == original.Id &&
                    (item.Status == TransactionStatus.PendingApproval || item.Status == TransactionStatus.Posted),
                cancellationToken))
            return await FailAsync(scope, "transaction-reversal-requested", "A reversal is already pending or posted for this transaction.", 409,
                "FinancialTransaction", original.Id.ToString(), original.SourceReference, cancellationToken);

        var now = clock.GetUtcNow();
        var number = await NextNumberAsync(institutionId, cancellationToken);
        var reversal = new FinancialTransaction
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            BranchId = original.BranchId,
            Number = number,
            Type = "Reversal",
            Category = original.Category,
            Status = TransactionStatus.PendingApproval,
            AmountMinorUnits = original.AmountMinorUnits,
            LoanAccountId = original.LoanAccountId,
            SavingsAccountId = original.SavingsAccountId,
            LoanOperation = original.LoanAccountId is null ? null : "REPAYMENT_REVERSAL",
            LoanPrincipalMinorUnits = original.LoanPrincipalMinorUnits,
            LoanInterestMinorUnits = original.LoanInterestMinorUnits,
            LoanChargesMinorUnits = original.LoanChargesMinorUnits,
            LoanPenaltiesMinorUnits = original.LoanPenaltiesMinorUnits,
            LoanManagementFeeMinorUnits = original.LoanManagementFeeMinorUnits,
            LoanSuspendedInterestMinorUnits = original.LoanSuspendedInterestMinorUnits,
            LoanRecoveryNoticeId = original.LoanRecoveryNoticeId,
            Currency = original.Currency,
            FeeMinorUnits = original.FeeMinorUnits,
            TaxMinorUnits = original.TaxMinorUnits,
            Reference = $"Reversal of {original.Number}",
            Narration = reason.Trim(),
            Channel = original.Channel,
            ValueDate = DateOnly.FromDateTime(now.UtcDateTime),
            SourceReference = $"reversal:{original.Id}:{idempotencyKey.Trim()}",
            IdempotencyKey = idempotencyKey.Trim(),
            RequestFingerprint = fingerprint,
            LinesJson = JsonSerializer.Serialize(reversalLines, JsonOptions),
            MakerUserId = userId,
            CreatedAt = now,
            UpdatedAt = now,
            ReversalOfId = original.Id
        };

        db.FinancialTransactions.Add(reversal);
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, userId, "transaction-reversal-requested", "success", "transaction-service", now,
            "FinancialTransaction", reversal.Id.ToString(), original.Id.ToString()));
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (IsUniqueViolation(ex))
        {
            db.ChangeTracker.Clear();
            return await FailAsync(scope, "transaction-reversal-requested", "A reversal is already pending or posted for this transaction.", 409,
                "FinancialTransaction", original.Id.ToString(), original.SourceReference, cancellationToken);
        }
        return TransactionResult.Ok(reversal);
    }

    public async Task<LoanDisbursementReportPage> GetLoanDisbursementsAsync(
        BranchScope scope, DateOnly from, DateOnly to, int page, int pageSize, CancellationToken cancellationToken)
    {
        if (from > to) throw new ArgumentException("The start date must not be after the end date.");
        if (page < 1 || pageSize is < 1 or > 500 || (long)(page - 1) * pageSize > int.MaxValue)
            throw new ArgumentException("Invalid page or page size.");

        var transactions = ApplyBranchScope(
            db.FinancialTransactions.AsNoTracking().Where(transaction =>
                transaction.InstitutionId == scope.InstitutionId &&
                transaction.Status == TransactionStatus.Posted &&
                transaction.LoanOperation == "DISBURSEMENT" &&
                transaction.LoanAccountId != null &&
                transaction.ReversalOfId == null &&
                transaction.ValueDate >= from && transaction.ValueDate <= to),
            scope);

        var total = await transactions.LongCountAsync(cancellationToken);
        var rows = await transactions.OrderBy(transaction => transaction.ValueDate)
            .ThenBy(transaction => transaction.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(transaction => new LoanDisbursementReportRow(
                transaction.Id, transaction.Number, transaction.LoanAccountId!.Value,
                transaction.ValueDate, transaction.Currency, transaction.LoanPrincipalMinorUnits,
                transaction.LoanManagementFeeMinorUnits))
            .ToListAsync(cancellationToken);
        return new LoanDisbursementReportPage(rows, total, page, pageSize);
    }

    public async Task<IReadOnlyList<TransactionView>> ListAsync(
        BranchScope scope, string? status, string? type, string? search,
        Guid? clientId, Guid? loanAccountId, DateOnly? fromDate, DateOnly? toDate, int skip, int take, CancellationToken cancellationToken)
    {
        var query = ApplyBranchScope(
            db.FinancialTransactions.AsNoTracking().Where(transaction => transaction.InstitutionId == scope.InstitutionId),
            scope);
        if (!string.IsNullOrWhiteSpace(status))
            query = query.Where(transaction => transaction.Status == status.Trim().ToUpperInvariant());
        if (!string.IsNullOrWhiteSpace(type))
            query = query.Where(transaction => transaction.Type == type);
        if (clientId.HasValue)
            query = query.Where(transaction => transaction.LoanAccountId.HasValue &&
                db.LoanAccounts.Any(la => la.Id == transaction.LoanAccountId.Value && la.ClientId == clientId.Value) ||
                transaction.SavingsAccountId.HasValue &&
                db.SavingsAccounts.Any(sa => sa.Id == transaction.SavingsAccountId.Value && sa.ClientId == clientId.Value));
        if (loanAccountId.HasValue)
            query = query.Where(transaction => transaction.LoanAccountId == loanAccountId.Value);
        if (toDate.HasValue)
            query = query.Where(transaction => transaction.ValueDate <= toDate.Value);
        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(transaction => transaction.Number.Contains(term) ||
                transaction.Reference.Contains(term) || transaction.SourceReference.Contains(term) ||
                transaction.Narration.Contains(term));
        }

        var rows = await query.OrderByDescending(transaction => transaction.CreatedAt).ThenByDescending(transaction => transaction.Id)
            .Skip(Math.Max(skip, 0))
            .Take(Math.Clamp(take, 1, 500))
            .ToListAsync(cancellationToken);
        var makerIds = rows.Select(r => r.MakerUserId).Distinct().ToList();
        var checkerIds = rows.Where(r => r.CheckerUserId.HasValue).Select(r => r.CheckerUserId!.Value).Distinct().ToList();
        var allIds = makerIds.Union(checkerIds).ToList();
        var userNames = await db.Users.AsNoTracking()
            .Where(u => allIds.Contains(u.Id))
            .ToDictionaryAsync(u => u.Id, u => u.FullName ?? u.Email ?? u.UserName ?? u.Id.ToString(), cancellationToken);
        return rows.Select(r => TransactionView.From(r,
            userNames.TryGetValue(r.MakerUserId, out var mName) ? mName : null,
            r.CheckerUserId.HasValue && userNames.TryGetValue(r.CheckerUserId.Value, out var cName) ? cName : null)).ToList();
    }

    public async Task<IReadOnlyList<JournalLineView>> GetJournalLinesAsync(
        BranchScope scope, Guid? ledgerId, Guid? transactionId, DateOnly? from, DateOnly? to,
        int take, CancellationToken cancellationToken)
    {
        var institutionId = scope.InstitutionId;
        var query = from line in db.JournalLines.AsNoTracking()
                    join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                    join transaction in db.FinancialTransactions.AsNoTracking() on entry.TransactionId equals transaction.Id
                    where line.InstitutionId == institutionId &&
                        (scope.InstitutionWide ||
                         (transaction.BranchId != null && scope.BranchIds.Contains(transaction.BranchId.Value)))
                    select new { line, entry, transaction };
        if (ledgerId is not null) query = query.Where(row => row.line.LedgerId == ledgerId.Value);
        if (transactionId is not null) query = query.Where(row => row.entry.TransactionId == transactionId.Value);
        if (from is not null) query = query.Where(row => row.entry.PostingDate >= from.Value);
        if (to is not null) query = query.Where(row => row.entry.PostingDate <= to.Value);

        var rows = await query.OrderByDescending(row => row.entry.CreatedAt).ThenBy(row => row.line.LineNo)
            .Take(Math.Clamp(take, 1, 1000))
            .ToListAsync(cancellationToken);
        return rows.Select(row => new JournalLineView(
            row.line.Id, row.transaction.Id, row.entry.Number, row.transaction.Number, row.transaction.Type,
            row.entry.PostingDate, row.line.LedgerCode, row.line.LedgerName,
            row.line.DebitMinorUnits, row.line.CreditMinorUnits, row.line.Component, row.line.Memo,
            row.transaction.Narration, row.transaction.Category)).ToList();
    }

    public async Task<LedgerStatementView> GetLedgerStatementAsync(
        BranchScope scope, Guid? ledgerId, Guid? transactionId, string? groupCode, DateOnly? from, DateOnly? to,
        DateOnly? postingDate, string? entryType, DateOnly? asOf, int take, CancellationToken cancellationToken)
    {
        var institutionId = scope.InstitutionId;
        var effectiveFrom = asOf.HasValue ? null : from;
        var effectiveTo = asOf.HasValue ? asOf : to;

        long configuredOpening = 0;
        if (ledgerId.HasValue)
        {
            var ledger = await db.CoaLedgers.AsNoTracking()
                .FirstOrDefaultAsync(item => item.Id == ledgerId.Value && item.InstitutionId == institutionId, cancellationToken);
            var amount = ledger?.OpeningBalanceMinorUnits ?? 0;
            configuredOpening = string.Equals(ledger?.OpeningBalanceDc, "Credit", StringComparison.OrdinalIgnoreCase)
                ? -amount : amount;
        }

        long opening = configuredOpening;
        if (ledgerId.HasValue && effectiveFrom.HasValue && !asOf.HasValue)
        {
            var priorNet = await (from line in db.JournalLines.AsNoTracking()
                                  join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                                  join transaction in db.FinancialTransactions.AsNoTracking() on entry.TransactionId equals transaction.Id
                                  where line.InstitutionId == institutionId &&
                                        line.LedgerId == ledgerId.Value &&
                                        (scope.InstitutionWide ||
                                         (transaction.BranchId != null && scope.BranchIds.Contains(transaction.BranchId.Value))) &&
                                        entry.PostingDate < effectiveFrom.Value
                                  select (long?)(line.DebitMinorUnits - line.CreditMinorUnits))
                .SumAsync(cancellationToken) ?? 0;
            opening += priorNet;
        }

        var baseQuery = from line in db.JournalLines.AsNoTracking()
                        join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                        join transaction in db.FinancialTransactions.AsNoTracking() on entry.TransactionId equals transaction.Id
                        where line.InstitutionId == institutionId &&
                              (scope.InstitutionWide ||
                               (transaction.BranchId != null && scope.BranchIds.Contains(transaction.BranchId.Value)))
                        select new { line, entry, transaction };
        if (ledgerId.HasValue) baseQuery = baseQuery.Where(row => row.line.LedgerId == ledgerId.Value);
        if (!string.IsNullOrWhiteSpace(groupCode))
        {
            var groupLedgerIds = await db.CoaLedgers.AsNoTracking()
                .Where(ledger => ledger.InstitutionId == institutionId)
                .Join(db.CoaGroups.AsNoTracking(), ledger => ledger.GroupId, group => group.Id, (ledger, group) => new { ledger.Id, group.Code })
                .Where(item => item.Code == groupCode)
                .Select(item => item.Id)
                .ToListAsync(cancellationToken);
            baseQuery = baseQuery.Where(row => groupLedgerIds.Contains(row.line.LedgerId));
        }

        var entryTypes = await baseQuery
            .Select(row => row.transaction.Type)
            .Distinct()
            .OrderBy(type => type)
            .ToListAsync(cancellationToken);

        var filteredQuery = string.IsNullOrWhiteSpace(entryType)
            ? baseQuery
            : baseQuery.Where(row => row.transaction.Type == entryType);

        var rows = await filteredQuery
            .OrderByDescending(row => row.entry.CreatedAt)
            .ThenBy(row => row.line.LineNo)
            .Take(Math.Clamp(take, 1, 10000))
            .ToListAsync(cancellationToken);

        var grouped = new Dictionary<string, (DateOnly PostingDate, string EntryNumber, Guid TransactionId, string TransactionNumber, string TransactionType, Dictionary<string, string> Ledgers, List<LedgerStatementEntryLineView> Lines, long Debit, long Credit, string Narration, string Category, string Channel)>();
        foreach (var row in rows)
        {
            var key = $"{row.transaction.Id}:{row.entry.Number}";
            if (!grouped.TryGetValue(key, out var entry))
            {
                entry = (row.entry.PostingDate, row.entry.Number, row.transaction.Id, row.transaction.Number,
                    row.transaction.Type, new Dictionary<string, string>(), new List<LedgerStatementEntryLineView>(), 0, 0,
                    row.transaction.Narration, row.transaction.Category, row.transaction.Channel ?? "");
            }
            entry.Ledgers[row.line.LedgerCode] = row.line.LedgerName;
            entry.Debit += row.line.DebitMinorUnits;
            entry.Credit += row.line.CreditMinorUnits;
            grouped[key] = entry;
        }

        // Fetch ALL journal lines for the included transactions so the Ledger column
        // shows the full double-entry breakdown (Wakandi-style), not just the filtered leg.
        var transactionIds = grouped.Values.Select(item => item.TransactionId).Distinct().ToList();
        var allLines = await (from line in db.JournalLines.AsNoTracking()
                              join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                              join transaction in db.FinancialTransactions.AsNoTracking() on entry.TransactionId equals transaction.Id
                              where line.InstitutionId == institutionId &&
                                    transactionIds.Contains(transaction.Id) &&
                                    (scope.InstitutionWide ||
                                     (transaction.BranchId != null && scope.BranchIds.Contains(transaction.BranchId.Value)))
                              select new { line, entry, transaction })
            .OrderBy(item => item.entry.CreatedAt)
            .ThenBy(item => item.line.LineNo)
            .ToListAsync(cancellationToken);

        foreach (var row in allLines)
        {
            var key = $"{row.transaction.Id}:{row.entry.Number}";
            if (grouped.TryGetValue(key, out var entry))
            {
                if (!entry.Ledgers.ContainsKey(row.line.LedgerCode))
                    entry.Ledgers[row.line.LedgerCode] = row.line.LedgerName;
                entry.Lines.Add(new LedgerStatementEntryLineView(row.line.LedgerCode, row.line.LedgerName, row.line.DebitMinorUnits, row.line.CreditMinorUnits));
                grouped[key] = entry;
            }
        }

        // Enrich narration with client name/account number where available (loan transactions).
        var transactionInfoById = await db.FinancialTransactions.AsNoTracking()
            .Where(item => transactionIds.Contains(item.Id))
            .Select(item => new { item.Id, item.LoanAccountId, item.Channel })
            .ToDictionaryAsync(item => item.Id, item => (item.LoanAccountId, item.Channel), cancellationToken);
        var loanAccountIds = transactionInfoById.Values.Where(item => item.LoanAccountId.HasValue).Select(item => item.LoanAccountId!.Value).Distinct().ToList();
        var loanAccounts = loanAccountIds.Count == 0
            ? new Dictionary<Guid, LoanAccount>()
            : await db.LoanAccounts.AsNoTracking()
                .Where(item => loanAccountIds.Contains(item.Id))
                .ToDictionaryAsync(item => item.Id, cancellationToken);

        foreach (var key in grouped.Keys.ToList())
        {
            var entry = grouped[key];
            var loanId = transactionInfoById.TryGetValue(entry.TransactionId, out var info) ? info.LoanAccountId : null;
            var channel = transactionInfoById.TryGetValue(entry.TransactionId, out var info2) ? info2.Channel : null;
            string typeLabel = entry.TransactionType switch
            {
                "Disburse Loan" => "Disbursement",
                "Loan Repayment" => "Repayment",
                "Reversal" => "Reversal",
                "Loan Recovery" => "Recovery",
                "Loan Write Off" => "Write Off",
                "Loan Provision" => "Provision",
                "Invoice Issue" => "Invoice",
                _ => entry.TransactionType.Replace("_", " "),
            };
            string narration;
            if (loanId.HasValue && loanAccounts.TryGetValue(loanId.Value, out var loanAccount))
            {
                var parts = new List<string> { $"[{loanAccount.MemberName}] [{loanAccount.AccountNumber}]" };
                if (!string.IsNullOrWhiteSpace(channel))
                    parts.Add(channel);
                parts.Add(typeLabel);
                narration = string.Join(" - ", parts);
            }
            else if (!string.IsNullOrWhiteSpace(entry.Narration))
            {
                narration = entry.Narration;
            }
            else
            {
                narration = typeLabel;
            }
            grouped[key] = (entry.PostingDate, entry.EntryNumber, entry.TransactionId, entry.TransactionNumber,
                entry.TransactionType, entry.Ledgers, entry.Lines, entry.Debit, entry.Credit, narration, entry.Category, entry.Channel);
        }

        var ordered = grouped.Values
            .OrderBy(entry => entry.PostingDate)
            .ThenBy(entry => entry.EntryNumber)
            .ToList();

        long running = opening;
        var entries = new List<LedgerStatementEntryView>(ordered.Count);
        foreach (var entry in ordered)
        {
            var net = entry.Debit - entry.Credit;
            running += net;
            var ledgerLabel = string.Join(", ", entry.Ledgers.Select(item => $"{item.Key} {item.Value}"));
            entries.Add(new LedgerStatementEntryView(
                entry.EntryNumber,
                entry.TransactionId,
                entry.TransactionNumber,
                entry.TransactionType,
                entry.PostingDate,
                ledgerLabel,
                entry.Lines,
                entry.Debit,
                entry.Credit,
                net,
                running,
                entry.Narration,
                entry.Category,
                entry.Channel));
        }

        var closing = ordered.Count == 0 ? opening : running;
        return new LedgerStatementView(opening, closing, entryTypes, entries);
    }

    public async Task<IReadOnlyList<LedgerBalanceView>> GetReconciliationAsync(
        Guid institutionId, CancellationToken cancellationToken)
    {
        var balances = await db.LedgerBalances.AsNoTracking()
            .Where(balance => balance.InstitutionId == institutionId)
            .Join(db.CoaLedgers.AsNoTracking().Where(ledger => ledger.InstitutionId == institutionId),
                balance => balance.LedgerId, ledger => ledger.Id,
                (balance, ledger) => new { balance, ledger })
            .ToListAsync(cancellationToken);

        var journalTotals = await db.JournalLines.AsNoTracking()
            .Where(line => line.InstitutionId == institutionId)
            .GroupBy(line => line.LedgerId)
            .Select(group => new
            {
                LedgerId = group.Key,
                Net = group.Sum(line => line.DebitMinorUnits - line.CreditMinorUnits)
            })
            .ToDictionaryAsync(item => item.LedgerId, item => item.Net, cancellationToken);

        return balances.Select(item =>
        {
            var journalNet = journalTotals.GetValueOrDefault(item.balance.LedgerId);
            return new LedgerBalanceView(
                item.balance.LedgerId, item.ledger.Code, item.ledger.Name,
                item.balance.DebitMinorUnits, item.balance.CreditMinorUnits, item.balance.NetMinorUnits,
                journalNet, item.balance.NetMinorUnits - journalNet);
        }).OrderBy(item => item.LedgerCode).ToList();
    }

    public async Task<LoanLedgerReconciliationView> GetLoanReconciliationAsync(
        Guid institutionId, CancellationToken cancellationToken)
    {
        var loanRows = await db.LoanAccounts.AsNoTracking()
            .Where(loan => loan.InstitutionId == institutionId)
            .Select(loan => new
            {
                loan.DisbursedPrincipalMinorUnits,
                loan.RepaidPrincipalMinorUnits,
                loan.WrittenOffPrincipalMinorUnits,
                loan.ProvisionedMinorUnits,
                loan.AccruedInterestMinorUnits,
                loan.RecoveredAfterWriteOffMinorUnits
            })
            .ToListAsync(cancellationToken);
        var journalRows = await (from line in db.JournalLines.AsNoTracking()
                                 join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                                 join transaction in db.FinancialTransactions.AsNoTracking() on entry.TransactionId equals transaction.Id
                                 where line.InstitutionId == institutionId && transaction.InstitutionId == institutionId
                                 select new { line.Component, line.DebitMinorUnits, line.CreditMinorUnits })
            .ToListAsync(cancellationToken);

        var principalSubledger = loanRows.Sum(item => item.DisbursedPrincipalMinorUnits - item.RepaidPrincipalMinorUnits - item.WrittenOffPrincipalMinorUnits);
        var provisionSubledger = loanRows.Sum(item => item.ProvisionedMinorUnits);
        var accruedInterestSubledger = loanRows.Sum(item => item.AccruedInterestMinorUnits);
        var writtenOffSubledger = loanRows.Sum(item => item.WrittenOffPrincipalMinorUnits);
        var recoverySubledger = loanRows.Sum(item => item.RecoveredAfterWriteOffMinorUnits);
        var principalJournal = journalRows.Where(item => string.Equals(item.Component, "Principal", StringComparison.OrdinalIgnoreCase))
            .Sum(item => item.DebitMinorUnits - item.CreditMinorUnits);
        var writeOffJournal = -journalRows.Where(item => string.Equals(item.Component, "WriteOffPrincipal", StringComparison.OrdinalIgnoreCase))
            .Sum(item => item.DebitMinorUnits - item.CreditMinorUnits);
        principalJournal -= writeOffJournal;
        var provisionJournal = -journalRows.Where(item => string.Equals(item.Component, "ProvisionLiability", StringComparison.OrdinalIgnoreCase))
            .Sum(item => item.DebitMinorUnits - item.CreditMinorUnits);
        var accruedInterestJournal = journalRows.Where(item => string.Equals(item.Component, "InterestReceivable", StringComparison.OrdinalIgnoreCase))
            .Sum(item => item.DebitMinorUnits - item.CreditMinorUnits);
        var recoveryJournal = -journalRows.Where(item => string.Equals(item.Component, "RecoveryIncome", StringComparison.OrdinalIgnoreCase))
            .Sum(item => item.DebitMinorUnits - item.CreditMinorUnits);

        var loanJournalLines = journalRows.Count(item =>
            string.Equals(item.Component, "Principal", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(item.Component, "WriteOffPrincipal", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(item.Component, "ProvisionLiability", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(item.Component, "InterestReceivable", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(item.Component, "RecoveryIncome", StringComparison.OrdinalIgnoreCase));
        return new LoanLedgerReconciliationView(
            principalSubledger, principalJournal, principalSubledger - principalJournal,
            provisionSubledger, provisionJournal, provisionSubledger - provisionJournal,
            accruedInterestSubledger, accruedInterestJournal, accruedInterestSubledger - accruedInterestJournal,
            writtenOffSubledger, writeOffJournal, writtenOffSubledger - writeOffJournal,
            recoverySubledger, recoveryJournal, recoverySubledger - recoveryJournal,
            loanRows.Count, loanJournalLines);
    }

    public async Task<PostingOptionsView> GetPostingOptionsAsync(
        Guid institutionId, CancellationToken cancellationToken)
    {
        var ledgers = await (from ledger in db.CoaLedgers.AsNoTracking()
                             join ledgerGroup in db.CoaGroups.AsNoTracking() on ledger.GroupId equals ledgerGroup.Id
                             where ledger.InstitutionId == institutionId && ledger.IsActive &&
                                 ledgerGroup.InstitutionId == institutionId && ledgerGroup.IsActive
                             orderby ledger.Code
                             select new CoaOption(ledger.Id, ledger.Code, ledger.Name, ledgerGroup.GroupType))
            .ToListAsync(cancellationToken);
        var cashBank = await db.CashBankAccounts.AsNoTracking()
            .Where(account => account.InstitutionId == institutionId)
            .OrderBy(account => account.AccountCode)
            .Select(account => new CashBankOption(account.Id, account.AccountNumber, account.Name, account.Type, account.AccountCode))
            .ToListAsync(cancellationToken);
        var taxRates = await db.TaxRates.AsNoTracking()
            .Where(rate => rate.InstitutionId == institutionId)
            .OrderBy(rate => rate.Code)
            .Select(rate => new TaxOption(rate.Id, rate.Code, rate.Name, rate.Components.Sum(component => component.Rate),
                rate.Components.Select(component => new TaxComponentOption(component.Name, component.Code, component.LedgerCode)).ToList()))
            .ToListAsync(cancellationToken);
        var interBranchLedgerId = await db.AccountingSettings.AsNoTracking()
            .Where(settings => settings.InstitutionId == institutionId)
            .Select(settings => settings.InterBranchLedgerId)
            .SingleOrDefaultAsync(cancellationToken);
        return new PostingOptionsView(ledgers, cashBank, taxRates, interBranchLedgerId);
    }

    public async Task<(LoanRepaymentQuote? Quote, string? Error)> GetLoanRepaymentQuoteAsync(
        BranchScope scope, Guid loanAccountId, long amountMinorUnits, DateOnly valueDate,
        CancellationToken cancellationToken)
    {
        if (amountMinorUnits <= 0) return (null, "Enter a repayment amount greater than zero.");
        var loan = await db.LoanAccounts.AsNoTracking().SingleOrDefaultAsync(
            item => item.Id == loanAccountId && item.InstitutionId == scope.InstitutionId, cancellationToken);
        if (loan is null || !scope.Allows(loan.BranchId)) return (null, "Loan account not found in your branch scope.");
        if (loan.Status is not ("ACTIVE" or "DISBURSED" or "DELINQUENT"))
            return (null, "This loan is not open for repayment.");
        var chronologyError = await ValidateRepaymentChronologyAsync(
            scope.InstitutionId, loan.Id, valueDate, cancellationToken);
        if (chronologyError is not null) return (null, chronologyError);
        var schedules = await db.LoanScheduleInstallments.AsNoTracking()
            .Where(item => item.InstitutionId == scope.InstitutionId && item.LoanAccountId == loan.Id)
            .OrderBy(item => item.DueDate).ThenBy(item => item.Sequence).ToListAsync(cancellationToken);
        if (schedules.Count == 0 && loan.DisbursedPrincipalMinorUnits > loan.RepaidPrincipalMinorUnits)
        {
            var repaired = await RepairMissingScheduleAsync(scope.InstitutionId, loan, persist: true, cancellationToken);
            if (repaired.Error is not null) return (null, repaired.Error);
            schedules = repaired.Schedule.ToList();
        }
        if (!LoanScheduleCalculator.HasOutstandingScheduledBalance(schedules))
            return (null, "This loan has no outstanding repayment schedule to allocate against.");
        try
        {
            var allocation = LoanScheduleCalculator.AllocateRepayment(
                schedules, loan.RepaymentStrategy, amountMinorUnits, valueDate,
                loan.AdvancePaymentStrategy, loan.AdvancePaymentsAdjustment);
            return (new LoanRepaymentQuote(loan.Id, amountMinorUnits, allocation.Principal,
                allocation.Interest, allocation.Charges, allocation.Penalties,
                valueDate.ToString("yyyy-MM-dd"), allocation.Excess), null);
        }
        catch (InvalidOperationException exception)
        {
            return (null, exception.Message);
        }
    }

    private async Task<string?> ValidateManagementFeeConfigurationAsync(
        Guid institutionId, LoanAccount loan, CancellationToken cancellationToken)
    {
        var rate = loan.ManagementFeeRatePercent;
        var ledgerId = loan.ManagementFeeLedgerId;
        // No management fee configured (both null) is valid - no fee will be charged.
        if (rate is null && ledgerId is null)
            return null;
        // If one is set but not the other, it is incomplete.
        if (rate is null || ledgerId is null)
            return "The loan management fee terms are incomplete or invalid.";
        if (rate < 0 || rate > 100)
            return "The loan management fee terms are incomplete or invalid.";

        var incomeGroupTypes = CoaGroupTypes.For(CoaAccountClass.Income);
        var isActiveIncomeLedger = await (from ledger in db.CoaLedgers.AsNoTracking()
                                          join incomeGroup in db.CoaGroups.AsNoTracking() on ledger.GroupId equals incomeGroup.Id
                                          where ledger.Id == ledgerId && ledger.InstitutionId == institutionId &&
                                                ledger.IsActive && incomeGroup.InstitutionId == institutionId &&
                                                incomeGroup.IsActive && incomeGroupTypes.Contains(incomeGroup.GroupType)
                                          select ledger.Id).AnyAsync(cancellationToken);
        return isActiveIncomeLedger
            ? null
            : "The loan management fee ledger must be active and classified as income.";
    }

    private static long CalculateManagementFeeMinorUnits(long approvedPrincipalMinorUnits, decimal ratePercent) =>
        decimal.ToInt64(decimal.Round(
            approvedPrincipalMinorUnits * ratePercent / 100m, 0, MidpointRounding.AwayFromZero));

    private async Task<string?> ValidateSavingsPostingAsync(
        BranchScope scope, CreateTransactionRequest request, CancellationToken cancellationToken)
    {
        var isSavingsDeposit = string.Equals(request.Type, "Savings Deposit", StringComparison.OrdinalIgnoreCase);
        var isSavingsWithdrawal = string.Equals(request.Type, "Savings Withdrawal", StringComparison.OrdinalIgnoreCase);
        var isOutgoingTransfer = string.Equals(request.Type, "Account Transfer", StringComparison.OrdinalIgnoreCase)
            || string.Equals(request.Type, "Inter-Branch Transfer Out", StringComparison.OrdinalIgnoreCase);
        if ((isSavingsDeposit || isSavingsWithdrawal) && request.SavingsAccountId is null)
            return "Select a savings account for this transaction.";
        if (request.SavingsAccountId is { } savingsId)
        {
            var account = await db.SavingsAccounts.AsNoTracking()
                .FirstOrDefaultAsync(a => a.Id == savingsId && a.InstitutionId == scope.InstitutionId, cancellationToken);
            if (account is null) return "Savings account not found.";
            if (!string.Equals(account.Status, "Active", StringComparison.OrdinalIgnoreCase))
                return "Savings account is not active.";
            if ((isSavingsWithdrawal || isOutgoingTransfer) &&
                string.Equals(account.DormancyStatus, "DORMANT", StringComparison.OrdinalIgnoreCase))
                return "This savings account is dormant and must be reactivated before withdrawals.";
            var client = await db.Clients.AsNoTracking()
                .FirstOrDefaultAsync(c => c.Id == account.ClientId && c.InstitutionId == scope.InstitutionId, cancellationToken);
            if (client is null) return "The member that owns this savings account was not found.";
            if (!string.Equals(client.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
                return "The member that owns this savings account is not active.";
            if (client.BranchId is { } clientBranchId && !scope.Allows(clientBranchId))
                return "Savings account is outside your branch scope.";
            if (request.AmountMinorUnits <= 0) return "Savings transaction amount must be positive.";
            if (isSavingsDeposit || isSavingsWithdrawal)
            {
                var product = await db.SavingsProducts.AsNoTracking()
                    .SingleOrDefaultAsync(item => item.Id == account.ProductId && item.InstitutionId == scope.InstitutionId, cancellationToken);
                if (product is not null)
                {
                    if (product.MinimumTransactionAmount > 0)
                    {
                        var minMinor = decimal.ToInt64(decimal.Round(product.MinimumTransactionAmount * 100m, 0, MidpointRounding.AwayFromZero));
                        if (request.AmountMinorUnits < minMinor)
                            return $"Transaction amount is below the product minimum of {product.MinimumTransactionAmount:N2}.";
                    }
                    if (product.MaximumTransactionAmount > 0)
                    {
                        var maxMinor = decimal.ToInt64(decimal.Round(product.MaximumTransactionAmount * 100m, 0, MidpointRounding.AwayFromZero));
                        if (request.AmountMinorUnits > maxMinor)
                            return $"Transaction amount exceeds the product maximum of {product.MaximumTransactionAmount:N2}.";
                    }
                }
                var control = product is null || string.IsNullOrWhiteSpace(product.GeneralLedgerCode) ? null :
                    await db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(item =>
                        item.InstitutionId == scope.InstitutionId && item.Code == product.GeneralLedgerCode && item.IsActive, cancellationToken);
                if (control is not null)
                {
                    var savingsDebit = isSavingsWithdrawal;
                    var cashDebit = isSavingsDeposit;
                    var savingsLines = request.Lines.Where(line =>
                        string.Equals(line.Component, "Savings", StringComparison.OrdinalIgnoreCase)).ToList();
                    if (!HasComponent(request.Lines, "Savings", request.AmountMinorUnits, savingsDebit) ||
                        !HasComponent(request.Lines, "Cash", request.AmountMinorUnits, cashDebit) ||
                        savingsLines.Any(line => line.LedgerId != control.Id))
                        return "Savings journal components must match the transaction amount and the product control ledger.";
                }
            }
            if (request.LoanPosting?.Operation == "REPAYMENT")
            {
                var product = await db.SavingsProducts.AsNoTracking()
                    .SingleOrDefaultAsync(item => item.Id == account.ProductId && item.InstitutionId == scope.InstitutionId, cancellationToken);
                var control = product is null || string.IsNullOrWhiteSpace(product.GeneralLedgerCode) ? null :
                    await db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(item =>
                        item.InstitutionId == scope.InstitutionId && item.Code == product.GeneralLedgerCode && item.IsActive, cancellationToken);
                if (control is null || !HasComponent(request.Lines, "Savings", request.AmountMinorUnits, true) ||
                    request.Lines.Any(line => string.Equals(line.Component, "Cash", StringComparison.OrdinalIgnoreCase)) ||
                    request.Lines.Where(line => string.Equals(line.Component, "Savings", StringComparison.OrdinalIgnoreCase))
                        .Any(line => line.LedgerId != control.Id))
                    return "A savings-funded loan repayment must debit the active savings control ledger for the exact repayment amount.";
            }
            if (request.SharePosting is { } shareOp)
            {
                var op = shareOp.Operation.Trim().ToUpperInvariant();
                var product = await db.SavingsProducts.AsNoTracking()
                    .SingleOrDefaultAsync(item => item.Id == account.ProductId && item.InstitutionId == scope.InstitutionId, cancellationToken);
                var control = product is null || string.IsNullOrWhiteSpace(product.GeneralLedgerCode) ? null :
                    await db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(item =>
                        item.InstitutionId == scope.InstitutionId && item.Code == product.GeneralLedgerCode && item.IsActive, cancellationToken);
                var savingsDebit = op == "PURCHASE";
                if (control is null || !HasComponent(request.Lines, "Savings", request.AmountMinorUnits, savingsDebit) ||
                    request.Lines.Where(line => string.Equals(line.Component, "Savings", StringComparison.OrdinalIgnoreCase))
                        .Any(line => line.LedgerId != control.Id))
                    return "The savings-linked share transaction must post to the active savings product control ledger for the exact amount.";
            }
        }
        if (request.DestinationSavingsAccountId is { } destSavingsId)
        {
            var dest = await db.SavingsAccounts.AsNoTracking()
                .FirstOrDefaultAsync(a => a.Id == destSavingsId && a.InstitutionId == scope.InstitutionId, cancellationToken);
            if (dest is null) return "Destination savings account not found.";
            if (!string.Equals(dest.Status, "Active", StringComparison.OrdinalIgnoreCase))
                return "Destination savings account is not active.";
            var destClient = await db.Clients.AsNoTracking()
                .FirstOrDefaultAsync(c => c.Id == dest.ClientId && c.InstitutionId == scope.InstitutionId, cancellationToken);
            if (destClient is null || !string.Equals(destClient.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
                return "The member that owns the destination savings account is not active.";
            var destProduct = await db.SavingsProducts.AsNoTracking()
                .SingleOrDefaultAsync(item => item.Id == dest.ProductId && item.InstitutionId == scope.InstitutionId, cancellationToken);
            var destControl = destProduct is null || string.IsNullOrWhiteSpace(destProduct.GeneralLedgerCode) ? null :
                await db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(item =>
                    item.InstitutionId == scope.InstitutionId && item.Code == destProduct.GeneralLedgerCode && item.IsActive, cancellationToken);
            if (destControl is null ||
                !request.Lines.Any(line => line.LedgerId == destControl.Id && line.CreditMinorUnits == request.AmountMinorUnits && line.DebitMinorUnits == 0))
                return "Destination savings transfer must credit the active destination savings control ledger for the exact amount.";
        }
        return null;
    }

    private async Task<string?> ValidateSharePostingAsync(
        BranchScope scope, Guid branchId, CreateTransactionRequest request, CancellationToken cancellationToken)
    {
        if (request.SharePosting is not { } posting) return null;
        var op = posting.Operation?.Trim().ToUpperInvariant() ?? "";
        var now = clock.GetUtcNow();
        if (op is "PURCHASE" or "REDEMPTION")
        {
            if (posting.ShareAccountId is not { } shareAccountId || shareAccountId == Guid.Empty)
                return "Select a share account for this transaction.";
            if (posting.Units <= 0)
                return "Share units must be greater than zero.";
            var account = await db.ShareAccounts.AsNoTracking().SingleOrDefaultAsync(
                a => a.Id == shareAccountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
            if (account is null) return "Share account not found.";
            if (account.BranchId is { } accountBranch && (!scope.Allows(accountBranch) || accountBranch != branchId))
                return "The share account is outside your granted branch scope.";
            if (!string.Equals(account.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
                return "Only an active share account can post share transactions.";
            if (account.ShareProductId is not { } productId)
                return "Link the share account to an active share product before posting.";
            var product = await db.ShareProducts.AsNoTracking().SingleOrDefaultAsync(
                p => p.Id == productId && p.InstitutionId == scope.InstitutionId && p.IsActive, cancellationToken);
            if (product is null) return "The share product is missing or inactive.";

            long expectedAmount;
            try { expectedAmount = checked(posting.Units * product.ParValueMinorUnits); }
            catch (OverflowException) { return "Share transaction amount exceeds the supported range."; }
            if (request.AmountMinorUnits != expectedAmount)
                return $"Share transaction amount must equal {posting.Units} x {product.ParValueMinorUnits} ({expectedAmount} minor units).";

            if (op == "PURCHASE")
            {
                if (product.MaximumUnits > 0 && account.Units + posting.Units > product.MaximumUnits)
                    return $"Share purchase would exceed the maximum of {product.MaximumUnits} units.";
                if (!request.Lines.Any(line => line.LedgerId == product.ShareCapitalLedgerId && line.CreditMinorUnits == expectedAmount && line.DebitMinorUnits == 0))
                    return "Share purchase must credit the product Share Capital ledger for the exact amount.";
            }
            else
            {
                if (posting.Units > account.Units)
                    return "Insufficient share units available to redeem.";
                if (account.Units - posting.Units < product.MinimumUnits)
                    return $"Redemption would reduce shares below the minimum of {product.MinimumUnits} units.";
                if (expectedAmount > account.TotalPaidMinorUnits)
                    return "Insufficient paid share balance to redeem.";
                if (product.LockInDays > 0 && now < account.CreatedAt.AddDays(product.LockInDays))
                    return $"Shares are still within the {product.LockInDays}-day lock-in period.";
                var coverError = await ShareAccountService.CheckLoanShareCoverAsync(
                    db, scope.InstitutionId, account.ClientId, account.Id, expectedAmount, cancellationToken);
                if (coverError is not null) return coverError;
                if (!request.Lines.Any(line => line.LedgerId == product.ShareCapitalLedgerId && line.DebitMinorUnits == expectedAmount && line.CreditMinorUnits == 0))
                    return "Share redemption must debit the product Share Capital ledger for the exact amount.";
            }
            return null;
        }

        if (op == "TRANSFER")
        {
            if (posting.ShareAccountId is not { } sourceId || sourceId == Guid.Empty ||
                posting.CounterpartyShareAccountId is not { } targetId || targetId == Guid.Empty ||
                sourceId == targetId)
                return "Select distinct source and target share accounts.";
            if (posting.Units <= 0)
                return "Transfer units must be greater than zero.";

            var source = await db.ShareAccounts.AsNoTracking().SingleOrDefaultAsync(
                a => a.Id == sourceId && a.InstitutionId == scope.InstitutionId, cancellationToken);
            var target = await db.ShareAccounts.AsNoTracking().SingleOrDefaultAsync(
                a => a.Id == targetId && a.InstitutionId == scope.InstitutionId, cancellationToken);
            if (source is null || target is null)
                return "Source or target share account was not found.";
            if (source.BranchId is null || !scope.Allows(source.BranchId) || source.BranchId != branchId ||
                target.BranchId is null || !scope.Allows(target.BranchId))
                return "Both share accounts must be within your granted branch scope.";
            if (!string.Equals(source.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase) ||
                !string.Equals(target.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
                return "Both share accounts must be active.";
            if (source.ShareProductId is not { } productId || source.ShareProductId != target.ShareProductId)
                return "Share transfers require both accounts to use the same share product.";

            var product = await db.ShareProducts.AsNoTracking().SingleOrDefaultAsync(
                p => p.Id == productId && p.InstitutionId == scope.InstitutionId && p.IsActive, cancellationToken);
            if (product is null)
                return "The linked share product is missing or inactive.";
            if (product.LockInDays > 0 && now < source.CreatedAt.AddDays(product.LockInDays))
                return $"Shares are still within the {product.LockInDays}-day lock-in period.";
            if (posting.Units > source.Units)
                return "Insufficient share units to transfer.";
            if (source.Units - posting.Units < product.MinimumUnits)
                return $"Transfer would reduce the source account below the minimum of {product.MinimumUnits} units.";
            if (product.MaximumUnits > 0 && target.Units + posting.Units > product.MaximumUnits)
                return $"Transfer would exceed the target account maximum of {product.MaximumUnits} units.";

            long expectedAmount;
            try { expectedAmount = checked(posting.Units * product.ParValueMinorUnits); }
            catch (OverflowException) { return "Transfer amount exceeds the supported range."; }
            if (request.AmountMinorUnits != expectedAmount)
                return $"Share transfer amount must equal {posting.Units} x {product.ParValueMinorUnits} ({expectedAmount} minor units).";
            if (expectedAmount > source.TotalPaidMinorUnits)
                return "Source share account paid balance is insufficient for this transfer.";

            var coverError = await ShareAccountService.CheckLoanShareCoverAsync(
                db, scope.InstitutionId, source.ClientId, source.Id, expectedAmount, cancellationToken);
            if (coverError is not null) return coverError;

            if (!request.Lines.Any(line => line.LedgerId == product.ShareCapitalLedgerId && line.DebitMinorUnits == expectedAmount && line.CreditMinorUnits == 0) ||
                !request.Lines.Any(line => line.LedgerId == product.ShareCapitalLedgerId && line.CreditMinorUnits == expectedAmount && line.DebitMinorUnits == 0))
                return "Share transfer must debit and credit the product Share Capital ledger for the exact amount.";
            return null;
        }

        if (op == "DIVIDEND_DECLARATION")
        {
            if (posting.DividendDeclarationId is not { } declarationId)
                return "A dividend declaration ID is required.";
            var declaration = await db.ShareDividendDeclarations.AsNoTracking().SingleOrDefaultAsync(
                d => d.Id == declarationId && d.InstitutionId == scope.InstitutionId, cancellationToken);
            if (declaration is null || declaration.Status != "PENDING_APPROVAL")
                return "Dividend declaration not found or not pending approval.";
            var product = await db.ShareProducts.AsNoTracking().SingleOrDefaultAsync(
                p => p.Id == declaration.ShareProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
            if (product?.RetainedEarningsLedgerId is not { } retainedEarningsId ||
                product.DividendPayableLedgerId is not { } dividendPayableId)
                return "Share product is missing Retained Earnings or Dividend Payable ledger mapping.";
            if (request.AmountMinorUnits != declaration.TotalPayoutMinorUnits)
                return "Dividend declaration amount does not match the calculated total payout.";
            if (!request.Lines.Any(line => line.LedgerId == retainedEarningsId && line.DebitMinorUnits == declaration.TotalPayoutMinorUnits && line.CreditMinorUnits == 0) ||
                !request.Lines.Any(line => line.LedgerId == dividendPayableId && line.CreditMinorUnits == declaration.TotalPayoutMinorUnits && line.DebitMinorUnits == 0))
                return "Dividend declaration must debit Retained Earnings and credit Dividend Payable for the exact total.";
            return null;
        }

        if (op == "DIVIDEND_PAYOUT")
        {
            if (posting.DividendDeclarationId is not { } declarationId || posting.DividendPayoutId is not { } payoutId)
                return "Dividend declaration and payout IDs are required.";
            var declaration = await db.ShareDividendDeclarations.AsNoTracking().SingleOrDefaultAsync(
                d => d.Id == declarationId && d.InstitutionId == scope.InstitutionId, cancellationToken);
            if (declaration is null || declaration.Status != "APPROVED")
                return "Dividend declaration must be approved before payouts.";
            var payout = await db.ShareDividendPayouts.AsNoTracking().SingleOrDefaultAsync(
                p => p.Id == payoutId && p.DeclarationId == declarationId && p.InstitutionId == scope.InstitutionId, cancellationToken);
            if (payout is null || payout.Status != "PENDING")
                return "Dividend payout not found or already paid.";
            var product = await db.ShareProducts.AsNoTracking().SingleOrDefaultAsync(
                p => p.Id == declaration.ShareProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
            if (product?.DividendPayableLedgerId is not { } dividendPayableId)
                return "Share product is missing its Dividend Payable ledger mapping.";
            if (request.AmountMinorUnits != payout.AmountMinorUnits)
                return "Dividend payout amount does not match the approved payout line.";
            if (!request.Lines.Any(line => line.LedgerId == dividendPayableId && line.DebitMinorUnits == payout.AmountMinorUnits && line.CreditMinorUnits == 0))
                return "Dividend payout must debit Dividend Payable for the exact payout amount.";
            return null;
        }

        return $"Unsupported share operation '{posting.Operation}'.";
    }

    private async Task<string?> ApplySharePostingAsync(
        BranchScope scope, FinancialTransaction transaction, IReadOnlyList<PostingLineInput> lines,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(transaction.ShareOperation)) return null;
        var op = transaction.ShareOperation.Trim().ToUpperInvariant();
        var now = clock.GetUtcNow();
        _ = lines;

        if (op is "PURCHASE" or "REDEMPTION")
        {
            if (transaction.ShareAccountId is not { } shareAccountId)
                return "Share account is missing from this transaction.";
            var account = await db.ShareAccounts.SingleOrDefaultAsync(
                a => a.Id == shareAccountId && a.InstitutionId == scope.InstitutionId, cancellationToken);
            if (account is null) return "Share account is no longer available.";
            if (!string.Equals(account.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
                return "Share account is no longer active.";
            if (account.ShareProductId is not { } productId)
                return "Share account is no longer linked to a share product.";
            var product = await db.ShareProducts.AsNoTracking().SingleOrDefaultAsync(
                p => p.Id == productId && p.InstitutionId == scope.InstitutionId && p.IsActive, cancellationToken);
            if (product is null) return "The linked share product is no longer active.";

            if (op == "PURCHASE")
            {
                if (product.MaximumUnits > 0 && account.Units + transaction.ShareUnits > product.MaximumUnits)
                    return $"Share purchase would exceed the maximum of {product.MaximumUnits} units.";
                account.Units = checked(account.Units + transaction.ShareUnits);
                account.TotalPaidMinorUnits = checked(account.TotalPaidMinorUnits + transaction.AmountMinorUnits);
            }
            else
            {
                if (transaction.ShareUnits > account.Units || transaction.AmountMinorUnits > account.TotalPaidMinorUnits)
                    return "Insufficient share units or balance to complete redemption.";
                if (account.Units - transaction.ShareUnits < product.MinimumUnits)
                    return $"Redemption would reduce shares below the minimum of {product.MinimumUnits} units.";
                var coverError = await ShareAccountService.CheckLoanShareCoverAsync(
                    db, scope.InstitutionId, account.ClientId, account.Id, transaction.AmountMinorUnits, cancellationToken);
                if (coverError is not null) return coverError;
                account.Units -= transaction.ShareUnits;
                account.TotalPaidMinorUnits -= transaction.AmountMinorUnits;
            }
            account.UpdatedAt = now;
            db.ShareTransactions.Add(new ShareTransaction
            {
                Id = Guid.NewGuid(),
                InstitutionId = scope.InstitutionId,
                ShareAccountId = account.Id,
                Type = op,
                Units = transaction.ShareUnits,
                AmountMinorUnits = transaction.AmountMinorUnits,
                Reference = transaction.SourceReference,
                FinancialTransactionId = transaction.Id,
                Status = "POSTED",
                ActorUserId = scope.UserId,
                ValueDate = transaction.ValueDate,
                CreatedAt = now
            });
            db.AuditEvents.Add(AuditEvent.Record(
                scope.InstitutionId, scope.UserId, op == "PURCHASE" ? "share-purchase-posted" : "share-redemption-posted",
                "success", "share-service", now, "ShareAccount", account.Id.ToString(), transaction.SourceReference));
            return null;
        }

        if (op == "TRANSFER")
        {
            if (transaction.ShareAccountId is not { } sourceId ||
                transaction.CounterpartyShareAccountId is not { } targetId ||
                sourceId == targetId)
                return "Source or target share account is missing from this transfer.";
            var source = await db.ShareAccounts.SingleOrDefaultAsync(
                a => a.Id == sourceId && a.InstitutionId == scope.InstitutionId, cancellationToken);
            var target = await db.ShareAccounts.SingleOrDefaultAsync(
                a => a.Id == targetId && a.InstitutionId == scope.InstitutionId, cancellationToken);
            if (source is null || target is null)
                return "Source or target share account is no longer available.";
            if (!string.Equals(source.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase) ||
                !string.Equals(target.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
                return "Both share accounts must remain active to post a transfer.";
            if (source.ShareProductId is not { } productId || source.ShareProductId != target.ShareProductId)
                return "Share accounts no longer share the same product.";
            var product = await db.ShareProducts.AsNoTracking().SingleOrDefaultAsync(
                p => p.Id == productId && p.InstitutionId == scope.InstitutionId && p.IsActive, cancellationToken);
            if (product is null)
                return "The linked share product is no longer active.";
            if (product.LockInDays > 0 && now < source.CreatedAt.AddDays(product.LockInDays))
                return $"Shares are still within the {product.LockInDays}-day lock-in period.";
            if (transaction.ShareUnits <= 0 || transaction.ShareUnits > source.Units || transaction.AmountMinorUnits > source.TotalPaidMinorUnits)
                return "Insufficient share units or balance to complete transfer.";
            if (source.Units - transaction.ShareUnits < product.MinimumUnits)
                return $"Transfer would reduce the source account below the minimum of {product.MinimumUnits} units.";
            if (product.MaximumUnits > 0 && target.Units + transaction.ShareUnits > product.MaximumUnits)
                return $"Transfer would exceed the target account maximum of {product.MaximumUnits} units.";
            var coverError = await ShareAccountService.CheckLoanShareCoverAsync(
                db, scope.InstitutionId, source.ClientId, source.Id, transaction.AmountMinorUnits, cancellationToken);
            if (coverError is not null) return coverError;

            source.Units -= transaction.ShareUnits;
            source.TotalPaidMinorUnits -= transaction.AmountMinorUnits;
            source.UpdatedAt = now;
            target.Units = checked(target.Units + transaction.ShareUnits);
            target.TotalPaidMinorUnits = checked(target.TotalPaidMinorUnits + transaction.AmountMinorUnits);
            target.UpdatedAt = now;

            db.ShareTransactions.AddRange(
                new ShareTransaction
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = scope.InstitutionId,
                    ShareAccountId = source.Id,
                    Type = "TRANSFER_OUT",
                    Units = transaction.ShareUnits,
                    AmountMinorUnits = transaction.AmountMinorUnits,
                    CounterpartyAccountId = target.Id,
                    Reference = transaction.SourceReference,
                    FinancialTransactionId = transaction.Id,
                    Status = "POSTED",
                    ActorUserId = scope.UserId,
                    ValueDate = transaction.ValueDate,
                    CreatedAt = now
                },
                new ShareTransaction
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = scope.InstitutionId,
                    ShareAccountId = target.Id,
                    Type = "TRANSFER_IN",
                    Units = transaction.ShareUnits,
                    AmountMinorUnits = transaction.AmountMinorUnits,
                    CounterpartyAccountId = source.Id,
                    Reference = transaction.SourceReference,
                    FinancialTransactionId = transaction.Id,
                    Status = "POSTED",
                    ActorUserId = scope.UserId,
                    ValueDate = transaction.ValueDate,
                    CreatedAt = now
                });
            db.AuditEvents.Add(AuditEvent.Record(
                scope.InstitutionId, scope.UserId, "share-transfer-posted", "success", "share-service", now,
                "ShareAccount", source.Id.ToString(), $"{transaction.SourceReference} ({transaction.ShareUnits} units -> {target.AccountNumber})"));
            return null;
        }

        if (op == "DIVIDEND_DECLARATION")
        {
            if (transaction.ShareDividendDeclarationId is not { } declarationId)
                return "Dividend declaration is missing from this transaction.";
            var declaration = await db.ShareDividendDeclarations.SingleOrDefaultAsync(
                d => d.Id == declarationId && d.InstitutionId == scope.InstitutionId, cancellationToken);
            if (declaration is null || declaration.Status != "PENDING_APPROVAL")
                return "Dividend declaration is no longer pending approval.";
            declaration.Status = "APPROVED";
            declaration.CheckerUserId = scope.UserId;
            declaration.ApprovedAt = now;
            db.AuditEvents.Add(AuditEvent.Record(
                scope.InstitutionId, scope.UserId, "share-dividend-approved", "success", "share-service", now,
                "ShareDividendDeclaration", declaration.Id.ToString(), transaction.SourceReference));
            return null;
        }

        if (op == "DIVIDEND_PAYOUT")
        {
            if (transaction.ShareDividendDeclarationId is not { } declarationId ||
                transaction.ShareDividendPayoutId is not { } payoutId)
                return "Dividend declaration or payout is missing from this transaction.";
            var declaration = await db.ShareDividendDeclarations.SingleOrDefaultAsync(
                d => d.Id == declarationId && d.InstitutionId == scope.InstitutionId, cancellationToken);
            var payout = await db.ShareDividendPayouts.SingleOrDefaultAsync(
                p => p.Id == payoutId && p.DeclarationId == declarationId && p.InstitutionId == scope.InstitutionId, cancellationToken);
            if (declaration is null || payout is null || declaration.Status != "APPROVED" || payout.Status != "PENDING")
                return "Dividend payout is no longer eligible to post.";
            payout.Status = "PAID";
            payout.PayoutTransactionId = transaction.Id;
            payout.PaidAt = now;
            db.ShareTransactions.Add(new ShareTransaction
            {
                Id = Guid.NewGuid(),
                InstitutionId = scope.InstitutionId,
                ShareAccountId = payout.ShareAccountId,
                Type = "DIVIDEND",
                Units = 0,
                AmountMinorUnits = payout.AmountMinorUnits,
                Reference = transaction.SourceReference,
                FinancialTransactionId = transaction.Id,
                Status = "POSTED",
                ActorUserId = scope.UserId,
                ValueDate = transaction.ValueDate,
                CreatedAt = now
            });
            var hasUnpaid = await db.ShareDividendPayouts.AnyAsync(
                p => p.InstitutionId == scope.InstitutionId && p.DeclarationId == declarationId && p.Id != payoutId && p.Status == "PENDING",
                cancellationToken);
            if (!hasUnpaid)
            {
                declaration.Status = "PAID";
                declaration.PaidAt = now;
            }
            db.AuditEvents.Add(AuditEvent.Record(
                scope.InstitutionId, scope.UserId, "share-dividend-paid", "success", "share-service", now,
                "ShareDividendPayout", payout.Id.ToString(), transaction.SourceReference));
            return null;
        }

        return $"Unsupported share operation '{transaction.ShareOperation}'.";
    }

    private async Task<string?> ApplySavingsPostingAsync(
        BranchScope scope, FinancialTransaction transaction, IReadOnlyList<PostingLineInput> lines,
        CancellationToken cancellationToken)
    {
        if (transaction.SavingsAccountId is { } savingsId)
        {
            var account = await db.SavingsAccounts.SingleOrDefaultAsync(
                item => item.Id == savingsId && item.InstitutionId == scope.InstitutionId, cancellationToken);
            if (account is null) return "Savings account is no longer available.";
            if (!string.Equals(account.Status, "Active", StringComparison.OrdinalIgnoreCase))
                return "Savings account is not active.";
            var product = await db.SavingsProducts.AsNoTracking().SingleOrDefaultAsync(
                item => item.Id == account.ProductId && item.InstitutionId == scope.InstitutionId, cancellationToken);
            if (product is null) return "The savings product for this account is no longer available.";
            if (string.IsNullOrWhiteSpace(product.GeneralLedgerCode))
                return "The savings product has no approved general ledger code, so the subsidiary balance cannot be updated.";
            var ledger = await db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(
                item => item.InstitutionId == scope.InstitutionId && item.Code == product.GeneralLedgerCode, cancellationToken);
            if (ledger is null) return "The savings product ledger is not in the approved chart of accounts.";
            var controlLines = transaction.DestinationSavingsAccountId.HasValue
                ? lines.Where(line => line.LedgerId == ledger.Id && line.DebitMinorUnits > 0).ToList()
                : lines.Where(line => line.LedgerId == ledger.Id).ToList();
            if (controlLines.Count == 0)
                return "The transaction does not post to the savings control ledger configured on the product.";
            var delta = checked(controlLines.Sum(line => line.CreditMinorUnits) -
                controlLines.Sum(line => line.DebitMinorUnits));
            var updated = checked(account.BalanceMinorUnits + delta);
            if (updated < 0) return "The withdrawal exceeds the available savings balance.";
            if (delta < 0 && !transaction.EnforcedGuarantorId.HasValue)
            {
                if (updated < account.BlockedAmountMinorUnits)
                    return "The withdrawal exceeds the unblocked savings balance; part of this balance is held for loan guarantees.";
                if (string.Equals(account.DormancyStatus, "DORMANT", StringComparison.OrdinalIgnoreCase))
                    return "This savings account is dormant and must be reactivated before withdrawals.";
                if (product.MinimumBalance > 0)
                {
                    var minBalanceMinor = decimal.ToInt64(decimal.Round(product.MinimumBalance * 100m, 0, MidpointRounding.AwayFromZero));
                    if (updated < minBalanceMinor)
                        return $"The withdrawal would reduce the balance below the product minimum of {product.MinimumBalance:N2}.";
                }
            }
            if (transaction.EnforcedGuarantorId is { } guarantorId)
            {
                var swept = Math.Max(0, -delta);
                var guarantor = await db.LoanGuarantors.SingleOrDefaultAsync(
                    g => g.Id == guarantorId && g.InstitutionId == scope.InstitutionId, cancellationToken);
                if (guarantor is null || guarantor.Status != "ACTIVE")
                    return "The guarantor hold is no longer active.";
                account.BlockedAmountMinorUnits = Math.Max(0, account.BlockedAmountMinorUnits - swept);
                guarantor.EnforcedAmountMinorUnits = checked(guarantor.EnforcedAmountMinorUnits + swept);
                if (guarantor.EnforcedAmountMinorUnits >= guarantor.GuaranteedAmountMinorUnits)
                {
                    guarantor.Status = "ENFORCED";
                    guarantor.ReleasedAt = clock.GetUtcNow();
                }
                db.AuditEvents.Add(AuditEvent.Record(
                    scope.InstitutionId, scope.UserId, "guarantor-enforced", "success", "guarantor-service",
                    clock.GetUtcNow(), "LoanGuarantor", guarantor.Id.ToString(), $"Swept {swept} minor units"));
            }
            account.BalanceMinorUnits = updated;
            account.LastActivityDate = transaction.ValueDate;
            if (string.Equals(account.DormancyStatus, "INACTIVE", StringComparison.OrdinalIgnoreCase))
                account.DormancyStatus = "ACTIVE";
        }
        if (transaction.DestinationSavingsAccountId is { } destId)
        {
            var dest = await db.SavingsAccounts.SingleOrDefaultAsync(
                item => item.Id == destId && item.InstitutionId == scope.InstitutionId, cancellationToken);
            if (dest is null) return "Destination savings account is no longer available.";
            if (!string.Equals(dest.Status, "Active", StringComparison.OrdinalIgnoreCase))
                return "Destination savings account is not active.";
            var destProduct = await db.SavingsProducts.AsNoTracking().SingleOrDefaultAsync(
                item => item.Id == dest.ProductId && item.InstitutionId == scope.InstitutionId, cancellationToken);
            if (destProduct is null || string.IsNullOrWhiteSpace(destProduct.GeneralLedgerCode))
                return "Destination savings product is missing its approved general ledger code.";
            var destLedger = await db.CoaLedgers.AsNoTracking().SingleOrDefaultAsync(
                item => item.InstitutionId == scope.InstitutionId && item.Code == destProduct.GeneralLedgerCode, cancellationToken);
            if (destLedger is null) return "Destination savings product ledger is not in the approved chart of accounts.";
            var creditLine = lines.FirstOrDefault(line => line.LedgerId == destLedger.Id && line.CreditMinorUnits > 0);
            if (creditLine is null)
                return "The transaction does not credit the destination savings control ledger.";
            dest.BalanceMinorUnits = checked(dest.BalanceMinorUnits + creditLine.CreditMinorUnits);
            dest.LastActivityDate = transaction.ValueDate;
            if (string.Equals(dest.DormancyStatus, "INACTIVE", StringComparison.OrdinalIgnoreCase))
                dest.DormancyStatus = "ACTIVE";
        }
        return null;
    }

    private async Task<string?> ValidateLoanPostingAsync(
        BranchScope scope, Guid branchId, CreateTransactionRequest request,
        LoanPostingValidationState state, CancellationToken cancellationToken)
    {
        if (request.LoanPosting is not { } posting) return null;
        if (posting.LoanAccountId == Guid.Empty) return "Select a saved loan account.";
        if (new[] { posting.PrincipalMinorUnits, posting.InterestMinorUnits, posting.ChargesMinorUnits,
                posting.PenaltiesMinorUnits, posting.ManagementFeeMinorUnits }.Any(value => value < 0))
            return "Loan allocation amounts cannot be negative.";
        var loan = await db.LoanAccounts.Include(item => item.Charges).SingleOrDefaultAsync(
            item => item.Id == posting.LoanAccountId && item.InstitutionId == scope.InstitutionId, cancellationToken);
        if (loan is null) return "Loan account not found in this institution.";
        if (!scope.Allows(loan.BranchId) || (loan.BranchId is { } assignedBranch && assignedBranch != branchId))
            return "The loan account is outside your granted branch scope.";
        if (string.Equals(posting.Operation, "DISBURSEMENT", StringComparison.OrdinalIgnoreCase) &&
            loan.DisbursedPrincipalMinorUnits == 0 &&
            (string.Equals(loan.Status, "NEW", StringComparison.OrdinalIgnoreCase) ||
             string.Equals(loan.Status, "APPROVED", StringComparison.OrdinalIgnoreCase)))
        {
            var configuredCharges = await db.LoanProductCharges.AsNoTracking()
                .Where(charge => charge.LoanProductId == loan.ProductId &&
                    db.LoanProducts.Any(product => product.Id == charge.LoanProductId &&
                        product.InstitutionId == scope.InstitutionId))
                .ToListAsync(cancellationToken);
            LoanAccountService.ApplyMissingProductChargesToUndisbursedAccount(loan, configuredCharges);
        }
        if (loan.LoanApplicationId is not { } applicationId)
            return "Disbursement and repayment require a loan account linked to an approved application.";
        var application = await db.LoanApplications.AsNoTracking().SingleOrDefaultAsync(
            item => item.Id == applicationId && item.InstitutionId == scope.InstitutionId, cancellationToken);
        if (application is null || !string.Equals(application.Status, "Approved", StringComparison.OrdinalIgnoreCase)
            || application.ClientId != loan.ClientId || application.ProductId != loan.ProductId
            || application.PrincipalAmount != loan.LoanAmount)
            return "The linked loan application is no longer approved or does not match this loan account.";
        if (request.Lines.Any(line => line.Component is not ("Principal" or "WriteOffPrincipal" or "Cash" or "Interest" or "InterestReceivable" or "RecoveryIncome" or "Charges" or "Penalties" or "ManagementFee" or "Savings" or "ProvisionExpense" or "ProvisionLiability" or "ProvisionIncome")))
            return "Every loan journal line must identify a supported loan component.";
        var interestLedgerError = ValidateInterestIncomeLedger(loan, request.Lines);
        if (interestLedgerError is not null) return interestLedgerError;

        var isProvision = string.Equals(posting.Operation, "PROVISION", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(posting.Operation, "PROVISION_RELEASE", StringComparison.OrdinalIgnoreCase);
        if (string.Equals(posting.Operation, "DISBURSEMENT", StringComparison.OrdinalIgnoreCase))
        {
            if (!string.Equals(request.Type, "Disburse Loan", StringComparison.OrdinalIgnoreCase)) return "Loan operation does not match the transaction type.";
            var feeConfigurationError = await ValidateManagementFeeConfigurationAsync(
                scope.InstitutionId, loan, cancellationToken);
            if (feeConfigurationError is not null) return feeConfigurationError;
            if (!string.Equals(request.Type, "Disburse Loan", StringComparison.OrdinalIgnoreCase)) return "Loan operation does not match the transaction type.";
            if (loan.Status is not ("NEW" or "APPROVED" or "ACTIVE" or "DELINQUENT")) return "Only an open approved loan account can be disbursed.";
            if (loan.CreateStandingInstructionAtDisbursement)
                return "Automatic standing instruction creation is not supported by the current disbursement workflow; disable it on the loan product before creating the transaction.";
            if (posting.PrincipalMinorUnits <= 0 || posting.InterestMinorUnits != 0 || posting.PenaltiesMinorUnits != 0)
                return "A disbursement must carry principal and configured charge components only.";
            var approvedMinor = decimal.ToInt64(decimal.Round(loan.LoanAmount * 100m, 0, MidpointRounding.AwayFromZero));
            if (posting.PrincipalMinorUnits > approvedMinor - loan.DisbursedPrincipalMinorUnits)
                return "The disbursement exceeds the approved undisbursed principal.";
            if (loan.DisbursedPrincipalMinorUnits > 0 && !loan.EnableMultipleDisbursements)
                return "The loan product does not allow multiple disbursements.";
            if (loan.DisbursedPrincipalMinorUnits > 0 && posting.DisbursementDetailId is null)
                return "Select a planned disbursement tranche before posting an additional disbursement.";
            if (posting.DisbursementDetailId is { } plannedId)
            {
                var planned = await db.LoanDisbursementDetails.AsNoTracking().SingleOrDefaultAsync(item =>
                    item.Id == plannedId && item.InstitutionId == scope.InstitutionId && item.LoanAccountId == loan.Id && item.Status == "Pending", cancellationToken);
                if (planned is null || planned.PrincipalMinorUnits != posting.PrincipalMinorUnits)
                    return "The selected planned tranche is no longer pending or its amount does not match.";
            }
            var expectedFee = loan.ManagementFeeChargedMinorUnits == 0 && loan.ManagementFeeRatePercent is not null
                ? CalculateManagementFeeMinorUnits(approvedMinor, loan.ManagementFeeRatePercent.Value) : 0;
            var expectedChargeLines = CalculateDisbursementChargeAmounts(loan, posting.PrincipalMinorUnits);
            if (expectedChargeLines.Error is not null) return expectedChargeLines.Error;
            var expectedCharges = expectedChargeLines.Amounts.Values.Sum();
            if (posting.ManagementFeeMinorUnits != expectedFee || posting.ChargesMinorUnits != expectedCharges ||
                (expectedFee + expectedCharges > 0 && posting.PrincipalMinorUnits <= expectedFee + expectedCharges))
                return "The disbursement fees must match the saved product charges and management-fee terms.";
            if (request.AmountMinorUnits != posting.PrincipalMinorUnits) return "Transaction amount must equal gross disbursed principal.";
            if (!HasComponent(request.Lines, "Principal", posting.PrincipalMinorUnits, true)
                || !HasComponent(request.Lines, "Cash", posting.PrincipalMinorUnits - expectedFee - expectedCharges, false)
                || !HasComponent(request.Lines, "ManagementFee", expectedFee, false)
                || !ValidateChargeLineMappings(request.Lines, expectedChargeLines.Amounts))
                return "Posting lines must match gross principal, net cash paid, and each mapped product charge.";
            var managementFeeLine = request.Lines.SingleOrDefault(line =>
                string.Equals(line.Component, "ManagementFee", StringComparison.OrdinalIgnoreCase));
            if (expectedFee > 0 && loan.ManagementFeeLedgerId is not null && managementFeeLine?.LedgerId != loan.ManagementFeeLedgerId)
                return "Post the management fee to the income ledger saved on the loan account.";
            return null;
        }

        if (isProvision)
        {
            var expectedType = posting.Operation.Equals("PROVISION", StringComparison.OrdinalIgnoreCase)
                ? "Loan Provision" : "Loan Provision Release";
            if (!string.Equals(request.Type, expectedType, StringComparison.OrdinalIgnoreCase))
                return "Loan operation does not match the transaction type.";
            if (loan.Status is not ("ACTIVE" or "DELINQUENT")) return "Provisioning requires an active or delinquent loan.";
            var provisionError = await ValidateProvisioningPostingAsync(
                scope.InstitutionId, loan, posting, request.AmountMinorUnits, request.ValueDate, request.Lines, cancellationToken);
            if (provisionError is not null) return provisionError;
            return null;
        }

        if (string.Equals(posting.Operation, "EARLY_SETTLEMENT", StringComparison.OrdinalIgnoreCase))
        {
            if (request.Type != "Loan Early Settlement" || loan.Status is not ("ACTIVE" or "DELINQUENT"))
                return "Early settlement requires an open loan and the Loan Early Settlement transaction type.";
            if (!DateOnly.TryParse(request.ValueDate, out var settlementDate)) return "A valid settlement date is required.";
            var outstandingPrincipal = loan.DisbursedPrincipalMinorUnits - loan.RepaidPrincipalMinorUnits;
            if (outstandingPrincipal <= 0) return "There is no outstanding principal to settle.";
            var accruedInterest = loan.AccruedInterestMinorUnits;
            var scheds = await db.LoanScheduleInstallments.AsNoTracking()
                .Where(item => item.InstitutionId == scope.InstitutionId && item.LoanAccountId == loan.Id && item.DueDate <= settlementDate)
                .ToListAsync(cancellationToken);
            var scheduledUnpaidInterest = scheds.Sum(item => item.InterestDueMinorUnits - item.InterestPaidMinorUnits);
            var additionalAccrual = scheduledUnpaidInterest - loan.AccruedInterestMinorUnits - loan.SuspendedInterestMinorUnits;
            if (additionalAccrual > 0) accruedInterest = checked(accruedInterest + additionalAccrual);
            if (posting.PrincipalMinorUnits != outstandingPrincipal || posting.InterestMinorUnits != accruedInterest ||
                posting.ChargesMinorUnits != 0 || posting.PenaltiesMinorUnits != 0 || posting.ManagementFeeMinorUnits != 0 ||
                request.AmountMinorUnits != outstandingPrincipal + accruedInterest)
                return "Early settlement must cover the complete outstanding principal plus accrued interest to the settlement date.";
            var accruedPaid = Math.Min(accruedInterest, loan.AccruedInterestMinorUnits + Math.Max(0, additionalAccrual));
            if (!HasComponent(request.Lines, "Cash", request.AmountMinorUnits, true) ||
                !HasComponent(request.Lines, "Principal", outstandingPrincipal, false) ||
                !HasComponent(request.Lines, "InterestReceivable", Math.Min(accruedInterest, loan.AccruedInterestMinorUnits + Math.Max(0, additionalAccrual)), false) ||
                !HasComponent(request.Lines, "Interest", accruedInterest - Math.Min(accruedInterest, loan.AccruedInterestMinorUnits + Math.Max(0, additionalAccrual)), false))
                return "Posting lines must match the early settlement allocation.";
            return null;
        }

        if (posting.Operation is "NON_ACCRUAL" or "ACCRUAL_RESTORE" or "WRITE_OFF" or "RECOVERY")
            return await ValidateLoanExceptionPostingAsync(scope, loan, request, posting, cancellationToken);

        if (posting.Operation == "ACCRUE_INTEREST")
            return await ValidateInterestAccrualAsync(scope, loan, request, posting, cancellationToken);

        if (!string.Equals(posting.Operation, "REPAYMENT", StringComparison.OrdinalIgnoreCase)
            || !string.Equals(request.Type, "Loan Repayment", StringComparison.OrdinalIgnoreCase))
            return "Choose a supported loan operation.";
        if (loan.Status is not ("ACTIVE" or "DISBURSED" or "DELINQUENT")) return "This loan is not open for repayment.";
        if (posting.ManagementFeeMinorUnits != 0) return "Management fee is deducted at disbursement.";
        if (!DateOnly.TryParse(request.ValueDate, out var valueDate)) return "A valid repayment date is required.";
        var chronologyError = await ValidateRepaymentChronologyAsync(
            scope.InstitutionId, loan.Id, valueDate, cancellationToken);
        if (chronologyError is not null) return chronologyError;
        var schedules = await db.LoanScheduleInstallments.AsNoTracking()
            .Where(item => item.InstitutionId == scope.InstitutionId && item.LoanAccountId == loan.Id)
            .OrderBy(item => item.DueDate).ThenBy(item => item.Sequence).ToListAsync(cancellationToken);
        if (schedules.Count == 0 && loan.DisbursedPrincipalMinorUnits > loan.RepaidPrincipalMinorUnits)
        {
            var repaired = await RepairMissingScheduleAsync(scope.InstitutionId, loan, persist: false, cancellationToken);
            if (repaired.Error is not null) return repaired.Error;
            schedules = repaired.Schedule.ToList();
        }
        if (!LoanScheduleCalculator.HasOutstandingScheduledBalance(schedules))
            return "This loan has no outstanding repayment schedule to allocate against.";
        (long Principal, long Interest, long Charges, long Penalties, long Excess) expectedAllocation;
        try
        {
            expectedAllocation = LoanScheduleCalculator.AllocateRepayment(
            schedules, loan.RepaymentStrategy, request.AmountMinorUnits, valueDate,
            loan.AdvancePaymentStrategy, loan.AdvancePaymentsAdjustment);
        }
        catch (InvalidOperationException exception) { return exception.Message; }
        if (posting.PrincipalMinorUnits != expectedAllocation.Principal || posting.InterestMinorUnits != expectedAllocation.Interest
            || posting.ChargesMinorUnits != expectedAllocation.Charges || posting.PenaltiesMinorUnits != expectedAllocation.Penalties)
            return "Repayment allocation does not match the saved schedule and product strategy.";
        var accruedInterestPaid = Math.Min(expectedAllocation.Interest, loan.AccruedInterestMinorUnits);
        var hasFundingLine = request.SavingsAccountId is { }
            ? HasComponent(request.Lines, "Savings", request.AmountMinorUnits, true) &&
              !request.Lines.Any(line => string.Equals(line.Component, "Cash", StringComparison.OrdinalIgnoreCase))
            : HasComponent(request.Lines, "Cash", request.AmountMinorUnits, true) &&
              !request.Lines.Any(line => string.Equals(line.Component, "Savings", StringComparison.OrdinalIgnoreCase));
        if (!hasFundingLine
            || !HasComponent(request.Lines, "Principal", expectedAllocation.Principal, false)
            || !HasComponent(request.Lines, "InterestReceivable", accruedInterestPaid, false)
            || !HasComponent(request.Lines, "Interest", expectedAllocation.Interest - accruedInterestPaid, false)
            || !HasComponent(request.Lines, "Charges", expectedAllocation.Charges, false)
            || !HasComponent(request.Lines, "Penalties", expectedAllocation.Penalties, false)
            || !HasComponent(request.Lines, "Overpayment", expectedAllocation.Excess, false))
            return "Posting lines must match the repayment allocation.";
        state.SuspendedInterestMinorUnits = Math.Min(
            loan.SuspendedInterestMinorUnits,
            Math.Max(0, expectedAllocation.Interest - accruedInterestPaid));
        return null;
    }

    private sealed class LoanPostingValidationState
    {
        public long? SuspendedInterestMinorUnits { get; set; }
    }

    private async Task<string?> ValidateRepaymentChronologyAsync(
        Guid institutionId, Guid loanAccountId, DateOnly valueDate, CancellationToken cancellationToken)
    {
        var latestPostedRepaymentDate = await db.FinancialTransactions.AsNoTracking()
            .Where(item => item.InstitutionId == institutionId &&
                item.LoanAccountId == loanAccountId &&
                item.LoanOperation == "REPAYMENT" &&
                item.Status == TransactionStatus.Posted &&
                item.ReversalOfId == null)
            .OrderByDescending(item => item.ValueDate)
            .Select(item => (DateOnly?)item.ValueDate)
            .FirstOrDefaultAsync(cancellationToken);
        if (latestPostedRepaymentDate is { } latestDate && valueDate < latestDate)
            return "A repayment cannot be backdated before a later posted repayment. Chronological replay is required to protect the schedule and journal.";
        return null;
    }

    private async Task<string?> ValidateLatestPostedLoanEventAsync(
        Guid institutionId, Guid loanAccountId, FinancialTransaction source, CancellationToken cancellationToken)
    {
        if (source.PostedAt is not { } sourcePostedAt)
            return "The original loan repayment has no posting timestamp and cannot be safely reversed.";

        var hasLaterPostedEvent = await db.FinancialTransactions.AsNoTracking().AnyAsync(item =>
            item.InstitutionId == institutionId &&
            item.LoanAccountId == loanAccountId &&
            item.Id != source.Id &&
            item.Status == TransactionStatus.Posted &&
            item.PostedAt > sourcePostedAt,
            cancellationToken);
        return hasLaterPostedEvent
            ? "Only the latest posted loan event can be reversed. Reverse later loan activity first."
            : null;
    }

    private async Task<string?> ValidateInterestAccrualAsync(
        BranchScope scope, LoanAccount loan, CreateTransactionRequest request, LoanPostingInput posting,
        CancellationToken cancellationToken)
    {
        if (request.Type != "Loan Interest Accrual" || loan.Status is not ("ACTIVE" or "DELINQUENT"))
            return "Interest accrual requires an open loan and the Loan Interest Accrual transaction type.";
        if (!DateOnly.TryParse(request.ValueDate, out var valueDate)) return "A valid accrual date is required.";
        if (posting.PrincipalMinorUnits != 0 || posting.InterestMinorUnits <= 0 || posting.ChargesMinorUnits != 0 ||
            posting.PenaltiesMinorUnits != 0 || posting.ManagementFeeMinorUnits != 0 || request.AmountMinorUnits != posting.InterestMinorUnits)
            return "Interest accrual must contain only its positive interest amount.";
        if (!string.Equals(loan.AccrualInterestCalculationTerm, "On Due Date", StringComparison.OrdinalIgnoreCase))
            return "Only the product's saved On Due Date accrual setting is supported.";
        if (loan.NonAccrualSince is not null)
            return "New interest accrual is suspended until the loan is regularized.";
        var schedules = await db.LoanScheduleInstallments.AsNoTracking()
            .Where(item => item.InstitutionId == scope.InstitutionId && item.LoanAccountId == loan.Id && item.DueDate <= valueDate)
            .ToListAsync(cancellationToken);
        if (schedules.Count == 0) return "No scheduled interest is due by the selected accrual date.";
        var scheduledUnpaidInterest = schedules.Sum(item => item.InterestDueMinorUnits - item.InterestPaidMinorUnits);
        var expectedAccrual = scheduledUnpaidInterest - loan.AccruedInterestMinorUnits - loan.SuspendedInterestMinorUnits;
        if (expectedAccrual <= 0 || posting.InterestMinorUnits != expectedAccrual)
            return "The accrual must equal newly due, unpaid scheduled interest after existing accrued and suspended balances.";
        if (!HasComponent(request.Lines, "InterestReceivable", expectedAccrual, true) ||
            !HasComponent(request.Lines, "Interest", expectedAccrual, false))
            return "Interest accrual must debit InterestReceivable and credit Interest for the scheduled amount.";
        return null;
    }

    private async Task<string?> ValidateLoanExceptionPostingAsync(
        BranchScope scope,
        LoanAccount loan,
        CreateTransactionRequest request,
        LoanPostingInput posting,
        CancellationToken cancellationToken)
    {
        if (!DateOnly.TryParse(request.ValueDate, out var valueDate)) return "A valid loan event date is required.";
        if (posting.PrincipalMinorUnits < 0 || posting.InterestMinorUnits < 0 || posting.PrincipalMinorUnits + posting.InterestMinorUnits != request.AmountMinorUnits ||
            posting.ChargesMinorUnits != 0 || posting.PenaltiesMinorUnits != 0 || posting.ManagementFeeMinorUnits != 0)
            return "The loan event amount does not match its principal or interest allocation.";

        if ((posting.Operation is "NON_ACCRUAL" or "ACCRUAL_RESTORE" or "WRITE_OFF") &&
            !await IsVerifiedMainlandTier3Async(scope.InstitutionId, cancellationToken))
            return "This regulatory loan operation requires the institution's verified Mainland Tier 3 SACCOS profile.";

        var schedules = await db.LoanScheduleInstallments.AsNoTracking()
            .Where(item => item.InstitutionId == scope.InstitutionId && item.LoanAccountId == loan.Id)
            .ToListAsync(cancellationToken);
        var classification = LoanRegulatoryClassificationService.Classify(schedules, valueDate);
        var lines = request.Lines;
        switch (posting.Operation)
        {
            case "NON_ACCRUAL":
                if (request.Type != "Loan Interest Suspense" || loan.Status is not ("ACTIVE" or "DELINQUENT") ||
                    classification?.NonAccrualThresholdReached != true)
                    return "Non-accrual suspense requires an open loan at the approved 90-day delinquency threshold.";
                if (loan.SuspendedInterestMinorUnits != 0 || posting.InterestMinorUnits != loan.AccruedInterestMinorUnits ||
                    posting.InterestMinorUnits <= 0 || posting.PrincipalMinorUnits != 0)
                    return "There is no unsuspended accrued interest balance to transfer to suspense.";
                if (!HasComponent(lines, "Interest", request.AmountMinorUnits, true) ||
                    !HasComponent(lines, "InterestReceivable", request.AmountMinorUnits, false))
                    return "Suspend interest by reversing the recognized income against the existing interest receivable ledger.";
                break;
            case "ACCRUAL_RESTORE":
                if (request.Type != "Loan Interest Restore" || loan.SuspendedInterestMinorUnits <= 0 ||
                    classification?.DaysPastDue != 0)
                    return "Suspended interest can be restored only after the loan is regularized.";
                if (posting.InterestMinorUnits != loan.SuspendedInterestMinorUnits || posting.PrincipalMinorUnits != 0 ||
                    !HasComponent(lines, "InterestReceivable", request.AmountMinorUnits, true) ||
                    !HasComponent(lines, "Interest", request.AmountMinorUnits, false))
                    return "Restore the complete suspended interest balance to receivable and recognized income.";
                break;
            case "WRITE_OFF":
                if (request.Type != "Loan Write Off" || loan.Status is not ("ACTIVE" or "DELINQUENT") ||
                    classification?.WriteOffAgeConditionReached != true)
                    return "Write-off requires an open loan which has crossed the approved one-year delinquency condition.";
                var outstanding = loan.DisbursedPrincipalMinorUnits - loan.RepaidPrincipalMinorUnits;
                if (outstanding <= 0 || posting.PrincipalMinorUnits != outstanding || posting.InterestMinorUnits != 0)
                    return "Write-off must cover the complete outstanding principal balance.";
                if (request.AmountMinorUnits != outstanding || loan.ProvisionedMinorUnits < 0)
                    return "The write-off amount or saved provision balance is invalid.";
                var provisionUsed = Math.Min(loan.ProvisionedMinorUnits, outstanding);
                var unprovidedLoss = outstanding - provisionUsed;
                if (!HasComponent(lines, "WriteOffPrincipal", outstanding, false) ||
                    !HasComponent(lines, "ProvisionLiability", provisionUsed, true) ||
                    !HasComponent(lines, "ProvisionExpense", unprovidedLoss, true))
                    return "Write-off journal must clear principal against the existing provision and any uncovered loss.";
                var rule = await db.LoanProvisioningRules.AsNoTracking().Include(item => item.Criteria)
                    .SingleOrDefaultAsync(item => item.InstitutionId == scope.InstitutionId &&
                        item.Code == loan.LoanProvisioning && item.Status == "ACTIVE", cancellationToken);
                var criterion = rule is null || classification is null
                    ? null
                    : LoanProvisioningRuleService.MatchDays(rule, classification.DaysPastDue);
                if (criterion is null) return "The active product provisioning rule is required for the write-off ledger contract.";
                var provisionLine = lines.SingleOrDefault(line => string.Equals(line.Component, "ProvisionLiability", StringComparison.OrdinalIgnoreCase));
                var lossLine = lines.SingleOrDefault(line => string.Equals(line.Component, "ProvisionExpense", StringComparison.OrdinalIgnoreCase));
                var principalLine = lines.SingleOrDefault(line => string.Equals(line.Component, "WriteOffPrincipal", StringComparison.OrdinalIgnoreCase));
                if ((provisionUsed > 0 && provisionLine?.LedgerId != criterion.LiabilityLedgerId) ||
                    (unprovidedLoss > 0 && lossLine?.LedgerId != criterion.ExpenseLedgerId) ||
                    principalLine is null)
                    return "Use the existing mapped provision liability and expense ledgers and the approved loan principal ledger.";
                break;
            case "RECOVERY":
                if (request.Type != "Loan Recovery" || loan.Status != "WRITTEN_OFF" || posting.PrincipalMinorUnits <= 0 || posting.InterestMinorUnits != 0)
                    return "Recovery is available only for a written-off loan and must be allocated to principal.";
                if (posting.PrincipalMinorUnits > loan.WrittenOffPrincipalMinorUnits - loan.RecoveredAfterWriteOffMinorUnits)
                    return "The recovery exceeds the written-off principal still collectible.";
                if (posting.RecoveryNoticeId is not { } noticeId) return "A valid, aged recovery notice is required before recovery.";
                var notice = await db.LoanRecoveryNotices.AsNoTracking().SingleOrDefaultAsync(item =>
                    item.Id == noticeId && item.InstitutionId == scope.InstitutionId && item.LoanAccountId == loan.Id && item.Status == "ISSUED",
                    cancellationToken);
                if (notice is null || valueDate < notice.EarliestRecoveryOn)
                    return "Recovery cannot post until the recorded written notice has completed its 14-day notice period.";
                var recoveryRule = await db.LoanProvisioningRules.AsNoTracking().Include(item => item.Criteria)
                    .Where(item => item.InstitutionId == scope.InstitutionId && item.Code == loan.LoanProvisioning && item.Status == "ACTIVE")
                    .SingleOrDefaultAsync(cancellationToken);
                var recoveryCriterion = recoveryRule is null ? null : LoanProvisioningRuleService.MatchDays(recoveryRule, classification?.DaysPastDue ?? 0);
                var recoveryLine = lines.SingleOrDefault(line => string.Equals(line.Component, "RecoveryIncome", StringComparison.OrdinalIgnoreCase));
                if (!HasComponent(lines, "Cash", request.AmountMinorUnits, true) ||
                    !HasComponent(lines, "RecoveryIncome", request.AmountMinorUnits, false) || recoveryCriterion is null ||
                    recoveryLine?.LedgerId != recoveryCriterion.IncomeLedgerId)
                    return "Recovery must debit cash and credit the income ledger configured on the product provisioning rule.";
                break;
            default:
                return "Choose a supported loan exception operation.";
        }
        return null;
    }

    private async Task<bool> IsVerifiedMainlandTier3Async(Guid institutionId, CancellationToken cancellationToken)
    {
        var profile = await db.InstitutionRegulatoryFacts.AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && item.Status == InstitutionRegulatoryFactStatus.Verified &&
                item.Value != "" && item.EvidenceTitle != "" && item.EvidenceReference != "")
            .Where(item => item.AttributeCode == InstitutionRegulatoryAttribute.Jurisdiction ||
                item.AttributeCode == InstitutionRegulatoryAttribute.LegalForm ||
                item.AttributeCode == InstitutionRegulatoryAttribute.RegulatoryTier)
            .Select(item => new { item.AttributeCode, item.Value }).ToListAsync(cancellationToken);
        var facts = profile.ToDictionary(item => item.AttributeCode, item =>
            item.Value.Replace(" ", "", StringComparison.Ordinal)
                .Replace("-", "", StringComparison.Ordinal)
                .Replace("_", "", StringComparison.Ordinal).ToUpperInvariant(), StringComparer.Ordinal);
        return facts.TryGetValue(InstitutionRegulatoryAttribute.Jurisdiction, out var jurisdiction) &&
               (jurisdiction is "MAINLANDTANZANIA" or "TANZANIAMAINLAND") &&
               facts.TryGetValue(InstitutionRegulatoryAttribute.LegalForm, out var legalForm) &&
               (legalForm is "SACCOS" or "SAVINGSANDCREDITCOOPERATIVESOCIETY" or "SAVINGSANDCREDITCOOPERATIVESOCIETIES") &&
               facts.TryGetValue(InstitutionRegulatoryAttribute.RegulatoryTier, out var tier) &&
               (tier is "TIER3" or "TIER3SACCOS");
    }

    private async Task<string?> ValidateProvisioningPostingAsync(
        Guid institutionId,
        LoanAccount loan,
        LoanPostingInput posting,
        long transactionAmountMinorUnits,
        string valueDateText,
        IReadOnlyList<PostingLineInput> lines,
        CancellationToken cancellationToken)
    {
        if (posting.InterestMinorUnits != 0 || posting.ChargesMinorUnits != 0 ||
            posting.PenaltiesMinorUnits != 0 || posting.ManagementFeeMinorUnits != 0 ||
            posting.PrincipalMinorUnits <= 0 || transactionAmountMinorUnits != posting.PrincipalMinorUnits)
            return "A provisioning journal must contain only its positive provision adjustment amount.";
        if (loan.ProvisionedMinorUnits < 0) return "The saved loan provision balance is invalid.";
        if (string.IsNullOrWhiteSpace(loan.LoanProvisioning))
            return "Select the institution-approved provisioning rule on the saved loan product before posting provisions.";
        var rule = await db.LoanProvisioningRules.AsNoTracking()
            .Include(item => item.Criteria)
            .SingleOrDefaultAsync(item => item.InstitutionId == institutionId &&
                item.Code == loan.LoanProvisioning.Trim().ToUpperInvariant() && item.Status == "ACTIVE", cancellationToken);
        if (rule is null) return "The loan's saved provisioning rule is missing or inactive.";
        if (!DateOnly.TryParse(valueDateText, out var asOfDate)) return "A valid provisioning date is required.";
        var schedules = await db.LoanScheduleInstallments.AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && item.LoanAccountId == loan.Id)
            .ToListAsync(cancellationToken);
        if (schedules.Count == 0) return "A saved loan schedule is required to calculate a provision.";
        LoanRegulatoryClassification? classification;
        try { classification = LoanRegulatoryClassificationService.Classify(schedules, asOfDate); }
        catch (InvalidOperationException error) { return error.Message; }
        if (classification is null) return "The saved loan schedule cannot be classified.";
        var criterion = LoanProvisioningRuleService.MatchDays(rule, classification.DaysPastDue);
        if (criterion is null) return "The active provisioning rule has no category for this loan's days past due.";
        var outstandingPrincipal = schedules.Sum(item => item.PrincipalDueMinorUnits - item.PrincipalPaidMinorUnits);
        long target;
        try
        {
            target = LoanProvisioningRuleService.CalculateTargetMinorUnits(
                rule.MeasurementBasis, outstandingPrincipal, criterion.RateBasisPoints);
        }
        catch (InvalidOperationException error) { return error.Message; }
        var adjustment = target - loan.ProvisionedMinorUnits;
        var isIncrease = string.Equals(posting.Operation, "PROVISION", StringComparison.OrdinalIgnoreCase);
        if (adjustment == 0 || (isIncrease && adjustment < 0) || (!isIncrease && adjustment > 0) ||
            (isIncrease ? adjustment : -adjustment) != posting.PrincipalMinorUnits)
            return "The requested provision adjustment does not match the current schedule, active rule and already-posted provision balance.";

        var validLines = isIncrease
            ? HasComponent(lines, "ProvisionExpense", posting.PrincipalMinorUnits, true) &&
              HasComponent(lines, "ProvisionLiability", posting.PrincipalMinorUnits, false) &&
              lines.Count == 2
            : HasComponent(lines, "ProvisionLiability", posting.PrincipalMinorUnits, true) &&
              HasComponent(lines, "ProvisionIncome", posting.PrincipalMinorUnits, false) &&
              lines.Count == 2;
        if (!validLines) return "Journal lines must match the approved provision expense/liability or liability/income mapping.";
        var expenseLine = lines.SingleOrDefault(line => string.Equals(line.Component, "ProvisionExpense", StringComparison.OrdinalIgnoreCase));
        var liabilityLine = lines.SingleOrDefault(line => string.Equals(line.Component, "ProvisionLiability", StringComparison.OrdinalIgnoreCase));
        var incomeLine = lines.SingleOrDefault(line => string.Equals(line.Component, "ProvisionIncome", StringComparison.OrdinalIgnoreCase));
        if (isIncrease && (expenseLine?.LedgerId != criterion.ExpenseLedgerId || liabilityLine?.LedgerId != criterion.LiabilityLedgerId))
            return "Use the active expense and liability ledgers saved on the matched provisioning category.";
        if (!isIncrease && (liabilityLine?.LedgerId != criterion.LiabilityLedgerId || incomeLine?.LedgerId != criterion.IncomeLedgerId))
            return "Use the active liability and income ledgers saved on the matched provisioning category.";
        return null;
    }

    private async Task<string?> ApplyLoanPostingAsync(
        BranchScope scope, FinancialTransaction transaction, DateOnly valueDate, CancellationToken cancellationToken)
    {
        if (transaction.LoanAccountId is not { } loanId) return null;
        var loan = await db.LoanAccounts.Include(item => item.Charges).SingleOrDefaultAsync(
            item => item.Id == loanId && item.InstitutionId == scope.InstitutionId, cancellationToken);
        if (loan is null || !scope.Allows(loan.BranchId)) return "Loan account is no longer available in your branch scope.";
        if (loan.LoanApplicationId is not { } applicationId)
            return "The loan is no longer linked to an approved application.";
        var application = await db.LoanApplications.AsNoTracking().SingleOrDefaultAsync(
            item => item.Id == applicationId && item.InstitutionId == scope.InstitutionId, cancellationToken);
        if (application is null || !string.Equals(application.Status, "Approved", StringComparison.OrdinalIgnoreCase)
            || application.ClientId != loan.ClientId || application.ProductId != loan.ProductId
            || application.PrincipalAmount != loan.LoanAmount)
            return "The linked loan application is no longer approved or does not match this loan account.";
        var interestLedgerError = ValidateInterestIncomeLedger(loan, transaction.ReadLines());
        if (interestLedgerError is not null) return interestLedgerError;
        var isProvision = transaction.LoanOperation is "PROVISION" or "PROVISION_RELEASE";
        if (transaction.LoanOperation == "DISBURSEMENT")
        {
            var feeConfigurationError = await ValidateManagementFeeConfigurationAsync(
                scope.InstitutionId, loan, cancellationToken);
            if (feeConfigurationError is not null) return feeConfigurationError;
            var principal = transaction.LoanPrincipalMinorUnits;
            var approvedMinor = decimal.ToInt64(decimal.Round(loan.LoanAmount * 100m, 0, MidpointRounding.AwayFromZero));
            if (loan.Status is not ("NEW" or "APPROVED" or "ACTIVE" or "DELINQUENT"))
                return "Only an open approved loan account can be disbursed.";
            if (principal <= 0 || principal > approvedMinor - loan.DisbursedPrincipalMinorUnits)
                return "The loan's remaining approved amount changed before approval.";
            if (loan.DisbursedPrincipalMinorUnits > 0 && !loan.EnableMultipleDisbursements)
                return "The loan product does not allow multiple disbursements.";
            var tranche = transaction.LoanDisbursementDetailId is { } trancheId
                ? await db.LoanDisbursementDetails.SingleOrDefaultAsync(item => item.Id == trancheId &&
                    item.InstitutionId == scope.InstitutionId && item.LoanAccountId == loan.Id && item.Status == "Pending", cancellationToken)
                : null;
            if (transaction.LoanDisbursementDetailId is not null &&
                (tranche is null || tranche.PrincipalMinorUnits != principal))
                return "The selected planned tranche is no longer pending or its amount does not match.";
            if (loan.DisbursedPrincipalMinorUnits > 0 && tranche is null)
                return "An additional disbursement requires a pending planned tranche.";
            var expectedFee = loan.ManagementFeeChargedMinorUnits == 0 && loan.ManagementFeeRatePercent is not null
                ? CalculateManagementFeeMinorUnits(approvedMinor, loan.ManagementFeeRatePercent.Value) : 0;
            var expectedChargeLines = CalculateDisbursementChargeAmounts(loan, principal);
            if (expectedChargeLines.Error is not null) return expectedChargeLines.Error;
            var expectedCharges = expectedChargeLines.Amounts.Values.Sum();
            if (transaction.LoanManagementFeeMinorUnits != expectedFee || transaction.LoanChargesMinorUnits != expectedCharges ||
                (expectedFee + expectedCharges > 0 && principal <= expectedFee + expectedCharges))
                return "The approved loan amount or saved product charges changed before approval; refresh the transaction.";
            var disbursementLines = transaction.ReadLines();
            if (!HasComponent(disbursementLines, "Principal", principal, true)
                || !HasComponent(disbursementLines, "Cash", principal - expectedFee - expectedCharges, false)
                || !HasComponent(disbursementLines, "ManagementFee", expectedFee, false)
                || !ValidateChargeLineMappings(disbursementLines, expectedChargeLines.Amounts))
                return "The approved disbursement lines no longer match the saved charge and management-fee terms.";
            var managementFeeLine = disbursementLines.SingleOrDefault(line =>
                string.Equals(line.Component, "ManagementFee", StringComparison.OrdinalIgnoreCase));
            if (expectedFee > 0 && managementFeeLine?.LedgerId != loan.ManagementFeeLedgerId)
                return "The management fee must post to the income ledger saved on the loan account.";
            if (loan.CreateStandingInstructionAtDisbursement)
                return "Automatic standing instructions are unavailable; disbursement cannot proceed with this setting.";
            var existingSchedule = await db.LoanScheduleInstallments
                .Where(item => item.InstitutionId == scope.InstitutionId && item.LoanAccountId == loan.Id)
                .OrderBy(item => item.DueDate).ThenBy(item => item.Sequence).ToListAsync(cancellationToken);
            if (existingSchedule.Count > 0)
            {
                db.LoanScheduleRevisions.Add(new LoanScheduleRevision
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = scope.InstitutionId,
                    LoanAccountId = loan.Id,
                    RevisionNumber = await db.LoanScheduleRevisions.CountAsync(item => item.InstitutionId == scope.InstitutionId && item.LoanAccountId == loan.Id, cancellationToken) + 1,
                    Reason = "Additional approved disbursement tranche",
                    CreatedAt = clock.GetUtcNow(),
                    CreatedByUserId = transaction.MakerUserId,
                    ScheduleJson = JsonSerializer.Serialize(existingSchedule, JsonOptions)
                });
            }
            loan.DisbursedPrincipalMinorUnits += principal;
            loan.ManagementFeeChargedMinorUnits += transaction.LoanManagementFeeMinorUnits;
            loan.Balance = (loan.DisbursedPrincipalMinorUnits - loan.RepaidPrincipalMinorUnits) / 100m;
            loan.Status = "ACTIVE";
            try
            {
                var (holidays, closedWeekdays) = await LoadCalendarExclusionsAsync(scope.InstitutionId, loan.BranchId, cancellationToken);
                if (existingSchedule.Count > 0)
                {
                    var (preserved, consolidatedFuture) = LoanScheduleCalculator.BuildConsolidatedTrancheSchedule(
                        loan, existingSchedule, valueDate, principal, holidays, closedWeekdays);
                    var toRemove = existingSchedule.Where(item => !preserved.Any(p => p.Id == item.Id)).ToList();
                    if (toRemove.Count > 0)
                        db.LoanScheduleInstallments.RemoveRange(toRemove);
                    db.LoanScheduleInstallments.AddRange(consolidatedFuture);
                }
                else
                {
                    var trancheSchedule = LoanScheduleCalculator.BuildSchedule(loan, valueDate, principal, holidays, closedWeekdays);
                    db.LoanScheduleInstallments.AddRange(trancheSchedule);
                }
            }
            catch (Exception exception) when (exception is ArgumentException or InvalidOperationException) { return exception.Message; }
            if (tranche is null)
            {
                tranche = new LoanDisbursementDetail
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = scope.InstitutionId,
                    LoanAccountId = loan.Id,
                    ExpectedDisbursementDate = valueDate,
                    PrincipalMinorUnits = principal
                };
                db.LoanDisbursementDetails.Add(tranche);
            }
            tranche.ActualDisbursementDate = valueDate;
            tranche.ManagementFeeMinorUnits = transaction.LoanManagementFeeMinorUnits;
            tranche.Status = "Disbursed";
            tranche.FinancialTransactionId = transaction.Id;
            foreach (var charge in loan.Charges.Where(item =>
                string.Equals(item.PaymentMode, "Payment Upon Processing And Disbursement", StringComparison.OrdinalIgnoreCase) &&
                item.AmountPaid == 0 && item.IncomeLedgerId is not null &&
                string.Equals(item.Status, "ASSESSED", StringComparison.OrdinalIgnoreCase)))
            {
                var chargeMinor = CalculateChargeMinorUnits(charge, principal);
                charge.AmountPaid += chargeMinor / 100m;
                charge.Status = "PAID";
            }
        }
        else if (transaction.LoanOperation == "REPAYMENT_REVERSAL")
        {
            if (transaction.ReversalOfId is not { } repaymentId)
                return "The repayment reversal is not linked to its original transaction.";
            var repayment = await db.FinancialTransactions.SingleOrDefaultAsync(item =>
                item.Id == repaymentId && item.InstitutionId == scope.InstitutionId, cancellationToken);
            if (repayment is null || repayment.LoanAccountId != loan.Id ||
                !string.Equals(repayment.LoanOperation, "REPAYMENT", StringComparison.OrdinalIgnoreCase) ||
                repayment.Status != TransactionStatus.Posted)
                return "The original posted loan repayment is no longer available for reversal.";
            var latestEventError = await ValidateLatestPostedLoanEventAsync(
                scope.InstitutionId, loan.Id, repayment, cancellationToken);
            if (latestEventError is not null) return latestEventError;
            if (repayment.LoanSuspendedInterestMinorUnits is not { } suspendedInterest)
                return "This historical repayment has no saved suspended-interest allocation and cannot be reversed safely.";
            if (loan.RepaidPrincipalMinorUnits < repayment.LoanPrincipalMinorUnits)
                return "The loan's posted principal balance no longer supports this repayment reversal.";

            var repaymentLines = repayment.ReadLines();
            var accruedInterest = repaymentLines
                .Where(line => string.Equals(line.Component, "InterestReceivable", StringComparison.OrdinalIgnoreCase))
                .Sum(line => line.CreditMinorUnits);
            if (accruedInterest < 0 || suspendedInterest < 0 ||
                suspendedInterest > repayment.LoanInterestMinorUnits - accruedInterest ||
                !HasComponent(repaymentLines, "InterestReceivable", accruedInterest, false) ||
                !HasComponent(transaction.ReadLines(), "InterestReceivable", accruedInterest, true))
                return "The original repayment's accrued-interest allocation cannot be reversed safely.";

            var schedules = await db.LoanScheduleInstallments
                .Where(item => item.InstitutionId == scope.InstitutionId && item.LoanAccountId == loan.Id)
                .OrderBy(item => item.DueDate).ThenBy(item => item.Sequence)
                .ToListAsync(cancellationToken);
            try
            {
                LoanScheduleCalculator.ReverseRepaymentAllocation(
                    schedules, loan.RepaymentStrategy,
                    repayment.LoanPrincipalMinorUnits, repayment.LoanInterestMinorUnits,
                    repayment.LoanChargesMinorUnits, repayment.LoanPenaltiesMinorUnits,
                    repayment.ValueDate, loan.AdvancePaymentStrategy, loan.AdvancePaymentsAdjustment);
            }
            catch (InvalidOperationException exception) { return exception.Message; }

            loan.RepaidPrincipalMinorUnits = checked(
                loan.RepaidPrincipalMinorUnits - repayment.LoanPrincipalMinorUnits);
            loan.AccruedInterestMinorUnits = checked(loan.AccruedInterestMinorUnits + accruedInterest);
            loan.SuspendedInterestMinorUnits = checked(loan.SuspendedInterestMinorUnits + suspendedInterest);
            loan.Balance = (loan.DisbursedPrincipalMinorUnits - loan.RepaidPrincipalMinorUnits) / 100m;
            var isSettled = LoanScheduleCalculator.IsFullySettled(
                schedules, loan.AccruedInterestMinorUnits, loan.SuspendedInterestMinorUnits);
            if (isSettled)
            {
                loan.Status = "CLOSED";
                loan.OverdueDays = 0;
                await GuarantorExposureService.ReleaseActiveGuarantorsInternalAsync(
                    db, scope.InstitutionId, loan.Id, scope.UserId, "Loan closed on settlement", clock.GetUtcNow(), cancellationToken);
            }
            else
            {
                var holidays = await db.Holidays.AsNoTracking()
                    .Where(item => item.InstitutionId == scope.InstitutionId &&
                        item.HolidayDate <= valueDate &&
                        (item.BranchId == null || item.BranchId == loan.BranchId))
                    .Select(item => item.HolidayDate)
                    .ToListAsync(cancellationToken);
                var delinquency = LoanDelinquencyService.Calculate(
                    loan, schedules, valueDate, holidays.ToHashSet());
                loan.OverdueDays = delinquency.DaysPastDue;
                loan.Status = delinquency.DaysPastDue > 0 ? "DELINQUENT" : "ACTIVE";
            }
            if (loan.RecalculateInterestOnRepayment)
                await recalculationService.RecalculateAsync(scope.InstitutionId, loan.Id, valueDate, cancellationToken);
        }
        else if (isProvision)
        {
            if (loan.Status is not ("ACTIVE" or "DELINQUENT")) return "Provisioning requires an active or delinquent loan.";
            var lines = transaction.ReadLines();
            var provisionError = await ValidateProvisioningPostingAsync(
                scope.InstitutionId, loan,
                new LoanPostingInput(loan.Id, transaction.LoanOperation!, transaction.LoanPrincipalMinorUnits,
                    transaction.LoanInterestMinorUnits, transaction.LoanChargesMinorUnits,
                    transaction.LoanPenaltiesMinorUnits, transaction.LoanManagementFeeMinorUnits),
                transaction.AmountMinorUnits, transaction.ValueDate.ToString("yyyy-MM-dd"), lines, cancellationToken);
            if (provisionError is not null) return provisionError;
            var delta = transaction.LoanOperation == "PROVISION"
                ? transaction.LoanPrincipalMinorUnits
                : -transaction.LoanPrincipalMinorUnits;
            loan.ProvisionedMinorUnits = checked(loan.ProvisionedMinorUnits + delta);
            loan.ProvisioningStatus = loan.ProvisionedMinorUnits > 0 ? "POSTED" : null;
        }
        else if (transaction.LoanOperation == "ACCRUE_INTEREST")
        {
            var posting = new LoanPostingInput(loan.Id, transaction.LoanOperation!, transaction.LoanPrincipalMinorUnits,
                transaction.LoanInterestMinorUnits, transaction.LoanChargesMinorUnits, transaction.LoanPenaltiesMinorUnits,
                transaction.LoanManagementFeeMinorUnits);
            var request = new CreateTransactionRequest(transaction.Type, transaction.Category, transaction.AmountMinorUnits,
                transaction.Currency, transaction.FeeMinorUnits, transaction.TaxMinorUnits, transaction.Reference,
                transaction.Narration, transaction.ValueDate.ToString("yyyy-MM-dd"), transaction.SourceReference,
                transaction.IdempotencyKey, transaction.ReadLines().ToList(), posting);
            var accrualError = await ValidateInterestAccrualAsync(scope, loan, request, posting, cancellationToken);
            if (accrualError is not null) return accrualError;
            loan.AccruedInterestMinorUnits = checked(loan.AccruedInterestMinorUnits + transaction.LoanInterestMinorUnits);
        }
        else if (transaction.LoanOperation is "NON_ACCRUAL" or "ACCRUAL_RESTORE" or "WRITE_OFF" or "RECOVERY")
        {
            var posting = new LoanPostingInput(loan.Id, transaction.LoanOperation!, transaction.LoanPrincipalMinorUnits,
                transaction.LoanInterestMinorUnits, transaction.LoanChargesMinorUnits, transaction.LoanPenaltiesMinorUnits,
                transaction.LoanManagementFeeMinorUnits, transaction.LoanRecoveryNoticeId);
            var request = new CreateTransactionRequest(transaction.Type, transaction.Category, transaction.AmountMinorUnits,
                transaction.Currency, transaction.FeeMinorUnits, transaction.TaxMinorUnits, transaction.Reference,
                transaction.Narration, transaction.ValueDate.ToString("yyyy-MM-dd"), transaction.SourceReference,
                transaction.IdempotencyKey, transaction.ReadLines().ToList(), posting);
            var exceptionError = await ValidateLoanExceptionPostingAsync(scope, loan, request, posting, cancellationToken);
            if (exceptionError is not null) return exceptionError;
            switch (transaction.LoanOperation)
            {
                case "NON_ACCRUAL":
                    loan.AccruedInterestMinorUnits -= transaction.LoanInterestMinorUnits;
                    loan.SuspendedInterestMinorUnits = checked(loan.SuspendedInterestMinorUnits + transaction.LoanInterestMinorUnits);
                    loan.NonAccrualSince = valueDate;
                    break;
                case "ACCRUAL_RESTORE":
                    loan.SuspendedInterestMinorUnits = 0;
                    loan.AccruedInterestMinorUnits = checked(loan.AccruedInterestMinorUnits + transaction.LoanInterestMinorUnits);
                    loan.NonAccrualSince = null;
                    break;
                case "WRITE_OFF":
                    loan.WrittenOffPrincipalMinorUnits = transaction.LoanPrincipalMinorUnits;
                    loan.ProvisionedMinorUnits = Math.Max(0, loan.ProvisionedMinorUnits - Math.Min(loan.ProvisionedMinorUnits, transaction.LoanPrincipalMinorUnits));
                    loan.Balance = 0;
                    loan.Status = "WRITTEN_OFF";
                    loan.WrittenOffAt = valueDate;
                    break;
                case "RECOVERY": loan.RecoveredAfterWriteOffMinorUnits = checked(loan.RecoveredAfterWriteOffMinorUnits + transaction.LoanPrincipalMinorUnits); break;
            }
        }
        else if (transaction.LoanOperation == "EARLY_SETTLEMENT")
        {
            var outstandingPrincipal = transaction.LoanPrincipalMinorUnits;
            loan.RepaidPrincipalMinorUnits = checked(loan.RepaidPrincipalMinorUnits + outstandingPrincipal);
            var accruedPaid = Math.Min(transaction.LoanInterestMinorUnits, loan.AccruedInterestMinorUnits);
            loan.AccruedInterestMinorUnits = checked(loan.AccruedInterestMinorUnits - accruedPaid);
            loan.Balance = 0m;
            loan.Status = "CLOSED";
            loan.OverdueDays = 0;
            await GuarantorExposureService.ReleaseActiveGuarantorsInternalAsync(
                db, scope.InstitutionId, loan.Id, scope.UserId, "Loan closed on early settlement", clock.GetUtcNow(), cancellationToken);
            // mark all schedules as fully paid
            var allSchedules = await db.LoanScheduleInstallments
                .Where(item => item.InstitutionId == scope.InstitutionId && item.LoanAccountId == loan.Id)
                .ToListAsync(cancellationToken);
            foreach (var s in allSchedules)
            {
                s.PrincipalPaidMinorUnits = s.PrincipalDueMinorUnits;
                s.InterestPaidMinorUnits = s.InterestDueMinorUnits;
            }
        }
        else if (transaction.LoanOperation == "REPAYMENT")
        {
            var chronologyError = await ValidateRepaymentChronologyAsync(
                scope.InstitutionId, loan.Id, valueDate, cancellationToken);
            if (chronologyError is not null) return chronologyError;
            var schedules = await db.LoanScheduleInstallments
                .Where(item => item.InstitutionId == scope.InstitutionId && item.LoanAccountId == loan.Id)
                .OrderBy(item => item.DueDate).ThenBy(item => item.Sequence).ToListAsync(cancellationToken);
            if (!LoanScheduleCalculator.HasOutstandingScheduledBalance(schedules))
                return "This loan has no outstanding repayment schedule to allocate against.";
            (long Principal, long Interest, long Charges, long Penalties, long Excess) allocation;
            try
            {
                allocation = LoanScheduleCalculator.AllocateRepayment(
                schedules, loan.RepaymentStrategy, transaction.AmountMinorUnits, valueDate,
                loan.AdvancePaymentStrategy, loan.AdvancePaymentsAdjustment);
            }
            catch (InvalidOperationException exception) { return exception.Message; }
            if (allocation.Principal != transaction.LoanPrincipalMinorUnits ||
                allocation.Interest != transaction.LoanInterestMinorUnits ||
                allocation.Charges != transaction.LoanChargesMinorUnits ||
                allocation.Penalties != transaction.LoanPenaltiesMinorUnits)
                return "A different repayment changed the saved allocation; refresh the quote and journal lines.";
            var accruedPaid = Math.Min(allocation.Interest, loan.AccruedInterestMinorUnits);
            var suspendedPaid = Math.Min(
                loan.SuspendedInterestMinorUnits,
                Math.Max(0, allocation.Interest - accruedPaid));
            if (transaction.LoanSuspendedInterestMinorUnits != suspendedPaid)
                return "Suspended-interest allocation changed before approval; refresh the transaction and journal lines.";
            var lines = transaction.ReadLines();
            var repaymentChargeLedger = GetRepaymentChargeLedger(loan);
            if (allocation.Charges > 0 && repaymentChargeLedger.Error is not null) return repaymentChargeLedger.Error;
            if (!HasComponent(lines, "InterestReceivable", accruedPaid, false) ||
                !HasComponent(lines, "Interest", allocation.Interest - accruedPaid, false) ||
                !HasComponent(lines, "Charges", allocation.Charges, false) ||
                !HasComponent(lines, "Penalties", allocation.Penalties, false) ||
                !HasComponent(lines, "Overpayment", allocation.Excess, false) ||
                (allocation.Charges > 0 && lines.Where(line => string.Equals(line.Component, "Charges", StringComparison.OrdinalIgnoreCase))
                    .Any(line => line.LedgerId != repaymentChargeLedger.LedgerId)))
                return "Repayment interest, charges, penalties, or overpayment changed before approval; refresh the transaction and journal lines.";
            if (allocation.Excess > 0)
            {
                await (overpaymentService ?? new OverpaymentService(db, clock)).DetectAsync(
                    scope.InstitutionId, loan.Id, transaction.AmountMinorUnits,
                    transaction.AmountMinorUnits - allocation.Excess, transaction.Id, cancellationToken);
            }
            ApplyScheduleAllocation(schedules, loan.RepaymentStrategy, allocation.Principal, allocation.Interest,
                allocation.Charges, allocation.Penalties, valueDate,
                loan.AdvancePaymentStrategy, loan.AdvancePaymentsAdjustment);
            loan.RepaidPrincipalMinorUnits += allocation.Principal;
            loan.AccruedInterestMinorUnits -= accruedPaid;
            loan.SuspendedInterestMinorUnits -= suspendedPaid;
            loan.Balance = (loan.DisbursedPrincipalMinorUnits - loan.RepaidPrincipalMinorUnits) / 100m;
            var isSettled = schedules.All(item => item.PrincipalPaidMinorUnits >= item.PrincipalDueMinorUnits
                && item.InterestPaidMinorUnits >= item.InterestDueMinorUnits);
            if (isSettled)
            {
                loan.Status = "CLOSED";
                loan.OverdueDays = 0;
                await GuarantorExposureService.ReleaseActiveGuarantorsInternalAsync(
                    db, scope.InstitutionId, loan.Id, scope.UserId, "Loan closed on settlement", clock.GetUtcNow(), cancellationToken);
            }
            else
            {
                var holidays = await db.Holidays.AsNoTracking()
                    .Where(item => item.InstitutionId == scope.InstitutionId &&
                        item.HolidayDate <= valueDate &&
                        (item.BranchId == null || item.BranchId == loan.BranchId))
                    .Select(item => item.HolidayDate)
                    .ToListAsync(cancellationToken);
                var delinquency = LoanDelinquencyService.Calculate(
                    loan, schedules, valueDate, holidays.ToHashSet());
                loan.OverdueDays = delinquency.DaysPastDue;
                loan.Status = delinquency.DaysPastDue > 0 ? "DELINQUENT" : "ACTIVE";
            }
            if (loan.RecalculateInterestOnRepayment)
            {
                await recalculationService.RecalculateAsync(scope.InstitutionId, loan.Id, valueDate, cancellationToken);
            }
        }
        else return "The saved loan operation is invalid.";

        db.AuditEvents.Add(AuditEvent.Record(scope.InstitutionId, scope.UserId,
            transaction.LoanOperation switch
            {
                "DISBURSEMENT" => "loan-disbursement-posted",
                "PROVISION" => "loan-provision-posted",
                "PROVISION_RELEASE" => "loan-provision-released",
                "ACCRUE_INTEREST" => "loan-interest-accrued",
                "NON_ACCRUAL" => "loan-interest-suspended",
                "ACCRUAL_RESTORE" => "loan-interest-restored",
                "WRITE_OFF" => "loan-written-off",
                "RECOVERY" => "loan-recovery-posted",
                "REPAYMENT_REVERSAL" => "loan-repayment-reversed",
                _ => "loan-repayment-posted"
            },
            "success", "loan-posting-service", transaction.UpdatedAt,
            "LoanAccount", loan.Id.ToString(), transaction.Id.ToString()));
        return null;
    }

    private static (Dictionary<Guid, long> Amounts, string? Error) CalculateDisbursementChargeAmounts(LoanAccount loan, long principalMinorUnits)
    {
        var amounts = new Dictionary<Guid, long>();
        if (loan.Charges.Any(item => item.Status is "PAYMENT_PENDING" or "WAIVER_PENDING" or "REVERSAL_PENDING"))
            return (amounts, "Resolve the pending loan charge decision before posting another disbursement.");
        foreach (var charge in loan.Charges.Where(item =>
            string.Equals(item.PaymentMode, "Payment Upon Processing And Disbursement", StringComparison.OrdinalIgnoreCase) &&
            item.AmountPaid == 0 && string.Equals(item.Status, "ASSESSED", StringComparison.OrdinalIgnoreCase)))
        {
            if (charge.IncomeLedgerId is not { } ledgerId)
                return (amounts, "Every disbursement charge needs an approved income ledger mapping.");
            var amount = CalculateChargeMinorUnits(charge, principalMinorUnits);
            if (amount > 0) amounts[ledgerId] = checked(amounts.GetValueOrDefault(ledgerId) + amount);
        }
        return (amounts, null);
    }

    private static long CalculateChargeMinorUnits(LoanAccountCharge charge, long baseMinorUnits)
    {
        var exact = charge.ChargeFeeType.Trim().Equals("Percentage", StringComparison.OrdinalIgnoreCase)
            ? baseMinorUnits * charge.Value / 100m
            : charge.Value * 100m;
        return decimal.ToInt64(decimal.Round(exact, 0, MidpointRounding.AwayFromZero));
    }

    private static bool ValidateChargeLineMappings(
        IReadOnlyList<PostingLineInput> lines, IReadOnlyDictionary<Guid, long> expectedByLedger)
    {
        var actual = lines.Where(line => string.Equals(line.Component, "Charges", StringComparison.OrdinalIgnoreCase))
            .GroupBy(line => line.LedgerId)
            .ToDictionary(group => group.Key, group => group.Sum(line => line.CreditMinorUnits));
        return actual.Count == expectedByLedger.Count && expectedByLedger.All(item =>
            actual.TryGetValue(item.Key, out var amount) && amount == item.Value &&
            lines.Where(line => line.LedgerId == item.Key && string.Equals(line.Component, "Charges", StringComparison.OrdinalIgnoreCase))
                .All(line => line.DebitMinorUnits == 0));
    }

    private static (Guid? LedgerId, string? Error) GetRepaymentChargeLedger(LoanAccount loan)
    {
        var ledgerIds = loan.Charges.Where(item =>
                string.Equals(item.PaymentMode, "Payment Upon Loan Repayment", StringComparison.OrdinalIgnoreCase))
            .Select(item => item.IncomeLedgerId).Distinct().ToList();
        if (ledgerIds.Count == 0) return (null, null);
        if (ledgerIds.Count != 1 || ledgerIds[0] is null)
            return (null, "Repayment charges must share one active income ledger until charge-level schedule allocations are available.");
        return (ledgerIds[0], null);
    }

    private static bool HasComponent(IReadOnlyList<PostingLineInput> lines, string component, long amount, bool debit)
    {
        var matching = lines.Where(line => string.Equals(line.Component, component, StringComparison.OrdinalIgnoreCase)).ToList();
        if (amount == 0) return matching.Count == 0;
        if (matching.Count == 0) return false;
        return debit
            ? matching.All(line => line.CreditMinorUnits == 0) && matching.Sum(line => line.DebitMinorUnits) == amount
            : matching.All(line => line.DebitMinorUnits == 0) && matching.Sum(line => line.CreditMinorUnits) == amount;
    }

    private static string? ValidateInterestIncomeLedger(LoanAccount loan, IReadOnlyList<PostingLineInput> lines)
    {
        var interestLines = lines.Where(line =>
            string.Equals(line.Component, "Interest", StringComparison.OrdinalIgnoreCase) &&
            (line.DebitMinorUnits != 0 || line.CreditMinorUnits != 0)).ToList();
        if (interestLines.Count == 0) return null;
        if (loan.InterestIncomeLedgerId is not { } approvedLedgerId)
            return "The loan account has no approved interest income ledger mapping.";
        return interestLines.All(line => line.LedgerId == approvedLedgerId)
            ? null
            : "Interest must post to the income ledger saved on the approved loan account.";
    }

    private static void ApplyScheduleAllocation(
        IReadOnlyList<LoanScheduleInstallment> schedules, string strategy,
        long principal, long interest, long charges, long penalties, DateOnly valueDate,
        string? advancePaymentStrategy, string advancePaymentsAdjustment)
    {
        var principalRemaining = principal;
        var interestRemaining = interest;
        var chargesRemaining = charges;
        var penaltiesRemaining = penalties;
        var order = LoanScheduleCalculator.ParseRepaymentStrategy(strategy);
        foreach (var installment in LoanScheduleCalculator.OrderRepaymentInstallments(
                     schedules, valueDate, advancePaymentStrategy, advancePaymentsAdjustment))
        {
            foreach (var component in order)
            {
                if (component == LoanRepaymentComponent.Interest)
                {
                    var applied = Math.Min(interestRemaining, installment.InterestDueMinorUnits - installment.InterestPaidMinorUnits);
                    installment.InterestPaidMinorUnits += applied;
                    interestRemaining -= applied;
                }
                else if (component == LoanRepaymentComponent.Principal)
                {
                    var applied = Math.Min(principalRemaining, installment.PrincipalDueMinorUnits - installment.PrincipalPaidMinorUnits);
                    installment.PrincipalPaidMinorUnits += applied;
                    principalRemaining -= applied;
                }
                else if (component == LoanRepaymentComponent.Charges)
                {
                    var applied = Math.Min(chargesRemaining, installment.ChargesDueMinorUnits - installment.ChargesPaidMinorUnits);
                    installment.ChargesPaidMinorUnits += applied;
                    chargesRemaining -= applied;
                }
                else if (component == LoanRepaymentComponent.Penalties)
                {
                    var applied = Math.Min(penaltiesRemaining, installment.PenaltiesDueMinorUnits - installment.PenaltiesPaidMinorUnits);
                    installment.PenaltiesPaidMinorUnits += applied;
                    penaltiesRemaining -= applied;
                }
            }
        }
    }

    private static IQueryable<FinancialTransaction> ApplyBranchScope(
        IQueryable<FinancialTransaction> query, BranchScope scope) =>
        scope.InstitutionWide
            ? query
            : query.Where(transaction => transaction.BranchId != null &&
                scope.BranchIds.Contains(transaction.BranchId.Value));

    private async Task<TransactionResult> FailAsync(
        BranchScope scope, string action, string error, int statusCode,
        string? entityType, string? entityId, string? correlationId,
        CancellationToken cancellationToken)
    {
        var outcome = statusCode switch
        {
            403 => "denied",
            409 => "conflict",
            _ => "failed"
        };
        // Failures may occur after validation loaded and mutated tracked entities
        // (for example, applying missing product charges to an undisbursed loan).
        // Persist only the audit event; never let a stale tracked entity turn a
        // validation failure into a 500 or concurrency exception.
        db.ChangeTracker.Clear();
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, action, outcome, "transaction-service",
            clock.GetUtcNow(), entityType, entityId, correlationId));
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            // Audit logging is best-effort; do not mask the original failure.
        }
        return TransactionResult.Fail(error, statusCode);
    }

    private Task<string> NextNumberAsync(Guid institutionId, CancellationToken cancellationToken) =>
        new NumberSequenceService(db).NextTransactionNumberAsync(institutionId, cancellationToken);

    private Task<string> NextJournalNumberAsync(Guid institutionId, CancellationToken cancellationToken) =>
        new NumberSequenceService(db).NextJournalNumberAsync(institutionId, cancellationToken);

    private static string Fingerprint(CreateTransactionRequest request)
    {
        var lines = string.Join("|", NormalizeLines(request.Lines)
            .Select(line => $"{line.LedgerId}:{line.DebitMinorUnits}:{line.CreditMinorUnits}:{line.Component}"));
        var loan = request.LoanPosting is { } posting
            ? $"{posting.LoanAccountId}:{posting.Operation}:{posting.PrincipalMinorUnits}:{posting.InterestMinorUnits}:{posting.ChargesMinorUnits}:{posting.PenaltiesMinorUnits}:{posting.ManagementFeeMinorUnits}"
            : "";
        var share = request.SharePosting is { } sp
            ? $"{sp.ShareAccountId}:{sp.CounterpartyShareAccountId}:{sp.Operation}:{sp.Units}:{sp.DividendDeclarationId}:{sp.DividendPayoutId}"
            : "";
        return Fingerprint(
            request.Type.Trim(),
            request.Category.Trim(),
            request.AmountMinorUnits,
            request.Currency.Trim().ToUpperInvariant(),
            request.FeeMinorUnits,
            request.TaxMinorUnits,
            request.Reference.Trim(),
            request.Narration.Trim(),
            request.ValueDate,
            request.SourceReference.Trim(),
            $"{loan}:{request.LoanPosting?.RecoveryNoticeId?.ToString() ?? ""}:{share}",
            lines);
    }

    private static string Fingerprint(params object[] values) =>
        Fingerprint(string.Join("\u001f", values.Select(value => value?.ToString() ?? "")));

    private static string Fingerprint(string value) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));

    private static IReadOnlyList<PostingLineInput> NormalizeLines(IEnumerable<PostingLineInput> lines) =>
        lines.Select(line => new PostingLineInput(line.LedgerId, line.DebitMinorUnits, line.CreditMinorUnits, line.Component?.Trim()))
            .OrderBy(line => line.LedgerId).ThenBy(line => line.Component).ToList();

    private static string? ResolveCoaEventType(CreateTransactionRequest request)
    {
        var type = request.Type?.Trim() ?? "";
        var operation = request.LoanPosting?.Operation?.Trim().ToUpperInvariant() ?? "";
        return type.ToLowerInvariant() switch
        {
            "disburse loan" => "LOAN_DISBURSEMENT",
            "loan repayment" => "REPAYMENT",
            "loan interest accrual" => "INTEREST_ACCRUAL",
            "loan write off" => "WRITE_OFF",
            "loan recovery" => "RECOVERY",
            "loan provision" => "PROVISION",
            "loan provision release" => "PROVISION_RELEASE",
            "loan interest suspense" => "INTEREST_SUSPENSE",
            "loan interest restore" => "INTEREST_RESTORE",
            "savings deposit" => "SAVINGS_DEPOSIT",
            "savings withdrawal" => "SAVINGS_WITHDRAWAL",
            "overpayment refund" => "OVERPAYMENT_REFUND",
            _ => operation switch
            {
                "DISBURSEMENT" => "LOAN_DISBURSEMENT",
                "REPAYMENT" => "REPAYMENT",
                "ACCRUE_INTEREST" => "INTEREST_ACCRUAL",
                "WRITE_OFF" => "WRITE_OFF",
                "RECOVERY" => "RECOVERY",
                "PROVISION" => "PROVISION",
                "PROVISION_RELEASE" => "PROVISION_RELEASE",
                "NON_ACCRUAL" => "INTEREST_SUSPENSE",
                "ACCRUAL_RESTORE" => "INTEREST_RESTORE",
                _ => null
            }
        };
    }

    private static string? Validate(CreateTransactionRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Type)) return "A transaction type is required.";
        if (string.IsNullOrWhiteSpace(request.Category)) return "A transaction category is required.";
        if (request.AmountMinorUnits <= 0) return "The amount must be greater than zero.";
        if (request.FeeMinorUnits < 0 || request.TaxMinorUnits < 0) return "Fees and tax cannot be negative.";
        if (request.FeeMinorUnits > 0)
            return "Non-zero transaction fees require an approved fee component and matching COA journal mapping.";
        if (request.TaxMinorUnits > 0)
            return "Non-zero transaction taxes require an active tax-component mapping and matching COA journal line.";
        if (string.IsNullOrWhiteSpace(request.Currency)) return "A currency is required.";
        if (string.IsNullOrWhiteSpace(request.SourceReference)) return "A source reference is required.";
        if (string.IsNullOrWhiteSpace(request.IdempotencyKey)) return "An idempotency key is required.";
        if (!DateOnly.TryParse(request.ValueDate, out _)) return "A valid value date is required.";
        var isLoanType = string.Equals(request.Type, "Disburse Loan", StringComparison.OrdinalIgnoreCase)
            || string.Equals(request.Type, "Loan Repayment", StringComparison.OrdinalIgnoreCase)
            || string.Equals(request.Type, "Loan Provision", StringComparison.OrdinalIgnoreCase)
            || string.Equals(request.Type, "Loan Provision Release", StringComparison.OrdinalIgnoreCase)
            || request.Type is "Loan Interest Accrual" or "Loan Interest Suspense" or
                "Loan Interest Restore" or "Loan Write Off" or "Loan Recovery";
        if (isLoanType != (request.LoanPosting is not null))
            return isLoanType ? "Link the loan account and its component allocations before submitting." : "Loan allocation details are only valid for loan transactions.";
        return ValidateLines(request.Lines, allowSharedLedger: request.DestinationSavingsAccountId.HasValue || request.SharePosting?.CounterpartyShareAccountId is not null);
    }

    private static bool IsUniqueViolation(DbUpdateException exception)
    {
        for (var current = exception as Exception; current is not null; current = current.InnerException)
        {
            if (current is Npgsql.PostgresException { SqlState: "23505" }) return true;
        }
        return false;
    }

    private static string? ValidateLines(IReadOnlyList<PostingLineInput> lines, bool allowSharedLedger = false)
    {
        if (lines.Count < 2) return "A balanced journal needs at least two posting lines.";
        if (lines.Any(line => line.LedgerId == Guid.Empty)) return "Every posting line needs an approved ledger.";
        if (lines.Any(line => line.DebitMinorUnits < 0 || line.CreditMinorUnits < 0))
            return "Posting line amounts cannot be negative.";
        if (lines.Any(line => line.DebitMinorUnits > 0 && line.CreditMinorUnits > 0))
            return "A posting line cannot be both a debit and a credit.";
        if (lines.Any(line => line.DebitMinorUnits == 0 && line.CreditMinorUnits == 0))
            return "Every posting line must carry an amount.";
        var distinctLedgers = lines.Select(line => line.LedgerId).Distinct().Count();
        if (!allowSharedLedger && distinctLedgers != lines.Count) return "A ledger cannot appear more than once in a journal.";
        var debit = lines.Sum(line => line.DebitMinorUnits);
        var credit = lines.Sum(line => line.CreditMinorUnits);
        if (debit == 0 || credit == 0) return "A journal needs both a debit and a credit.";
        return debit == credit ? null : "Debit and credit totals must balance.";
    }

    private async Task<(IReadOnlySet<DateOnly> Holidays, IReadOnlySet<DayOfWeek> ClosedWeekdays)> LoadCalendarExclusionsAsync(
        Guid institutionId, Guid? branchId, CancellationToken cancellationToken)
    {
        var holidays = (await db.Holidays.AsNoTracking()
            .Where(h => h.InstitutionId == institutionId && (h.BranchId == null || h.BranchId == branchId))
            .Select(h => h.HolidayDate)
            .ToListAsync(cancellationToken))
            .ToHashSet();

        if (branchId is { } bid)
        {
            var specialClosed = await db.BranchSpecialDates.AsNoTracking()
                .Where(d => d.BranchId == bid && d.IsClosed)
                .Select(d => d.Date)
                .ToListAsync(cancellationToken);
            foreach (var date in specialClosed) holidays.Add(date);

            var closedDays = (await db.BranchScheduleDays.AsNoTracking()
                .Where(d => d.BranchId == bid && !d.IsOpen)
                .Select(d => d.Day)
                .ToListAsync(cancellationToken))
                .ToHashSet();
            return (holidays, closedDays);
        }

        return (holidays, new HashSet<DayOfWeek>());
    }

    private async Task<(IReadOnlyList<LoanScheduleInstallment> Schedule, string? Error)> RepairMissingScheduleAsync(
        Guid institutionId, LoanAccount loan, bool persist, CancellationToken cancellationToken)
    {
        if (loan.DisbursedPrincipalMinorUnits <= 0)
            return (Array.Empty<LoanScheduleInstallment>(), "This loan has no outstanding repayment schedule to allocate against.");
        var hasAny = await db.LoanScheduleInstallments.AsNoTracking()
            .AnyAsync(item => item.InstitutionId == institutionId && item.LoanAccountId == loan.Id, cancellationToken);
        if (hasAny)
        {
            var existing = await db.LoanScheduleInstallments.AsNoTracking()
                .Where(item => item.InstitutionId == institutionId && item.LoanAccountId == loan.Id)
                .OrderBy(item => item.DueDate).ThenBy(item => item.Sequence).ToListAsync(cancellationToken);
            return (existing, null);
        }

        var disbursementDate = await db.LoanDisbursementDetails.AsNoTracking()
            .Where(item => item.InstitutionId == institutionId && item.LoanAccountId == loan.Id && item.ActualDisbursementDate.HasValue)
            .OrderBy(item => item.ActualDisbursementDate)
            .Select(item => item.ActualDisbursementDate)
            .FirstOrDefaultAsync(cancellationToken);
        var startDate = disbursementDate ?? DateOnly.FromDateTime(loan.CreatedAt.UtcDateTime);
        try
        {
            var (holidays, closedWeekdays) = await LoadCalendarExclusionsAsync(institutionId, loan.BranchId, cancellationToken);
            var schedule = LoanScheduleCalculator.BuildSchedule(loan, startDate, loan.DisbursedPrincipalMinorUnits, holidays, closedWeekdays).ToList();
            foreach (var installment in schedule)
            {
                installment.Id = installment.Id == Guid.Empty ? Guid.NewGuid() : installment.Id;
                installment.InstitutionId = institutionId;
                installment.LoanAccountId = loan.Id;
            }
            db.LoanScheduleInstallments.AddRange(schedule);
            if (persist)
                await db.SaveChangesAsync(cancellationToken);
            return (schedule, null);
        }
        catch (Exception exception) when (exception is ArgumentException or InvalidOperationException)
        {
            return (Array.Empty<LoanScheduleInstallment>(), exception.Message);
        }
    }

    private async Task<string?> CheckFiscalPeriodLockAsync(
        Guid institutionId, DateOnly valueDate, CancellationToken cancellationToken)
    {
        var lockedYear = await db.FinancialYears.AsNoTracking()
            .Where(fy => fy.InstitutionId == institutionId &&
                (fy.AccountLocked || fy.IsClosed) &&
                fy.FyStart <= valueDate && fy.FyEnd >= valueDate)
            .OrderByDescending(fy => fy.IsClosed)
            .FirstOrDefaultAsync(cancellationToken);
        if (lockedYear is null) return null;
        var state = lockedYear.IsClosed ? "closed" : "locked";
        return $"Fiscal period '{lockedYear.Label}' ({lockedYear.FyStart:yyyy-MM-dd} to {lockedYear.FyEnd:yyyy-MM-dd}) is {state}. Posting with value date {valueDate:yyyy-MM-dd} is blocked.";
    }
}
