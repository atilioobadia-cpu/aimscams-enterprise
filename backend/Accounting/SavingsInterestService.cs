using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class SavingsInterestRun
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public DateOnly AsOfDate { get; set; }
    public string RunType { get; set; } = "ACCRUAL"; // ACCRUAL | POSTING
    public int AccountsProcessed { get; set; }
    public long TotalInterestMinorUnits { get; set; }
    public long TotalTaxMinorUnits { get; set; }
    public Guid? JournalEntryId { get; set; }
    public string Status { get; set; } = "COMPLETED";
    public Guid ActorUserId { get; set; }
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed record SavingsInterestRunResult(
    bool SkippedAlreadyRun,
    int AccountsProcessed,
    long TotalInterestMinorUnits,
    long TotalTaxMinorUnits,
    Guid? JournalEntryId);

public sealed class SavingsInterestService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<SavingsInterestRunResult> AccrueDailyAsync(
        Guid institutionId, DateOnly asOfDate, Guid actorUserId, CancellationToken cancellationToken)
    {
        var alreadyRun = await db.SavingsInterestRuns.AsNoTracking().AnyAsync(
            r => r.InstitutionId == institutionId && r.AsOfDate == asOfDate && r.RunType == "ACCRUAL",
            cancellationToken);
        if (alreadyRun)
            return new SavingsInterestRunResult(true, 0, 0, 0, null);

        var products = await db.SavingsProducts.AsNoTracking()
            .Where(p => p.InstitutionId == institutionId &&
                p.AllowInterestPayout &&
                p.InterestRatePercent > 0 &&
                p.InterestExpenseLedgerId != null &&
                p.InterestPayableLedgerId != null)
            .ToListAsync(cancellationToken);

        var accounts = products.Count == 0
            ? []
            : await db.SavingsAccounts
                .Where(a => a.InstitutionId == institutionId &&
                    a.Status == "Active" &&
                    a.BalanceMinorUnits > 0)
                .ToListAsync(cancellationToken);

        var ledgersById = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.IsActive)
            .ToDictionaryAsync(l => l.Id, cancellationToken);

        var now = clock.GetUtcNow();
        var expenseTotals = new Dictionary<Guid, long>();
        var payableTotals = new Dictionary<Guid, long>();
        long totalInterest = 0;
        int processed = 0;

        foreach (var product in products)
        {
            if (product.InterestExpenseLedgerId is not { } expenseId ||
                product.InterestPayableLedgerId is not { } payableId ||
                !ledgersById.ContainsKey(expenseId) || !ledgersById.ContainsKey(payableId))
                continue;

            var productAccounts = accounts.Where(a => a.ProductId == product.Id).ToList();
            foreach (var account in productAccounts)
            {
                if (account.LastInterestAccrualDate == asOfDate) continue;
                var daily = decimal.ToInt64(decimal.Round(
                    account.BalanceMinorUnits * (product.InterestRatePercent / 100m) / 365m,
                    0, MidpointRounding.AwayFromZero));
                if (daily <= 0) continue;

                account.AccruedInterestMinorUnits = checked(account.AccruedInterestMinorUnits + daily);
                account.LastInterestAccrualDate = asOfDate;
                expenseTotals[expenseId] = expenseTotals.GetValueOrDefault(expenseId) + daily;
                payableTotals[payableId] = payableTotals.GetValueOrDefault(payableId) + daily;
                totalInterest = checked(totalInterest + daily);
                processed++;
            }
        }

        Guid? journalEntryId = null;
        if (totalInterest > 0)
        {
            journalEntryId = await PostBalancedJournalAsync(
                institutionId, actorUserId, asOfDate, now,
                $"SAV-INT-ACC-{asOfDate:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}",
                $"Daily savings interest accrual {asOfDate:yyyy-MM-dd}",
                expenseTotals, payableTotals, ledgersById, cancellationToken);
        }

        db.SavingsInterestRuns.Add(new SavingsInterestRun
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            AsOfDate = asOfDate,
            RunType = "ACCRUAL",
            AccountsProcessed = processed,
            TotalInterestMinorUnits = totalInterest,
            TotalTaxMinorUnits = 0,
            JournalEntryId = journalEntryId,
            Status = "COMPLETED",
            ActorUserId = actorUserId,
            CreatedAt = now
        });
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId, "savings-interest-accrued", "success", "savings-interest-service", now,
            "SavingsInterestRun", asOfDate.ToString("yyyy-MM-dd"), $"{processed} accounts, {totalInterest} minor units"));
        await db.SaveChangesAsync(cancellationToken);
        return new SavingsInterestRunResult(false, processed, totalInterest, 0, journalEntryId);
    }

    public async Task<SavingsInterestRunResult> PostInterestAsync(
        Guid institutionId, DateOnly asOfDate, Guid actorUserId, CancellationToken cancellationToken)
    {
        var alreadyRun = await db.SavingsInterestRuns.AsNoTracking().AnyAsync(
            r => r.InstitutionId == institutionId && r.AsOfDate == asOfDate && r.RunType == "POSTING",
            cancellationToken);
        if (alreadyRun)
            return new SavingsInterestRunResult(true, 0, 0, 0, null);

        var products = await db.SavingsProducts.AsNoTracking()
            .Where(p => p.InstitutionId == institutionId &&
                p.AllowInterestPayout &&
                p.InterestPayableLedgerId != null &&
                p.GeneralLedgerCode != "")
            .ToListAsync(cancellationToken);

        var accounts = products.Count == 0
            ? []
            : await db.SavingsAccounts
                .Where(a => a.InstitutionId == institutionId &&
                    a.Status == "Active" &&
                    a.AccruedInterestMinorUnits > 0)
                .ToListAsync(cancellationToken);

        var activeLedgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.IsActive)
            .ToListAsync(cancellationToken);
        var ledgersById = activeLedgers.ToDictionary(l => l.Id);
        var ledgersByCode = activeLedgers
            .GroupBy(l => l.Code, StringComparer.OrdinalIgnoreCase)
            .Where(g => g.Count() == 1)
            .ToDictionary(g => g.Key, g => g.First(), StringComparer.OrdinalIgnoreCase);

        var now = clock.GetUtcNow();
        var debitTotals = new Dictionary<Guid, long>();
        var creditTotals = new Dictionary<Guid, long>();
        long totalInterest = 0;
        long totalTax = 0;
        int processed = 0;

        foreach (var product in products)
        {
            if (product.InterestPayableLedgerId is not { } payableId || !ledgersById.ContainsKey(payableId))
                continue;
            if (!ledgersByCode.TryGetValue(product.GeneralLedgerCode.Trim(), out var savingsControlLedger))
                continue;

            Guid? taxLedgerId = null;
            if (product.WithholdingTaxRatePercent > 0)
            {
                if (product.WithholdingTaxLedgerId is not { } configuredTaxId || !ledgersById.ContainsKey(configuredTaxId))
                    throw new InvalidOperationException($"Savings product '{product.Name}' requires an active withholding tax ledger when tax rate is positive.");
                taxLedgerId = configuredTaxId;
            }

            foreach (var account in accounts.Where(a => a.ProductId == product.Id))
            {
                var gross = account.AccruedInterestMinorUnits;
                if (gross <= 0) continue;
                var tax = product.WithholdingTaxRatePercent > 0
                    ? decimal.ToInt64(decimal.Round(gross * product.WithholdingTaxRatePercent / 100m, 0, MidpointRounding.AwayFromZero))
                    : 0;
                var net = checked(gross - tax);

                account.BalanceMinorUnits = checked(account.BalanceMinorUnits + net);
                account.AccruedInterestMinorUnits = 0;
                account.LastInterestPostedDate = asOfDate;

                debitTotals[payableId] = debitTotals.GetValueOrDefault(payableId) + gross;
                if (net > 0)
                    creditTotals[savingsControlLedger.Id] = creditTotals.GetValueOrDefault(savingsControlLedger.Id) + net;
                if (tax > 0 && taxLedgerId is { } whtId)
                    creditTotals[whtId] = creditTotals.GetValueOrDefault(whtId) + tax;

                totalInterest = checked(totalInterest + gross);
                totalTax = checked(totalTax + tax);
                processed++;
            }
        }

        Guid? journalEntryId = null;
        if (totalInterest > 0)
        {
            journalEntryId = await PostBalancedJournalAsync(
                institutionId, actorUserId, asOfDate, now,
                $"SAV-INT-PST-{asOfDate:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6]}",
                $"Savings interest posting {asOfDate:yyyy-MM-dd}",
                debitTotals, creditTotals, ledgersById, cancellationToken);
        }

        db.SavingsInterestRuns.Add(new SavingsInterestRun
        {
            Id = Guid.NewGuid(),
            InstitutionId = institutionId,
            AsOfDate = asOfDate,
            RunType = "POSTING",
            AccountsProcessed = processed,
            TotalInterestMinorUnits = totalInterest,
            TotalTaxMinorUnits = totalTax,
            JournalEntryId = journalEntryId,
            Status = "COMPLETED",
            ActorUserId = actorUserId,
            CreatedAt = now
        });
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, actorUserId, "savings-interest-posted", "success", "savings-interest-service", now,
            "SavingsInterestRun", asOfDate.ToString("yyyy-MM-dd"), $"{processed} accounts, gross {totalInterest}, tax {totalTax}"));
        await db.SaveChangesAsync(cancellationToken);
        return new SavingsInterestRunResult(false, processed, totalInterest, totalTax, journalEntryId);
    }

    private async Task<Guid> PostBalancedJournalAsync(
        Guid institutionId,
        Guid actorUserId,
        DateOnly asOfDate,
        DateTimeOffset now,
        string reference,
        string narration,
        Dictionary<Guid, long> debits,
        Dictionary<Guid, long> credits,
        Dictionary<Guid, CoaLedger> ledgersById,
        CancellationToken cancellationToken)
    {
        var totalDebit = debits.Values.Sum();
        var totalCredit = credits.Values.Sum();
        if (totalDebit != totalCredit || totalDebit <= 0)
            throw new InvalidOperationException("Savings interest journal totals do not balance.");

        var branchId = await db.Branches.AsNoTracking()
            .Where(b => b.InstitutionId == institutionId && b.IsDefault)
            .Select(b => (Guid?)b.Id)
            .FirstOrDefaultAsync(cancellationToken)
            ?? await db.Branches.AsNoTracking()
                .Where(b => b.InstitutionId == institutionId)
                .Select(b => (Guid?)b.Id)
                .FirstOrDefaultAsync(cancellationToken);

        var lines = new List<PostingLineInput>();
        foreach (var (ledgerId, amount) in debits.Where(kv => kv.Value > 0))
            lines.Add(new PostingLineInput(ledgerId, amount, 0, "InterestDebit"));
        foreach (var (ledgerId, amount) in credits.Where(kv => kv.Value > 0))
            lines.Add(new PostingLineInput(ledgerId, 0, amount, "InterestCredit"));

        var txId = Guid.NewGuid();
        var journalId = Guid.NewGuid();
        var sequences = new NumberSequenceService(db);
        var txNumber = await sequences.NextTransactionNumberAsync(institutionId, cancellationToken);
        var journalNumber = await sequences.NextJournalNumberAsync(institutionId, cancellationToken);
        db.FinancialTransactions.Add(new FinancialTransaction
        {
            Id = txId,
            InstitutionId = institutionId,
            BranchId = branchId,
            Number = txNumber,
            Type = "Savings Interest",
            Category = "Savings",
            Status = TransactionStatus.Posted,
            AmountMinorUnits = totalDebit,
            Currency = "TZS",
            Reference = reference,
            Narration = narration,
            Channel = TransactionChannelResolver.Automated,
            ValueDate = asOfDate,
            SourceReference = reference,
            IdempotencyKey = reference,
            RequestFingerprint = txNumber,
            LinesJson = System.Text.Json.JsonSerializer.Serialize(lines),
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
            Number = journalNumber,
            PostingDate = asOfDate,
            ValueDate = asOfDate,
            Currency = "TZS",
            TotalDebitMinorUnits = totalDebit,
            TotalCreditMinorUnits = totalCredit,
            ActorUserId = actorUserId,
            CreatedAt = now
        });

        var lineNo = 1;
        foreach (var line in lines)
        {
            var ledger = ledgersById[line.LedgerId];
            db.JournalLines.Add(new JournalLine
            {
                Id = Guid.NewGuid(),
                InstitutionId = institutionId,
                JournalEntryId = journalId,
                LedgerId = ledger.Id,
                LedgerCode = ledger.Code,
                LedgerName = ledger.Name,
                LineNo = lineNo++,
                DebitMinorUnits = line.DebitMinorUnits,
                CreditMinorUnits = line.CreditMinorUnits,
                Component = line.Component,
                Memo = reference
            });

            var balance = await db.LedgerBalances.SingleOrDefaultAsync(
                b => b.InstitutionId == institutionId && b.LedgerId == ledger.Id, cancellationToken);
            if (balance is null)
            {
                balance = new LedgerBalance { InstitutionId = institutionId, LedgerId = ledger.Id };
                db.LedgerBalances.Add(balance);
            }
            balance.DebitMinorUnits += line.DebitMinorUnits;
            balance.CreditMinorUnits += line.CreditMinorUnits;
            balance.UpdatedAt = now;
        }

        return journalId;
    }
}
