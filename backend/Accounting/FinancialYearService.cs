using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed record CreateFinancialYearInput(
    string? Label,
    string? Prefix,
    DateOnly FyStart,
    DateOnly FyEnd,
    bool IsActive);

public sealed record UpdateFinancialYearInput(
    string? Label,
    string? Prefix);

public sealed record LockFinancialYearInput(bool Locked);

public sealed record CloseFinancialYearInput(Guid RetainedEarningsLedgerId);

public sealed record ReopenFinancialYearInput(string? Reason);

public sealed record FinancialYearCloseLine(
    Guid LedgerId,
    string LedgerCode,
    string LedgerName,
    string AccountClass,
    long BalanceMinorUnits,
    long ClosingDebitMinorUnits,
    long ClosingCreditMinorUnits);

public sealed record EquityLedgerOption(
    Guid Id,
    string Code,
    string Name);

public sealed record FinancialYearClosePreview(
    Guid FinancialYearId,
    string Label,
    DateOnly FyStart,
    DateOnly FyEnd,
    bool IsClosed,
    bool AccountLocked,
    string Currency,
    long TotalIncomeMinorUnits,
    long TotalExpenseMinorUnits,
    long NetSurplusMinorUnits,
    int PostedJournalCount,
    IReadOnlyList<FinancialYearCloseLine> Lines,
    IReadOnlyList<EquityLedgerOption> EquityLedgers);

public sealed record FinancialYearCloseResult(
    FinancialYear FinancialYear,
    Guid? ClosingJournalEntryId,
    string? ClosingJournalNumber,
    long TotalIncomeMinorUnits,
    long TotalExpenseMinorUnits,
    long NetSurplusMinorUnits,
    int ClosedLineCount);

public sealed class FinancialYearService(EnterpriseDbContext db)
{
    public async Task<IReadOnlyList<FinancialYear>> ListAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.FinancialYears
            .AsNoTracking()
            .Where(fy => fy.InstitutionId == institutionId)
            .OrderByDescending(fy => fy.FyStart)
            .ToListAsync(cancellationToken);
    }

    public async Task<FinancialYear> CreateAsync(
        Guid institutionId, CreateFinancialYearInput input, CancellationToken cancellationToken)
    {
        var label = input.Label?.Trim() ?? "";
        var prefix = input.Prefix?.Trim();

        if (label.Length is < 1 or > 64)
            throw new ArgumentException("Financial year label must be between 1 and 64 characters.");
        if (input.FyStart > input.FyEnd)
            throw new ArgumentException("Financial year end must be on or after its start date.");
        if (prefix?.Length > 32)
            throw new ArgumentException("Prefix cannot exceed 32 characters.");
        if (await db.FinancialYears.AnyAsync(fy =>
                fy.InstitutionId == institutionId && fy.Label == label,
                cancellationToken))
            throw new InvalidOperationException("A financial year with this label already exists.");

        var now = DateTimeOffset.UtcNow;
        if (input.IsActive)
        {
            var others = await db.FinancialYears
                .Where(fy => fy.InstitutionId == institutionId && fy.IsActive)
                .ToListAsync(cancellationToken);
            foreach (var other in others)
            {
                other.IsActive = false;
                other.UpdatedAt = now;
            }
        }
        var year = new FinancialYear
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            Label = label,
            Prefix = string.IsNullOrWhiteSpace(prefix) ? null : prefix,
            FyStart = input.FyStart,
            FyEnd = input.FyEnd,
            IsActive = input.IsActive,
            IsClosed = false,
            AccountLocked = false,
            CreatedAt = now,
            UpdatedAt = now,
        };
        db.FinancialYears.Add(year);
        await db.SaveChangesAsync(cancellationToken);
        return year;
    }

    public async Task<FinancialYear?> UpdateAsync(
        Guid institutionId, Guid id, UpdateFinancialYearInput input, CancellationToken cancellationToken)
    {
        var year = await db.FinancialYears
            .SingleOrDefaultAsync(fy => fy.InstitutionId == institutionId && fy.Id == id, cancellationToken);
        if (year is null) return null;

        var label = input.Label?.Trim() ?? "";
        var prefix = input.Prefix?.Trim();

        if (label.Length is < 1 or > 64)
            throw new ArgumentException("Financial year label must be between 1 and 64 characters.");
        if (prefix?.Length > 32)
            throw new ArgumentException("Prefix cannot exceed 32 characters.");
        if (await db.FinancialYears.AnyAsync(fy =>
                fy.InstitutionId == institutionId && fy.Id != id && fy.Label == label,
                cancellationToken))
            throw new InvalidOperationException("A financial year with this label already exists.");

        year.Label = label;
        year.Prefix = string.IsNullOrWhiteSpace(prefix) ? null : prefix;
        year.UpdatedAt = DateTimeOffset.UtcNow;

        await db.SaveChangesAsync(cancellationToken);
        return year;
    }

    public async Task<FinancialYear?> SetLockAsync(
        Guid institutionId, Guid id, bool locked, Guid actorUserId, CancellationToken cancellationToken)
    {
        var year = await db.FinancialYears
            .SingleOrDefaultAsync(fy => fy.InstitutionId == institutionId && fy.Id == id, cancellationToken);
        if (year is null) return null;

        if (year.IsClosed)
            throw new InvalidOperationException("Closed financial years cannot be locked or unlocked. Reopen the financial year first.");

        var now = DateTimeOffset.UtcNow;
        year.AccountLocked = locked;
        year.LockedAt = locked ? now : null;
        year.LockedByUserId = locked ? actorUserId : null;
        year.UpdatedAt = now;

        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId,
            locked ? "financial-year-locked" : "financial-year-unlocked",
            "success", "accounting-service", now,
            "FinancialYear", year.Id.ToString(), TruncateCorrelation(year.Label)));

        await db.SaveChangesAsync(cancellationToken);
        return year;
    }

    public async Task<FinancialYear?> ActivateAsync(
        Guid institutionId, Guid id, Guid actorUserId, CancellationToken cancellationToken)
    {
        var year = await db.FinancialYears
            .SingleOrDefaultAsync(fy => fy.InstitutionId == institutionId && fy.Id == id, cancellationToken);
        if (year is null) return null;

        if (year.IsClosed)
            throw new InvalidOperationException("Closed financial years cannot be activated. Reopen the financial year first.");

        var now = DateTimeOffset.UtcNow;
        var others = await db.FinancialYears
            .Where(fy => fy.InstitutionId == institutionId && fy.Id != id && fy.IsActive)
            .ToListAsync(cancellationToken);
        foreach (var other in others)
        {
            other.IsActive = false;
            other.UpdatedAt = now;
        }

        year.IsActive = true;
        year.AccountLocked = false;
        year.LockedAt = null;
        year.LockedByUserId = null;
        year.UpdatedAt = now;

        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId,
            "financial-year-activated",
            "success", "accounting-service", now,
            "FinancialYear", year.Id.ToString(), TruncateCorrelation(year.Label)));

        await db.SaveChangesAsync(cancellationToken);
        return year;
    }

    public async Task<FinancialYearClosePreview?> PreviewCloseAsync(
        Guid institutionId, Guid id, CancellationToken cancellationToken)
    {
        var year = await db.FinancialYears.AsNoTracking()
            .SingleOrDefaultAsync(fy => fy.InstitutionId == institutionId && fy.Id == id, cancellationToken);
        if (year is null) return null;

        return await BuildClosePreviewAsync(institutionId, year, cancellationToken);
    }

    public async Task<FinancialYearCloseResult?> CloseYearAsync(
        Guid institutionId, Guid id, Guid retainedEarningsLedgerId, Guid actorUserId, CancellationToken cancellationToken)
    {
        if (retainedEarningsLedgerId == Guid.Empty)
            throw new ArgumentException("A retained earnings Equity ledger must be selected.");

        var year = await db.FinancialYears
            .SingleOrDefaultAsync(fy => fy.InstitutionId == institutionId && fy.Id == id, cancellationToken);
        if (year is null) return null;

        if (year.IsClosed)
            throw new InvalidOperationException("This financial year is already closed.");

        var retainedEarnings = await (
            from ledger in db.CoaLedgers.AsNoTracking()
            join grp in db.CoaGroups.AsNoTracking() on ledger.GroupId equals grp.Id
            where ledger.InstitutionId == institutionId && ledger.Id == retainedEarningsLedgerId && ledger.IsActive
                  && grp.InstitutionId == institutionId && grp.IsActive
            select new { ledger.Id, ledger.Code, ledger.Name, grp.GroupType }
        ).SingleOrDefaultAsync(cancellationToken);

        if (retainedEarnings is null || !CoaGroupTypes.Matches(retainedEarnings.GroupType, CoaAccountClass.Equity))
            throw new ArgumentException("Retained earnings account must be an active Equity ledger.");

        var preview = await BuildClosePreviewAsync(institutionId, year, cancellationToken);
        var now = DateTimeOffset.UtcNow;

        await using var dbTransaction = db.Database.IsRelational()
            ? await db.Database.BeginTransactionAsync(cancellationToken)
            : null;

        var postingLines = new List<(Guid LedgerId, string Code, string Name, long Debit, long Credit, string Component)>();
        foreach (var line in preview.Lines)
        {
            if (line.ClosingDebitMinorUnits > 0 || line.ClosingCreditMinorUnits > 0)
            {
                postingLines.Add((
                    line.LedgerId,
                    line.LedgerCode,
                    line.LedgerName,
                    line.ClosingDebitMinorUnits,
                    line.ClosingCreditMinorUnits,
                    "YearEndClose"));
            }
        }

        if (preview.NetSurplusMinorUnits > 0)
        {
            postingLines.Add((
                retainedEarnings.Id,
                retainedEarnings.Code,
                retainedEarnings.Name,
                0,
                preview.NetSurplusMinorUnits,
                "RetainedEarnings"));
        }
        else if (preview.NetSurplusMinorUnits < 0)
        {
            postingLines.Add((
                retainedEarnings.Id,
                retainedEarnings.Code,
                retainedEarnings.Name,
                -preview.NetSurplusMinorUnits,
                0,
                "RetainedEarnings"));
        }

        Guid? closingJournalId = null;
        string? closingJournalNumber = null;

        if (postingLines.Count > 0)
        {
            var totalDebit = postingLines.Sum(l => l.Debit);
            var totalCredit = postingLines.Sum(l => l.Credit);
            if (totalDebit <= 0 || totalDebit != totalCredit)
                throw new InvalidOperationException("Year-end closing entry is unbalanced and cannot be posted.");

            var branchId = await db.Branches.AsNoTracking()
                .Where(b => b.InstitutionId == institutionId)
                .Select(b => (Guid?)b.Id)
                .FirstOrDefaultAsync(cancellationToken);

            var sequences = new NumberSequenceService(db);
            var txNumber = await sequences.NextTransactionNumberAsync(institutionId, cancellationToken);
            var reference = txNumber;
            var txId = Guid.NewGuid();
            var journalId = Guid.NewGuid();
            closingJournalId = journalId;
            closingJournalNumber = await sequences.NextJournalNumberAsync(institutionId, cancellationToken);

            var serializedLines = postingLines
                .Select(l => new PostingLineInput(l.LedgerId, l.Debit, l.Credit, l.Component))
                .ToList();

            db.FinancialTransactions.Add(new FinancialTransaction
            {
                Id = txId,
                InstitutionId = institutionId,
                BranchId = branchId,
                Number = txNumber,
                Type = "Year-End Closing",
                Category = "Accounting",
                Status = TransactionStatus.Posted,
                AmountMinorUnits = totalDebit,
                Currency = preview.Currency,
                Reference = reference,
                Narration = Truncate($"Year-end closing for {year.Label}", 512),
                Channel = TransactionChannelResolver.Automated,
                ValueDate = year.FyEnd,
                SourceReference = reference,
                IdempotencyKey = reference,
                RequestFingerprint = txNumber,
                LinesJson = JsonSerializer.Serialize(serializedLines),
                MakerUserId = actorUserId,
                CheckerUserId = actorUserId,
                PostedAt = now,
                CreatedAt = now,
                UpdatedAt = now
            });

            db.JournalEntries.Add(new JournalEntry
            {
                Id = journalId,
                InstitutionId = institutionId,
                TransactionId = txId,
                Number = closingJournalNumber,
                PostingDate = DateOnly.FromDateTime(now.UtcDateTime),
                ValueDate = year.FyEnd,
                Currency = preview.Currency,
                TotalDebitMinorUnits = totalDebit,
                TotalCreditMinorUnits = totalCredit,
                ActorUserId = actorUserId,
                CreatedAt = now
            });

            var lineNo = 1;
            foreach (var line in postingLines)
            {
                db.JournalLines.Add(new JournalLine
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = institutionId,
                    JournalEntryId = journalId,
                    LedgerId = line.LedgerId,
                    LedgerCode = line.Code,
                    LedgerName = line.Name,
                    LineNo = lineNo++,
                    DebitMinorUnits = line.Debit,
                    CreditMinorUnits = line.Credit,
                    Component = line.Component,
                    Memo = reference
                });

                var balance = db.LedgerBalances.Local
                    .FirstOrDefault(b => b.InstitutionId == institutionId && b.LedgerId == line.LedgerId)
                    ?? await db.LedgerBalances.SingleOrDefaultAsync(
                        b => b.InstitutionId == institutionId && b.LedgerId == line.LedgerId, cancellationToken);
                if (balance is null)
                {
                    balance = new LedgerBalance { InstitutionId = institutionId, LedgerId = line.LedgerId };
                    db.LedgerBalances.Add(balance);
                }
                balance.DebitMinorUnits += line.Debit;
                balance.CreditMinorUnits += line.Credit;
                balance.UpdatedAt = now;
            }
        }

        year.IsClosed = true;
        year.AccountLocked = true;
        year.IsActive = false;
        year.ClosedAt = now;
        year.ClosedByUserId = actorUserId;
        year.LockedAt ??= now;
        year.LockedByUserId ??= actorUserId;
        year.ClosingJournalEntryId = closingJournalId;
        year.RetainedEarningsLedgerId = retainedEarnings.Id;
        year.NetIncomeMinorUnits = preview.NetSurplusMinorUnits;
        year.UpdatedAt = now;

        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId, "financial-year-closed", "success", "accounting-service", now,
            "FinancialYear", year.Id.ToString(), TruncateCorrelation($"{year.Label};net={preview.NetSurplusMinorUnits}")));

        await db.SaveChangesAsync(cancellationToken);
        if (dbTransaction is not null)
            await dbTransaction.CommitAsync(cancellationToken);

        return new FinancialYearCloseResult(
            year,
            closingJournalId,
            closingJournalNumber,
            preview.TotalIncomeMinorUnits,
            preview.TotalExpenseMinorUnits,
            preview.NetSurplusMinorUnits,
            preview.Lines.Count);
    }

    public async Task<FinancialYear?> ReopenYearAsync(
        Guid institutionId, Guid id, string? reason, Guid actorUserId, CancellationToken cancellationToken)
    {
        var trimmedReason = reason?.Trim() ?? "";
        if (trimmedReason.Length is < 3 or > 300)
            throw new ArgumentException("A reopen reason (3 to 300 characters) is required.");

        var year = await db.FinancialYears
            .SingleOrDefaultAsync(fy => fy.InstitutionId == institutionId && fy.Id == id, cancellationToken);
        if (year is null) return null;

        if (!year.IsClosed)
            throw new InvalidOperationException("This financial year is not closed.");

        var now = DateTimeOffset.UtcNow;

        await using var dbTransaction = db.Database.IsRelational()
            ? await db.Database.BeginTransactionAsync(cancellationToken)
            : null;

        if (year.ClosingJournalEntryId is { } closingJournalId)
        {
            var closingJournal = await db.JournalEntries.AsNoTracking()
                .SingleOrDefaultAsync(j => j.InstitutionId == institutionId && j.Id == closingJournalId, cancellationToken);
            if (closingJournal is not null)
            {
                var originalLines = await db.JournalLines.AsNoTracking()
                    .Where(l => l.InstitutionId == institutionId && l.JournalEntryId == closingJournal.Id)
                    .OrderBy(l => l.LineNo)
                    .ToListAsync(cancellationToken);

                if (originalLines.Count > 0)
                {
                    var branchId = await db.Branches.AsNoTracking()
                        .Where(b => b.InstitutionId == institutionId)
                        .Select(b => (Guid?)b.Id)
                        .FirstOrDefaultAsync(cancellationToken);

                    var sequences = new NumberSequenceService(db);
                    var reversalTxNumber = await sequences.NextTransactionNumberAsync(institutionId, cancellationToken);
                    var reversalJournalNumber = await sequences.NextJournalNumberAsync(institutionId, cancellationToken);
                    var reference = reversalTxNumber;
                    var reversalTxId = Guid.NewGuid();
                    var reversalJournalId = Guid.NewGuid();

                    var reversedInputs = originalLines
                        .Select(l => new PostingLineInput(l.LedgerId, l.CreditMinorUnits, l.DebitMinorUnits, l.Component))
                        .ToList();

                    db.FinancialTransactions.Add(new FinancialTransaction
                    {
                        Id = reversalTxId,
                        InstitutionId = institutionId,
                        BranchId = branchId,
                        Number = reversalTxNumber,
                        Type = "Year-End Reopen Reversal",
                        Category = "Accounting",
                        Status = TransactionStatus.Posted,
                        AmountMinorUnits = closingJournal.TotalCreditMinorUnits,
                        Currency = closingJournal.Currency,
                        Reference = reference,
                        Narration = Truncate($"Reopen {year.Label}: {trimmedReason}", 512),
                        Channel = TransactionChannelResolver.Automated,
                        ValueDate = year.FyEnd,
                        SourceReference = reference,
                        IdempotencyKey = reference,
                        RequestFingerprint = reversalTxNumber,
                        LinesJson = JsonSerializer.Serialize(reversedInputs),
                        MakerUserId = actorUserId,
                        CheckerUserId = actorUserId,
                        ReversalOfId = closingJournal.TransactionId,
                        PostedAt = now,
                        CreatedAt = now,
                        UpdatedAt = now
                    });

                    db.JournalEntries.Add(new JournalEntry
                    {
                        Id = reversalJournalId,
                        InstitutionId = institutionId,
                        TransactionId = reversalTxId,
                        Number = reversalJournalNumber,
                        PostingDate = DateOnly.FromDateTime(now.UtcDateTime),
                        ValueDate = year.FyEnd,
                        Currency = closingJournal.Currency,
                        TotalDebitMinorUnits = closingJournal.TotalCreditMinorUnits,
                        TotalCreditMinorUnits = closingJournal.TotalDebitMinorUnits,
                        ReversalOfId = closingJournal.Id,
                        ActorUserId = actorUserId,
                        CreatedAt = now
                    });

                    var lineNo = 1;
                    foreach (var line in originalLines)
                    {
                        var revDebit = line.CreditMinorUnits;
                        var revCredit = line.DebitMinorUnits;
                        db.JournalLines.Add(new JournalLine
                        {
                            Id = Guid.NewGuid(),
                            InstitutionId = institutionId,
                            JournalEntryId = reversalJournalId,
                            LedgerId = line.LedgerId,
                            LedgerCode = line.LedgerCode,
                            LedgerName = line.LedgerName,
                            LineNo = lineNo++,
                            DebitMinorUnits = revDebit,
                            CreditMinorUnits = revCredit,
                            Component = line.Component,
                            Memo = reference
                        });

                        var balance = db.LedgerBalances.Local
                            .FirstOrDefault(b => b.InstitutionId == institutionId && b.LedgerId == line.LedgerId)
                            ?? await db.LedgerBalances.SingleOrDefaultAsync(
                                b => b.InstitutionId == institutionId && b.LedgerId == line.LedgerId, cancellationToken);
                        if (balance is null)
                        {
                            balance = new LedgerBalance { InstitutionId = institutionId, LedgerId = line.LedgerId };
                            db.LedgerBalances.Add(balance);
                        }
                        balance.DebitMinorUnits += revDebit;
                        balance.CreditMinorUnits += revCredit;
                        balance.UpdatedAt = now;
                    }

                    var closingTx = await db.FinancialTransactions
                        .SingleOrDefaultAsync(t => t.InstitutionId == institutionId && t.Id == closingJournal.TransactionId, cancellationToken);
                    if (closingTx is not null)
                    {
                        closingTx.Status = TransactionStatus.Reversed;
                        closingTx.ReversedById = reversalTxId;
                        closingTx.UpdatedAt = now;
                    }
                }
            }
        }

        year.IsClosed = false;
        year.AccountLocked = false;
        year.ClosedAt = null;
        year.ClosedByUserId = null;
        year.LockedAt = null;
        year.LockedByUserId = null;
        year.ClosingJournalEntryId = null;
        year.RetainedEarningsLedgerId = null;
        year.NetIncomeMinorUnits = null;
        year.UpdatedAt = now;

        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId, "financial-year-reopened", "success", "accounting-service", now,
            "FinancialYear", year.Id.ToString(), TruncateCorrelation($"{year.Label};reason={trimmedReason}")));

        await db.SaveChangesAsync(cancellationToken);
        if (dbTransaction is not null)
            await dbTransaction.CommitAsync(cancellationToken);

        return year;
    }

    private async Task<FinancialYearClosePreview> BuildClosePreviewAsync(
        Guid institutionId, FinancialYear year, CancellationToken cancellationToken)
    {
        var groups = await db.CoaGroups.AsNoTracking()
            .Where(g => g.InstitutionId == institutionId && g.IsActive)
            .ToListAsync(cancellationToken);

        var classByGroupId = new Dictionary<Guid, CoaAccountClass>();
        foreach (var group in groups)
        {
            if (CoaGroupTypes.TryClassify(group.GroupType, out var accountClass))
                classByGroupId[group.Id] = accountClass;
        }

        var ledgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.IsActive)
            .OrderBy(l => l.Code)
            .ThenBy(l => l.Name)
            .ToListAsync(cancellationToken);

        var equityLedgers = new List<EquityLedgerOption>();
        var pnlLedgers = new Dictionary<Guid, (CoaLedger Ledger, CoaAccountClass Class)>();

        foreach (var ledger in ledgers)
        {
            if (!classByGroupId.TryGetValue(ledger.GroupId, out var accountClass))
                continue;
            if (accountClass == CoaAccountClass.Equity)
                equityLedgers.Add(new EquityLedgerOption(ledger.Id, ledger.Code, ledger.Name));
            else if (accountClass is CoaAccountClass.Income or CoaAccountClass.Expense)
                pnlLedgers[ledger.Id] = (ledger, accountClass);
        }

        var periodJournals = db.JournalEntries.AsNoTracking()
            .Where(j => j.InstitutionId == institutionId && j.ValueDate >= year.FyStart && j.ValueDate <= year.FyEnd);

        var postedJournalCount = await periodJournals.CountAsync(cancellationToken);

        var currency = await periodJournals
            .Select(j => j.Currency)
            .FirstOrDefaultAsync(cancellationToken);
        if (string.IsNullOrWhiteSpace(currency) || currency.Length != 3)
            currency = "TZS";

        var lines = new List<FinancialYearCloseLine>();
        if (pnlLedgers.Count > 0 && postedJournalCount > 0)
        {
            var pnlLedgerIds = pnlLedgers.Keys.ToList();
            var aggregates = await (
                from jl in db.JournalLines.AsNoTracking()
                join je in periodJournals on jl.JournalEntryId equals je.Id
                where jl.InstitutionId == institutionId && pnlLedgerIds.Contains(jl.LedgerId)
                group jl by jl.LedgerId into g
                select new
                {
                    LedgerId = g.Key,
                    Debit = g.Sum(x => x.DebitMinorUnits),
                    Credit = g.Sum(x => x.CreditMinorUnits)
                }
            ).ToListAsync(cancellationToken);

            foreach (var agg in aggregates)
            {
                var (ledger, accountClass) = pnlLedgers[agg.LedgerId];
                long balance;
                long closeDebit;
                long closeCredit;
                if (accountClass == CoaAccountClass.Income)
                {
                    balance = agg.Credit - agg.Debit;
                    if (balance == 0) continue;
                    closeDebit = balance > 0 ? balance : 0;
                    closeCredit = balance < 0 ? -balance : 0;
                }
                else
                {
                    balance = agg.Debit - agg.Credit;
                    if (balance == 0) continue;
                    closeDebit = balance < 0 ? -balance : 0;
                    closeCredit = balance > 0 ? balance : 0;
                }

                lines.Add(new FinancialYearCloseLine(
                    ledger.Id,
                    ledger.Code,
                    ledger.Name,
                    accountClass.ToString(),
                    balance,
                    closeDebit,
                    closeCredit));
            }
        }

        lines = lines
            .OrderBy(l => l.AccountClass)
            .ThenBy(l => l.LedgerCode)
            .ThenBy(l => l.LedgerName)
            .ToList();

        var totalIncome = lines.Where(l => l.AccountClass == nameof(CoaAccountClass.Income)).Sum(l => l.BalanceMinorUnits);
        var totalExpense = lines.Where(l => l.AccountClass == nameof(CoaAccountClass.Expense)).Sum(l => l.BalanceMinorUnits);
        var netSurplus = totalIncome - totalExpense;

        return new FinancialYearClosePreview(
            year.Id,
            year.Label,
            year.FyStart,
            year.FyEnd,
            year.IsClosed,
            year.AccountLocked,
            currency,
            totalIncome,
            totalExpense,
            netSurplus,
            postedJournalCount,
            lines,
            equityLedgers);
    }

    private static string Truncate(string value, int maxLength) =>
        value.Length <= maxLength ? value : value[..maxLength];

    private static string TruncateCorrelation(string value) =>
        Truncate(value, 64);
}
