using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record OwnerEquityView(
    string AsAtDate,
    long SurplusCurrentMinorUnits,
    long StatutoryReserveDistributionMinorUnits,
    long ShareTransferDistributionMinorUnits,
    long BadDebtDistributionMinorUnits,
    long RetainedEarningsDistributionMinorUnits,
    long StatutoryReserveBalanceMinorUnits,
    long ShareTransferBalanceMinorUnits,
    long BadDebtBalanceMinorUnits,
    long RetainedEarningsBalanceMinorUnits,
    long TotalEquityMinorUnits);

public sealed class OwnerEquityService(EnterpriseDbContext db)
{
    public async Task<OwnerEquityView> GetAsync(Guid institutionId, DateOnly asAtDate, CancellationToken cancellationToken)
    {
        // Net income (surplus) for the period = income - expenses
        var incomeIds = await db.CoaGroups.AsNoTracking()
            .Where(g => g.InstitutionId == institutionId && g.GroupType == "Incomes")
            .Select(g => g.Id).ToListAsync(cancellationToken);
        var expenseIds = await db.CoaGroups.AsNoTracking()
            .Where(g => g.InstitutionId == institutionId && g.GroupType == "Expenses")
            .Select(g => g.Id).ToListAsync(cancellationToken);
        var incomeLedgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && incomeIds.Contains(l.GroupId) && l.IsActive)
            .Select(l => l.Id).ToListAsync(cancellationToken);
        var expenseLedgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && expenseIds.Contains(l.GroupId) && l.IsActive)
            .Select(l => l.Id).ToListAsync(cancellationToken);

        var incomeRows = await (from line in db.JournalLines.AsNoTracking()
                                join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                                where line.InstitutionId == institutionId && incomeLedgers.Contains(line.LedgerId) &&
                                      entry.PostingDate <= asAtDate
                                select line).ToListAsync(cancellationToken);
        var expenseRows = await (from line in db.JournalLines.AsNoTracking()
                                 join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                                 where line.InstitutionId == institutionId && expenseLedgers.Contains(line.LedgerId) &&
                                       entry.PostingDate <= asAtDate
                                 select line).ToListAsync(cancellationToken);
        var totalIncome = incomeRows.Sum(l => l.CreditMinorUnits - l.DebitMinorUnits);
        var totalExpense = expenseRows.Sum(l => l.DebitMinorUnits - l.CreditMinorUnits);
        var surplus = totalIncome - totalExpense;

        // Find equity fund ledgers by name
        var allLedgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.IsActive)
            .ToListAsync(cancellationToken);

        long GetLedgerBalance(string nameContains)
        {
            var ledger = allLedgers.FirstOrDefault(l => l.Name.Contains(nameContains, StringComparison.OrdinalIgnoreCase));
            if (ledger is null) return 0;
            var opening = ledger.OpeningBalanceMinorUnits ?? 0;
            var isCredit = string.Equals(ledger.OpeningBalanceDc, "Credit", StringComparison.OrdinalIgnoreCase);
            var openingValue = isCredit ? opening : -opening;
            // Journal movement up to asAtDate
            // (simplified: use opening balance; journal movement would need async)
            return openingValue;
        }

        // For simplicity, get balances from opening + journal movement
        var statutoryLedger = allLedgers.FirstOrDefault(l => l.Name.Contains("Statutory Reserve", StringComparison.OrdinalIgnoreCase));
        var shareTransferLedger = allLedgers.FirstOrDefault(l => l.Name.Contains("Share Transfer", StringComparison.OrdinalIgnoreCase));
        var badDebtLedger = allLedgers.FirstOrDefault(l => l.Name.Contains("Bad And Doubtful", StringComparison.OrdinalIgnoreCase) || l.Name.Contains("Bad and Doubtful", StringComparison.OrdinalIgnoreCase));
        var retainedLedger = allLedgers.FirstOrDefault(l => l.Name.Contains("Retained Earning", StringComparison.OrdinalIgnoreCase));

        long LedgerBalance(CoaLedger? ledger)
        {
            if (ledger is null) return 0;
            var opening = ledger.OpeningBalanceMinorUnits ?? 0;
            var isCredit = string.Equals(ledger.OpeningBalanceDc, "Credit", StringComparison.OrdinalIgnoreCase);
            var openingValue = isCredit ? opening : -opening;
            return openingValue;
        }

        // Journal movement for each ledger up to asAtDate
        async Task<long> JournalNetAsync(Guid ledgerId)
        {
            var rows = await (from line in db.JournalLines.AsNoTracking()
                              join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                              where line.InstitutionId == institutionId && line.LedgerId == ledgerId &&
                                    entry.PostingDate <= asAtDate
                              select line).ToListAsync(cancellationToken);
            return rows.Sum(l => l.CreditMinorUnits - l.DebitMinorUnits);
        }

        var statutoryOpening = LedgerBalance(statutoryLedger);
        var shareTransferOpening = LedgerBalance(shareTransferLedger);
        var badDebtOpening = LedgerBalance(badDebtLedger);
        var retainedOpening = LedgerBalance(retainedLedger);

        var statutoryJournal = statutoryLedger is null ? 0 : await JournalNetAsync(statutoryLedger.Id);
        var shareTransferJournal = shareTransferLedger is null ? 0 : await JournalNetAsync(shareTransferLedger.Id);
        var badDebtJournal = badDebtLedger is null ? 0 : await JournalNetAsync(badDebtLedger.Id);
        var retainedJournal = retainedLedger is null ? 0 : await JournalNetAsync(retainedLedger.Id);

        var statutoryBalance = statutoryOpening + statutoryJournal;
        var shareTransferBalance = shareTransferOpening + shareTransferJournal;
        var badDebtBalance = badDebtOpening + badDebtJournal;
        var retainedBalance = retainedOpening + retainedJournal;

        // Distribution = change in each fund during the period (excluding surplus)
        var statutoryDist = statutoryJournal;
        var shareTransferDist = shareTransferJournal;
        var badDebtDist = badDebtJournal;
        var retainedDist = -(statutoryDist + shareTransferDist + badDebtDist);

        // Total equity
        var totalEquity = statutoryBalance + shareTransferBalance + badDebtBalance + retainedBalance;

        return new OwnerEquityView(
            asAtDate.ToString("yyyy-MM-dd"),
            surplus,
            statutoryDist,
            shareTransferDist,
            badDebtDist,
            retainedDist,
            statutoryBalance,
            shareTransferBalance,
            badDebtBalance,
            retainedBalance,
            totalEquity);
    }
}