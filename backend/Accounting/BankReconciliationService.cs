using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class BankReconciliationService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<IReadOnlyList<BankStatementLine>> ImportLinesAsync(
        Guid institutionId, Guid cashBankAccountId, IEnumerable<BankStatementLineInput> lines,
        Guid? userId, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var created = new List<BankStatementLine>();
        foreach (var line in lines)
        {
            var entity = new BankStatementLine
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                CashBankAccountId = cashBankAccountId,
                StatementDate = line.StatementDate,
                ValueDate = line.ValueDate,
                Reference = (line.Reference ?? "").Trim(),
                Description = (line.Description ?? "").Trim(),
                AmountMinorUnits = line.AmountMinorUnits,
                Status = "Unmatched",
                CreatedAt = now,
                ImportedByUserId = userId
            };
            db.BankStatementLines.Add(entity);
            created.Add(entity);
        }
        await db.SaveChangesAsync(cancellationToken);
        return created;
    }

    public async Task<IReadOnlyList<BankStatementLine>> GetLinesAsync(
        Guid institutionId, Guid? cashBankAccountId, string? status, CancellationToken cancellationToken)
    {
        var query = db.BankStatementLines.AsNoTracking().Where(l => l.InstitutionId == institutionId);
        if (cashBankAccountId.HasValue) query = query.Where(l => l.CashBankAccountId == cashBankAccountId.Value);
        if (!string.IsNullOrWhiteSpace(status)) query = query.Where(l => l.Status == status);
        return await query.OrderBy(l => l.ValueDate).ThenBy(l => l.Id).ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<BankReconciliationMatchView>> GetMatchesAsync(
        Guid institutionId, CancellationToken cancellationToken)
    {
        return await db.BankReconciliationMatches.AsNoTracking()
            .Where(m => m.InstitutionId == institutionId)
            .OrderByDescending(m => m.CreatedAt)
            .Select(m => new BankReconciliationMatchView(
                m.Id, m.BankStatementLineId, m.JournalLineId, m.FinancialTransactionId,
                m.MatchedAmountMinorUnits, m.MatchType, m.Notes, m.CreatedAt))
            .ToListAsync(cancellationToken);
    }

    public async Task<BankReconciliationStatusView> GetStatusAsync(
        Guid institutionId, Guid cashBankAccountId, CancellationToken cancellationToken)
    {
        var lines = await db.BankStatementLines.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.CashBankAccountId == cashBankAccountId)
            .ToListAsync(cancellationToken);

        var matchedAmount = lines.Where(l => l.Status == "Matched").Sum(l => Math.Abs(l.AmountMinorUnits));
        var unmatchedAmount = lines.Where(l => l.Status == "Unmatched" || l.Status == "Partial" || l.Status == "Exception")
            .Sum(l => Math.Abs(l.AmountMinorUnits));

        return new BankReconciliationStatusView(
            cashBankAccountId,
            lines.Count,
            lines.Count(l => l.Status == "Matched"),
            lines.Count(l => l.Status == "Unmatched"),
            lines.Count(l => l.Status == "Partial"),
            lines.Count(l => l.Status == "Duplicate"),
            lines.Count(l => l.Status == "Exception"),
            matchedAmount,
            unmatchedAmount,
            lines.Count > 0 && lines.All(l => l.Status == "Matched" || l.Status == "Duplicate"));
    }

    public async Task<int> AutoMatchAsync(Guid institutionId, CancellationToken cancellationToken)
    {
        // Load cash/bank account -> ledger code mapping
        var cashAccounts = await db.CashBankAccounts.AsNoTracking()
            .Where(a => a.InstitutionId == institutionId).ToListAsync(cancellationToken);
        var accountLedgerMap = cashAccounts.ToDictionary(a => a.Id, a => a.AccountCode);

        var unmatched = await db.BankStatementLines
            .Where(l => l.InstitutionId == institutionId && l.Status == "Unmatched")
            .ToListAsync(cancellationToken);

        // Load posted journal lines for cash/bank ledgers
        var ledgerIds = (await db.CoaLedgers.AsNoTracking()
                .Where(l => l.InstitutionId == institutionId)
                .ToListAsync(cancellationToken))
            .GroupBy(l => l.Code, StringComparer.OrdinalIgnoreCase)
            .Where(group => group.Count() == 1)
            .ToDictionary(group => group.Key, group => group.Single().Id, StringComparer.OrdinalIgnoreCase);

        var allJournalLines = await (from jl in db.JournalLines.AsNoTracking()
                                     join je in db.JournalEntries.AsNoTracking() on jl.JournalEntryId equals je.Id
                                     where jl.InstitutionId == institutionId
                                     select new { jl, je }).ToListAsync(cancellationToken);

        int matchedCount = 0;
        foreach (var line in unmatched)
        {
            if (!accountLedgerMap.TryGetValue(line.CashBankAccountId, out var code)) continue;
            if (!ledgerIds.TryGetValue(code, out var ledgerId)) continue;

            var candidates = allJournalLines
                .Where(x => x.jl.LedgerId == ledgerId &&
                            Math.Abs(x.jl.DebitMinorUnits - x.jl.CreditMinorUnits) == Math.Abs(line.AmountMinorUnits) &&
                            x.je.ValueDate == line.ValueDate)
                .ToList();

            // Exact amount + date match
            if (candidates.Count == 1)
            {
                var c = candidates[0];
                var net = c.jl.DebitMinorUnits - c.jl.CreditMinorUnits;
                // bank inflow (positive) corresponds to debit to bank ledger
                if ((line.AmountMinorUnits > 0 && net > 0) || (line.AmountMinorUnits < 0 && net < 0))
                {
                    await CreateMatchAsync(institutionId, line, c.jl.Id, c.je.TransactionId, Math.Abs(line.AmountMinorUnits), "Exact", null, cancellationToken);
                    line.Status = "Matched";
                    matchedCount++;
                    continue;
                }
            }

            // Reference-based match: same reference in memo/transaction number
            if (candidates.Count == 0)
            {
                var refCandidates = allJournalLines
                    .Where(x => x.jl.LedgerId == ledgerId &&
                                x.jl.Memo.Contains(line.Reference, StringComparison.OrdinalIgnoreCase) &&
                                !string.IsNullOrWhiteSpace(line.Reference))
                    .ToList();
                if (refCandidates.Count == 1)
                {
                    var c = refCandidates[0];
                    await CreateMatchAsync(institutionId, line, c.jl.Id, c.je.TransactionId, Math.Abs(line.AmountMinorUnits), "Reference", null, cancellationToken);
                    line.Status = "Matched";
                    matchedCount++;
                    continue;
                }
            }

            // Duplicate detection
            var dupCount = unmatched.Count(o => o.Id != line.Id &&
                o.CashBankAccountId == line.CashBankAccountId &&
                o.Reference == line.Reference &&
                o.AmountMinorUnits == line.AmountMinorUnits &&
                !string.IsNullOrWhiteSpace(line.Reference));
            if (dupCount > 0)
            {
                line.Status = "Duplicate";
                line.ExceptionReason = "Possible duplicate statement line.";
            }
        }

        await db.SaveChangesAsync(cancellationToken);
        return matchedCount;
    }

    private async Task CreateMatchAsync(Guid institutionId, BankStatementLine line, Guid journalLineId,
        Guid transactionId, long amount, string type, string? notes, CancellationToken cancellationToken)
    {
        db.BankReconciliationMatches.Add(new BankReconciliationMatch
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            BankStatementLineId = line.Id,
            JournalLineId = journalLineId,
            FinancialTransactionId = transactionId,
            MatchedAmountMinorUnits = amount,
            MatchType = type,
            Notes = notes,
            CreatedAt = clock.GetUtcNow()
        });
    }

    public async Task<bool> MatchManuallyAsync(Guid institutionId, Guid statementLineId, Guid journalLineId,
        Guid? userId, string? notes, CancellationToken cancellationToken)
    {
        var line = await db.BankStatementLines.FirstOrDefaultAsync(l => l.Id == statementLineId && l.InstitutionId == institutionId, cancellationToken);
        if (line is null) return false;
        var jl = await db.JournalLines.AsNoTracking().FirstOrDefaultAsync(j => j.Id == journalLineId && j.InstitutionId == institutionId, cancellationToken);
        if (jl is null) return false;

        await CreateMatchAsync(institutionId, line, journalLineId, Guid.Empty, Math.Abs(line.AmountMinorUnits), "Manual", notes, cancellationToken);
        line.Status = "Matched";
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<bool> UnmatchAsync(Guid institutionId, Guid matchId, CancellationToken cancellationToken)
    {
        var match = await db.BankReconciliationMatches.FirstOrDefaultAsync(m => m.Id == matchId && m.InstitutionId == institutionId, cancellationToken);
        if (match is null) return false;
        var line = await db.BankStatementLines.FirstOrDefaultAsync(l => l.Id == match.BankStatementLineId && l.InstitutionId == institutionId, cancellationToken);
        db.BankReconciliationMatches.Remove(match);
        if (line is not null) line.Status = "Unmatched";
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task MarkExceptionAsync(Guid institutionId, Guid statementLineId, string reason, CancellationToken cancellationToken)
    {
        var line = await db.BankStatementLines.FirstOrDefaultAsync(l => l.Id == statementLineId && l.InstitutionId == institutionId, cancellationToken);
        if (line is null) return;
        line.Status = "Exception";
        line.ExceptionReason = reason;
        await db.SaveChangesAsync(cancellationToken);
    }
}
