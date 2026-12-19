using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record IncomeStatementLine(
    string LedgerCode,
    string LedgerName,
    string NoteNumber,
    long CurrentMinorUnits,
    long PriorMinorUnits);

public sealed record IncomeStatementView(
    string AsAtDate,
    string PriorAsAtDate,
    IReadOnlyList<IncomeStatementLine> IncomeLines,
    long TotalIncomeCurrentMinorUnits,
    long TotalIncomePriorMinorUnits,
    IReadOnlyList<IncomeStatementLine> ExpenseLines,
    long TotalExpenseCurrentMinorUnits,
    long TotalExpensePriorMinorUnits,
    long SurplusBeforeTaxCurrentMinorUnits,
    long SurplusBeforeTaxPriorMinorUnits,
    long TaxCurrentMinorUnits,
    long TaxPriorMinorUnits,
    long NetSurplusCurrentMinorUnits,
    long NetSurplusPriorMinorUnits);

public sealed class IncomeStatementService(EnterpriseDbContext db)
{
    public async Task<IncomeStatementView> GetAsync(Guid institutionId, DateOnly asAtDate, CancellationToken cancellationToken)
    {
        var priorAsAtDate = asAtDate.AddYears(-1);
        var incomeGroupTypes = CoaGroupTypes.For(CoaAccountClass.Income);
        var expenseGroupTypes = CoaGroupTypes.For(CoaAccountClass.Expense);

        var ledgers = await (from ledger in db.CoaLedgers.AsNoTracking()
                             join group_ in db.CoaGroups.AsNoTracking() on ledger.GroupId equals group_.Id
                             where ledger.InstitutionId == institutionId && ledger.IsActive &&
                                   (incomeGroupTypes.Contains(group_.GroupType) || expenseGroupTypes.Contains(group_.GroupType))
                             orderby ledger.Code, ledger.Name
                             select new { ledger, group_.GroupType })
            .ToListAsync(cancellationToken);

        var journalByLedgerCurrent = await LedgerNetByDateAsync(institutionId, asAtDate, cancellationToken);
        var journalByLedgerPrior = await LedgerNetByDateAsync(institutionId, priorAsAtDate, cancellationToken);

        var incomeLines = new List<IncomeStatementLine>();
        var expenseLines = new List<IncomeStatementLine>();
        long totalIncomeCurrent = 0, totalIncomePrior = 0;
        long totalExpenseCurrent = 0, totalExpensePrior = 0;

        foreach (var item in ledgers)
        {
            var isIncome = incomeGroupTypes.Contains(item.GroupType);
            var openingCurrent = IncludedOpening(item.ledger.OpeningBalanceMinorUnits, item.ledger.OpeningBalanceDc, item.ledger.OpeningDate, asAtDate, isIncome);
            var openingPrior = IncludedOpening(item.ledger.OpeningBalanceMinorUnits, item.ledger.OpeningBalanceDc, item.ledger.OpeningDate, priorAsAtDate, isIncome);
            var journalCurrent = journalByLedgerCurrent.GetValueOrDefault(item.ledger.Id);
            var journalPrior = journalByLedgerPrior.GetValueOrDefault(item.ledger.Id);

            long current;
            long prior;
            if (isIncome)
            {
                current = openingCurrent + (journalCurrent.Credit - journalCurrent.Debit);
                prior = openingPrior + (journalPrior.Credit - journalPrior.Debit);
            }
            else
            {
                current = openingCurrent + (journalCurrent.Debit - journalCurrent.Credit);
                prior = openingPrior + (journalPrior.Debit - journalPrior.Credit);
            }

            if (current == 0 && prior == 0) continue;

            var line = new IncomeStatementLine(item.ledger.Code, item.ledger.Name, item.ledger.Notes ?? "", current, prior);
            if (isIncome)
            {
                incomeLines.Add(line);
                totalIncomeCurrent += current;
                totalIncomePrior += prior;
            }
            else
            {
                expenseLines.Add(line);
                totalExpenseCurrent += current;
                totalExpensePrior += prior;
            }
        }

        var surplusCurrent = totalIncomeCurrent - totalExpenseCurrent;
        var surplusPrior = totalIncomePrior - totalExpensePrior;
        var taxCurrent = surplusCurrent > 0 ? (long)Math.Round(surplusCurrent * 0.30m) : 0;
        var taxPrior = surplusPrior > 0 ? (long)Math.Round(surplusPrior * 0.30m) : 0;

        return new IncomeStatementView(
            asAtDate.ToString("yyyy-MM-dd"),
            priorAsAtDate.ToString("yyyy-MM-dd"),
            incomeLines,
            totalIncomeCurrent,
            totalIncomePrior,
            expenseLines,
            totalExpenseCurrent,
            totalExpensePrior,
            surplusCurrent,
            surplusPrior,
            taxCurrent,
            taxPrior,
            surplusCurrent - taxCurrent,
            surplusPrior - taxPrior);
    }

    private static long IncludedOpening(long? amount, string dc, DateOnly? openingDate, DateOnly asAtDate, bool isIncome)
    {
        if (openingDate.HasValue && openingDate.Value > asAtDate) return 0;
        var value = amount ?? 0;
        var isCredit = string.Equals(dc, "Credit", StringComparison.OrdinalIgnoreCase);
        if (isIncome) return isCredit ? value : -value;
        return isCredit ? -value : value;
    }

    private async Task<Dictionary<Guid, (long Debit, long Credit)>> LedgerNetByDateAsync(Guid institutionId, DateOnly asAtDate, CancellationToken cancellationToken)
    {
        var rows = await (from line in db.JournalLines.AsNoTracking()
                          join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                          where line.InstitutionId == institutionId && entry.PostingDate <= asAtDate
                          group line by line.LedgerId into grouped
                          select new { LedgerId = grouped.Key, Debit = grouped.Sum(x => x.DebitMinorUnits), Credit = grouped.Sum(x => x.CreditMinorUnits) })
            .ToListAsync(cancellationToken);
        return rows.ToDictionary(row => row.LedgerId, row => (row.Debit, row.Credit));
    }
}