using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Auditing;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Transactions;

public sealed class CollectionSheetBatch
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid BranchId { get; set; }
    public Guid GroupId { get; set; }
    public DateOnly MeetingDate { get; set; }
    public Guid SettlementLedgerId { get; set; }
    public long TotalLoanCollectedMinorUnits { get; set; }
    public long TotalSavingsCollectedMinorUnits { get; set; }
    public int AttendanceCount { get; set; }
    public int SubmittedTransactionCount { get; set; }
    public string Status { get; set; } = "SUBMITTED";
    public string? IdempotencyKey { get; set; }
    public Guid MakerUserId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed record CollectionSheetMemberRow(
    Guid ClientId,
    string MemberName,
    Guid? LoanAccountId,
    string? LoanAccountNumber,
    long ExpectedLoanRepaymentMinorUnits,
    long OverdueMinorUnits,
    Guid? SavingsAccountId,
    string? SavingsAccountNumber,
    long CurrentSavingsBalanceMinorUnits);

public sealed record CollectionSheetPreviewView(
    Guid GroupId,
    string GroupName,
    Guid? BranchId,
    DateOnly MeetingDate,
    IReadOnlyList<CollectionSheetMemberRow> Members,
    long TotalExpectedLoanMinorUnits);

public sealed record CollectionSheetMemberSubmission(
    Guid ClientId,
    bool Present,
    Guid? LoanAccountId,
    long LoanRepaymentMinorUnits,
    Guid? SavingsAccountId,
    long SavingsDepositMinorUnits,
    string? Note = null);

public sealed record SubmitCollectionSheetRequest(
    Guid GroupId,
    DateOnly MeetingDate,
    Guid SettlementLedgerId,
    IReadOnlyList<CollectionSheetMemberSubmission> Entries,
    string? Reference = null,
    string? IdempotencyKey = null,
    long? ExpectedTotalMinorUnits = null);

public sealed record SubmitCollectionSheetResult(
    bool Success,
    string? Error,
    int StatusCode,
    Guid? BatchId,
    IReadOnlyList<Guid> SubmittedTransactionIds,
    long TotalCollectedMinorUnits);

public sealed class CollectionSheetService(
    EnterpriseDbContext db,
    TransactionPostingService transactions,
    TimeProvider clock)
{
    public async Task<(CollectionSheetPreviewView? Preview, string? Error, int StatusCode)> GenerateAsync(
        BranchScope scope, Guid groupId, DateOnly meetingDate, CancellationToken cancellationToken)
    {
        var group = await db.MemberGroups.AsNoTracking().SingleOrDefaultAsync(
            g => g.Id == groupId && g.InstitutionId == scope.InstitutionId, cancellationToken);
        if (group is null)
            return (null, "Group not found.", 404);
        if (group.BranchId is { } branchId && !scope.Allows(branchId))
            return (null, "Group is outside your granted branch scope.", 403);

        var memberIds = await db.GroupMembers.AsNoTracking()
            .Where(gm => gm.InstitutionId == scope.InstitutionId && gm.GroupId == groupId && gm.Status == "ACTIVE")
            .Select(gm => gm.ClientId)
            .ToListAsync(cancellationToken);

        var clients = await db.Clients.AsNoTracking()
            .Where(c => c.InstitutionId == scope.InstitutionId && memberIds.Contains(c.Id))
            .OrderBy(c => c.FullName)
            .ToListAsync(cancellationToken);

        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == scope.InstitutionId && memberIds.Contains(l.ClientId) &&
                (l.Status == "ACTIVE" || l.Status == "DISBURSED" || l.Status == "DELINQUENT"))
            .ToListAsync(cancellationToken);
        var loanIds = loans.Select(l => l.Id).ToList();
        var installments = loanIds.Count == 0
            ? []
            : await db.LoanScheduleInstallments.AsNoTracking()
                .Where(i => i.InstitutionId == scope.InstitutionId && loanIds.Contains(i.LoanAccountId) && i.DueDate <= meetingDate)
                .ToListAsync(cancellationToken);

        var savings = await db.SavingsAccounts.AsNoTracking()
            .Where(s => s.InstitutionId == scope.InstitutionId && memberIds.Contains(s.ClientId) && s.Status == "Active")
            .ToListAsync(cancellationToken);

        var rows = new List<CollectionSheetMemberRow>();
        foreach (var client in clients)
        {
            var loan = loans.FirstOrDefault(l => l.ClientId == client.Id);
            long expectedDue = 0;
            long overdue = 0;
            if (loan is not null)
            {
                var dueItems = installments.Where(i => i.LoanAccountId == loan.Id).ToList();
                expectedDue = dueItems.Sum(i =>
                    Math.Max(0, i.PrincipalDueMinorUnits - i.PrincipalPaidMinorUnits) +
                    Math.Max(0, i.InterestDueMinorUnits - i.InterestPaidMinorUnits) +
                    Math.Max(0, i.ChargesDueMinorUnits - i.ChargesPaidMinorUnits) +
                    Math.Max(0, i.PenaltiesDueMinorUnits - i.PenaltiesPaidMinorUnits));
                overdue = dueItems.Where(i => i.DueDate < meetingDate).Sum(i =>
                    Math.Max(0, i.PrincipalDueMinorUnits - i.PrincipalPaidMinorUnits) +
                    Math.Max(0, i.InterestDueMinorUnits - i.InterestPaidMinorUnits));
            }
            var sav = savings.FirstOrDefault(s => s.ClientId == client.Id);
            rows.Add(new CollectionSheetMemberRow(
                client.Id, client.FullName,
                loan?.Id, loan?.AccountNumber, expectedDue, overdue,
                sav?.Id, sav?.AccountNumber, sav?.BalanceMinorUnits ?? 0));
        }

        return (new CollectionSheetPreviewView(
            group.Id, group.Name, group.BranchId, meetingDate, rows, rows.Sum(r => r.ExpectedLoanRepaymentMinorUnits)),
            null, 200);
    }

    public async Task<SubmitCollectionSheetResult> SubmitAsync(
        BranchScope scope, SubmitCollectionSheetRequest input, CancellationToken cancellationToken)
    {
        if (input.Entries is null || input.Entries.Count == 0)
            return new SubmitCollectionSheetResult(false, "Collection sheet requires at least one member entry.", 400, null, [], 0);
        if (input.Entries.Any(e => e.LoanRepaymentMinorUnits < 0 || e.SavingsDepositMinorUnits < 0))
            return new SubmitCollectionSheetResult(false, "Collection amounts cannot be negative.", 400, null, [], 0);

        var idempotencyKey = string.IsNullOrWhiteSpace(input.IdempotencyKey) ? null : input.IdempotencyKey.Trim();
        if (idempotencyKey is not null)
        {
            if (idempotencyKey.Length > 128)
                return new SubmitCollectionSheetResult(false, "Idempotency key cannot exceed 128 characters.", 400, null, [], 0);
            var existingKey = await db.CollectionSheetBatches.AsNoTracking()
                .AnyAsync(b => b.InstitutionId == scope.InstitutionId && b.IdempotencyKey == idempotencyKey, cancellationToken);
            if (existingKey)
                return new SubmitCollectionSheetResult(false, "A collection sheet with this idempotency key has already been submitted.", 409, null, [], 0);
        }

        var group = await db.MemberGroups.AsNoTracking().SingleOrDefaultAsync(
            g => g.Id == input.GroupId && g.InstitutionId == scope.InstitutionId, cancellationToken);
        if (group is null)
            return new SubmitCollectionSheetResult(false, "Group not found.", 404, null, [], 0);
        var branchId = group.BranchId ?? (scope.InstitutionWide
            ? await db.Branches.AsNoTracking().Where(b => b.InstitutionId == scope.InstitutionId).Select(b => (Guid?)b.Id).FirstOrDefaultAsync(cancellationToken)
            : scope.BranchIds.FirstOrDefault());
        if (branchId is not { } resolvedBranch || !scope.Allows(resolvedBranch))
            return new SubmitCollectionSheetResult(false, "Group is outside your granted branch scope.", 403, null, [], 0);

        var duplicateBatch = await db.CollectionSheetBatches.AsNoTracking()
            .AnyAsync(b => b.InstitutionId == scope.InstitutionId && b.GroupId == input.GroupId && b.MeetingDate == input.MeetingDate && b.Status == "SUBMITTED", cancellationToken);
        if (duplicateBatch)
            return new SubmitCollectionSheetResult(false, "A collection sheet has already been submitted for this group and meeting date.", 409, null, [], 0);

        var settlementMatch = await (from l in db.CoaLedgers.AsNoTracking()
                                     join g in db.CoaGroups.AsNoTracking() on l.GroupId equals g.Id
                                     where l.InstitutionId == scope.InstitutionId && g.InstitutionId == scope.InstitutionId &&
                                           l.Id == input.SettlementLedgerId && l.IsActive && g.IsActive
                                     select new { l.Id, g.GroupType }).SingleOrDefaultAsync(cancellationToken);
        var settlementIsAsset = settlementMatch is not null &&
            (string.Equals(settlementMatch.GroupType, "Asset", StringComparison.OrdinalIgnoreCase) ||
             string.Equals(settlementMatch.GroupType, "Assets", StringComparison.OrdinalIgnoreCase));
        if (!settlementIsAsset)
            return new SubmitCollectionSheetResult(false, "Select an active cash or bank asset settlement ledger.", 400, null, [], 0);

        var activeMemberIds = (await db.GroupMembers.AsNoTracking()
            .Where(gm => gm.InstitutionId == scope.InstitutionId && gm.GroupId == input.GroupId && gm.Status == "ACTIVE")
            .Select(gm => gm.ClientId)
            .ToListAsync(cancellationToken)).ToHashSet();

        var seenClients = new HashSet<Guid>();
        var seenLoans = new HashSet<Guid>();
        var seenSavings = new HashSet<Guid>();
        long expectedTotal = 0;
        try
        {
            foreach (var entry in input.Entries)
            {
                if (!activeMemberIds.Contains(entry.ClientId))
                    return new SubmitCollectionSheetResult(false, "Member does not belong to the specified group.", 400, null, [], 0);
                if (!seenClients.Add(entry.ClientId))
                    return new SubmitCollectionSheetResult(false, "Duplicate member entry detected in the collection sheet.", 400, null, [], 0);
                if (entry.LoanAccountId is { } lid && !seenLoans.Add(lid))
                    return new SubmitCollectionSheetResult(false, "Duplicate loan account entry detected in the collection sheet.", 400, null, [], 0);
                if (entry.SavingsAccountId is { } sid && !seenSavings.Add(sid))
                    return new SubmitCollectionSheetResult(false, "Duplicate savings account entry detected in the collection sheet.", 400, null, [], 0);
                expectedTotal = checked(expectedTotal + entry.LoanRepaymentMinorUnits + entry.SavingsDepositMinorUnits);
            }
        }
        catch (OverflowException)
        {
            return new SubmitCollectionSheetResult(false, "Collection sheet total exceeds the supported amount range.", 400, null, [], 0);
        }

        if (expectedTotal == 0)
            return new SubmitCollectionSheetResult(false, "Enter at least one non-zero loan repayment or savings deposit.", 400, null, [], 0);
        if (input.ExpectedTotalMinorUnits is { } declaredTotal && declaredTotal != expectedTotal)
            return new SubmitCollectionSheetResult(false, "Declared collection sheet total does not match the sum of member entries.", 400, null, [], 0);

        var now = clock.GetUtcNow();
        var batchId = Guid.NewGuid();
        var refPrefix = string.IsNullOrWhiteSpace(input.Reference)
            ? await new NumberSequenceService(db).NextCollectionSheetNumberAsync(scope.InstitutionId, cancellationToken)
            : input.Reference.Trim();
        var submittedIds = new List<Guid>();
        long totalLoan = 0;
        long totalSavings = 0;

        await using var dbTransaction = db.Database.IsRelational()
            ? await db.Database.BeginTransactionAsync(cancellationToken)
            : null;

        async Task<SubmitCollectionSheetResult> AbortAsync(string message, int statusCode)
        {
            if (dbTransaction is not null)
            {
                await dbTransaction.RollbackAsync(cancellationToken);
                db.ChangeTracker.Clear();
            }
            else if (submittedIds.Count > 0)
            {
                var orphans = await db.FinancialTransactions
                    .Where(t => t.InstitutionId == scope.InstitutionId && submittedIds.Contains(t.Id))
                    .ToListAsync(cancellationToken);
                var orphanIds = orphans.Select(t => t.Id).ToList();
                var orphanApprovals = await db.TransactionApprovals
                    .Where(a => a.InstitutionId == scope.InstitutionId && orphanIds.Contains(a.TransactionId))
                    .ToListAsync(cancellationToken);
                db.TransactionApprovals.RemoveRange(orphanApprovals);
                db.FinancialTransactions.RemoveRange(orphans);
                await db.SaveChangesAsync(cancellationToken);
            }
            return new SubmitCollectionSheetResult(false, message, statusCode, null, [], 0);
        }

        for (var i = 0; i < input.Entries.Count; i++)
        {
            var entry = input.Entries[i];
            if (entry.LoanRepaymentMinorUnits > 0)
            {
                if (entry.LoanAccountId is not { } loanId)
                    return await AbortAsync("Loan account ID is required for loan repayment entries.", 400);

                var loan = await db.LoanAccounts.Include(l => l.Charges).AsNoTracking().SingleOrDefaultAsync(
                    l => l.Id == loanId && l.InstitutionId == scope.InstitutionId, cancellationToken);
                if (loan is null || loan.ClientId != entry.ClientId)
                    return await AbortAsync("Loan account does not belong to the specified member.", 400);

                var (quote, quoteError) = await transactions.GetLoanRepaymentQuoteAsync(
                    scope, loan.Id, entry.LoanRepaymentMinorUnits, input.MeetingDate, cancellationToken);
                if (quote is null)
                    return await AbortAsync(quoteError ?? $"Could not quote repayment for {loan.AccountNumber}.", 409);

                var lines = new List<PostingLineInput>
                {
                    new(input.SettlementLedgerId, entry.LoanRepaymentMinorUnits, 0, "Cash")
                };
                if (quote.PrincipalMinorUnits > 0)
                {
                    var ledger = await FindLedgerByCodesAsync(scope.InstitutionId, ["1201", "1101", "1200"], cancellationToken);
                    if (ledger is null) return await AbortAsync("Loan principal receivable ledger not configured.", 409);
                    lines.Add(new PostingLineInput(ledger.Id, 0, quote.PrincipalMinorUnits, "Principal"));
                }
                var accruedPaid = Math.Min(quote.InterestMinorUnits, loan.AccruedInterestMinorUnits);
                var cashInterest = quote.InterestMinorUnits - accruedPaid;
                if (accruedPaid > 0)
                {
                    var ledger = await FindLedgerByCodesAsync(scope.InstitutionId, ["1205", "1105", "1301"], cancellationToken);
                    if (ledger is null) return await AbortAsync("Accrued interest receivable ledger not configured.", 409);
                    lines.Add(new PostingLineInput(ledger.Id, 0, accruedPaid, "InterestReceivable"));
                }
                if (cashInterest > 0)
                {
                    var intIncId = loan.InterestIncomeLedgerId ??
                        (await FindLedgerByCodesAsync(scope.InstitutionId, ["4001", "4101"], cancellationToken))?.Id;
                    if (intIncId is not { } resolvedInt) return await AbortAsync("Interest income ledger not configured.", 409);
                    lines.Add(new PostingLineInput(resolvedInt, 0, cashInterest, "Interest"));
                }
                if (quote.ChargesMinorUnits > 0)
                {
                    var chgId = loan.Charges.FirstOrDefault(c => c.IncomeLedgerId.HasValue)?.IncomeLedgerId ??
                        loan.ManagementFeeLedgerId ??
                        (await FindLedgerByCodesAsync(scope.InstitutionId, ["4100", "4002"], cancellationToken))?.Id;
                    if (chgId is not { } resolvedChg) return await AbortAsync("Charge income ledger not configured.", 409);
                    lines.Add(new PostingLineInput(resolvedChg, 0, quote.ChargesMinorUnits, "Charges"));
                }
                if (quote.PenaltiesMinorUnits > 0)
                {
                    var pen = await FindLedgerByCodesAsync(scope.InstitutionId, ["4003", "4103", "4100"], cancellationToken);
                    if (pen is null) return await AbortAsync("Penalty income ledger not configured.", 409);
                    lines.Add(new PostingLineInput(pen.Id, 0, quote.PenaltiesMinorUnits, "Penalties"));
                }
                if (quote.OverpaymentMinorUnits > 0)
                {
                    var ovp = await FindLedgerByCodesAsync(scope.InstitutionId, ["2004"], cancellationToken);
                    if (ovp is null) return await AbortAsync("Overpayment liability ledger (2004) not configured.", 409);
                    lines.Add(new PostingLineInput(ovp.Id, 0, quote.OverpaymentMinorUnits, "Overpayment"));
                }

                var req = new CreateTransactionRequest(
                    "Loan Repayment", "Loan", entry.LoanRepaymentMinorUnits, "TZS", 0, 0,
                    $"Collection sheet {group.Name} - {loan.AccountNumber}",
                    entry.Note ?? $"Group collection sheet repayment ({input.MeetingDate:yyyy-MM-dd}).",
                    input.MeetingDate.ToString("yyyy-MM-dd"),
                    $"{refPrefix}-L{i + 1}",
                    $"cs-{batchId:N}-l-{i + 1}",
                    lines,
                    new LoanPostingInput(loan.Id, "REPAYMENT", quote.PrincipalMinorUnits, quote.InterestMinorUnits, quote.ChargesMinorUnits, quote.PenaltiesMinorUnits, 0),
                    Channel: TransactionChannelResolver.CashOffice);
                var created = await transactions.CreateAsync(scope, loan.BranchId ?? resolvedBranch, req, cancellationToken);
                if (created.Transaction is null)
                    return await AbortAsync(created.Error ?? "Loan repayment submission failed.", created.StatusCode);
                var submitted = created.Transaction.Status == TransactionStatus.Draft
                    ? await transactions.SubmitAsync(scope, created.Transaction.Id, cancellationToken)
                    : created;
                if (submitted.Transaction is null)
                    return await AbortAsync(submitted.Error ?? "Loan repayment submit failed.", submitted.StatusCode);
                submittedIds.Add(submitted.Transaction.Id);
                totalLoan = checked(totalLoan + entry.LoanRepaymentMinorUnits);
            }

            if (entry.SavingsDepositMinorUnits > 0)
            {
                if (entry.SavingsAccountId is not { } savId)
                    return await AbortAsync("Savings account ID is required for savings deposit entries.", 400);

                var sav = await db.SavingsAccounts.AsNoTracking().SingleOrDefaultAsync(
                    s => s.Id == savId && s.InstitutionId == scope.InstitutionId, cancellationToken);
                if (sav is null || sav.ClientId != entry.ClientId)
                    return await AbortAsync("Savings account does not belong to the specified member.", 400);
                var product = await db.SavingsProducts.AsNoTracking().SingleOrDefaultAsync(
                    p => p.Id == sav.ProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
                var savLedger = await FindLedgerByCodesAsync(scope.InstitutionId, product is null ? [] : [product.GeneralLedgerCode], cancellationToken);
                if (savLedger is null)
                    return await AbortAsync("Savings product control ledger is missing or inactive.", 409);

                var req = new CreateTransactionRequest(
                    "Savings Deposit", "Savings", entry.SavingsDepositMinorUnits, "TZS", 0, 0,
                    $"Collection sheet {group.Name} - {sav.AccountNumber}",
                    entry.Note ?? $"Group collection sheet deposit ({input.MeetingDate:yyyy-MM-dd}).",
                    input.MeetingDate.ToString("yyyy-MM-dd"),
                    $"{refPrefix}-S{i + 1}",
                    $"cs-{batchId:N}-s-{i + 1}",
                    [
                        new PostingLineInput(input.SettlementLedgerId, entry.SavingsDepositMinorUnits, 0, "Cash"),
                        new PostingLineInput(savLedger.Id, 0, entry.SavingsDepositMinorUnits, "Savings")
                    ],
                    SavingsAccountId: sav.Id,
                    Channel: TransactionChannelResolver.CashOffice);
                var created = await transactions.CreateAsync(scope, sav.BranchId ?? resolvedBranch, req, cancellationToken);
                if (created.Transaction is null)
                    return await AbortAsync(created.Error ?? "Savings deposit submission failed.", created.StatusCode);
                var submitted = created.Transaction.Status == TransactionStatus.Draft
                    ? await transactions.SubmitAsync(scope, created.Transaction.Id, cancellationToken)
                    : created;
                if (submitted.Transaction is null)
                    return await AbortAsync(submitted.Error ?? "Savings deposit submit failed.", submitted.StatusCode);
                submittedIds.Add(submitted.Transaction.Id);
                totalSavings = checked(totalSavings + entry.SavingsDepositMinorUnits);
            }
        }

        if (submittedIds.Count == 0)
            return await AbortAsync("Enter at least one non-zero loan repayment or savings deposit.", 400);

        var batch = new CollectionSheetBatch
        {
            Id = batchId,
            InstitutionId = scope.InstitutionId,
            BranchId = resolvedBranch,
            GroupId = group.Id,
            MeetingDate = input.MeetingDate,
            SettlementLedgerId = input.SettlementLedgerId,
            TotalLoanCollectedMinorUnits = totalLoan,
            TotalSavingsCollectedMinorUnits = totalSavings,
            AttendanceCount = input.Entries.Count(e => e.Present),
            SubmittedTransactionCount = submittedIds.Count,
            Status = "SUBMITTED",
            IdempotencyKey = idempotencyKey,
            MakerUserId = scope.UserId,
            CreatedAt = now
        };
        db.CollectionSheetBatches.Add(batch);
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "collection-sheet-submitted", "success", "collection-sheet-service", now,
            "CollectionSheetBatch", batch.Id.ToString(), $"{group.Name}: {submittedIds.Count} txns, total {totalLoan + totalSavings}"));
        await db.SaveChangesAsync(cancellationToken);
        if (dbTransaction is not null) await dbTransaction.CommitAsync(cancellationToken);

        return new SubmitCollectionSheetResult(true, null, 202, batch.Id, submittedIds, totalLoan + totalSavings);
    }

    public async Task<IReadOnlyList<CollectionSheetBatch>> GetHistoryAsync(
        BranchScope scope, Guid? groupId, CancellationToken cancellationToken)
    {
        var query = db.CollectionSheetBatches.AsNoTracking()
            .Where(b => b.InstitutionId == scope.InstitutionId);
        if (groupId is { } gid)
            query = query.Where(b => b.GroupId == gid);
        var items = await query.OrderByDescending(b => b.CreatedAt).Take(100).ToListAsync(cancellationToken);
        return scope.InstitutionWide ? items : items.Where(b => scope.Allows(b.BranchId)).ToList();
    }

    private async Task<Accounting.CoaLedger?> FindLedgerByCodesAsync(
        Guid institutionId, string[] codes, CancellationToken cancellationToken)
    {
        foreach (var code in codes)
        {
            if (string.IsNullOrWhiteSpace(code)) continue;
            var matches = await db.CoaLedgers.AsNoTracking()
                .Where(l => l.InstitutionId == institutionId && l.Code == code.Trim() && l.IsActive)
                .ToListAsync(cancellationToken);
            if (matches.Count == 1) return matches[0];
        }
        return null;
    }
}
