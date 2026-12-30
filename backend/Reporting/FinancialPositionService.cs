using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record FinancialPositionLine(
    string LedgerCode,
    string LedgerName,
    string NoteNumber,
    long CurrentMinorUnits,
    long PriorMinorUnits);

public sealed record FinancialPositionView(
    string AsAtDate,
    string PriorAsAtDate,
    IReadOnlyList<FinancialPositionLine> AssetLines,
    long TotalAssetsCurrentMinorUnits,
    long TotalAssetsPriorMinorUnits,
    IReadOnlyList<FinancialPositionLine> LiabilityLines,
    long TotalLiabilitiesCurrentMinorUnits,
    long TotalLiabilitiesPriorMinorUnits,
    IReadOnlyList<FinancialPositionLine> EquityLines,
    long TotalEquityCurrentMinorUnits,
    long TotalEquityPriorMinorUnits,
    long UnclosedEarningsCurrentMinorUnits,
    long UnclosedEarningsPriorMinorUnits,
    long TotalLiabilitiesAndEquityCurrentMinorUnits,
    long TotalLiabilitiesAndEquityPriorMinorUnits);

public sealed class FinancialPositionService(EnterpriseDbContext db)
{
    public async Task<FinancialPositionView> GetAsync(Guid institutionId, DateOnly asAtDate, CancellationToken cancellationToken)
    {
        var priorAsAtDate = asAtDate.AddYears(-1);
        var assetGroupTypes = CoaGroupTypes.For(CoaAccountClass.Asset);
        var liabilityGroupTypes = CoaGroupTypes.For(CoaAccountClass.Liability);
        var equityGroupTypes = CoaGroupTypes.For(CoaAccountClass.Equity);
        var incomeGroupTypes = CoaGroupTypes.For(CoaAccountClass.Income);
        var expenseGroupTypes = CoaGroupTypes.For(CoaAccountClass.Expense);
        var positionGroupTypes = assetGroupTypes.Concat(liabilityGroupTypes)
            .Concat(equityGroupTypes).Concat(incomeGroupTypes).Concat(expenseGroupTypes)
            .Distinct(StringComparer.OrdinalIgnoreCase).ToArray();

        var ledgers = await (from ledger in db.CoaLedgers.AsNoTracking()
                             join group_ in db.CoaGroups.AsNoTracking() on ledger.GroupId equals group_.Id
                             where ledger.InstitutionId == institutionId && positionGroupTypes.Contains(group_.GroupType)
                             orderby ledger.Code, ledger.Name
                             select new { ledger, group_.GroupType })
            .ToListAsync(cancellationToken);

        var journalCurrent = await LedgerNetByDateAsync(institutionId, asAtDate, cancellationToken);
        var journalPrior = await LedgerNetByDateAsync(institutionId, priorAsAtDate, cancellationToken);

        var assetLines = new List<FinancialPositionLine>();
        var liabilityLines = new List<FinancialPositionLine>();
        var equityLines = new List<FinancialPositionLine>();
        long totalAssetsCurrent = 0, totalAssetsPrior = 0;
        long totalLiabilitiesCurrent = 0, totalLiabilitiesPrior = 0;
        long totalEquityCurrent = 0, totalEquityPrior = 0;
        long totalIncomeCurrent = 0, totalIncomePrior = 0;
        long totalExpenseCurrent = 0, totalExpensePrior = 0;

        foreach (var item in ledgers)
        {
            var isAsset = assetGroupTypes.Contains(item.GroupType);
            var isLiability = liabilityGroupTypes.Contains(item.GroupType);
            var isIncome = incomeGroupTypes.Contains(item.GroupType);
            var isExpense = expenseGroupTypes.Contains(item.GroupType);
            var isDebitNormal = isAsset || isExpense;
            var openingCurrent = IncludedOpening(item.ledger.OpeningBalanceMinorUnits, item.ledger.OpeningBalanceDc, item.ledger.OpeningDate, asAtDate, isDebitNormal);
            var openingPrior = IncludedOpening(item.ledger.OpeningBalanceMinorUnits, item.ledger.OpeningBalanceDc, item.ledger.OpeningDate, priorAsAtDate, isDebitNormal);
            var jc = journalCurrent.GetValueOrDefault(item.ledger.Id);
            var jp = journalPrior.GetValueOrDefault(item.ledger.Id);

            long current;
            long prior;
            if (isDebitNormal)
            {
                current = openingCurrent + (jc.Debit - jc.Credit);
                prior = openingPrior + (jp.Debit - jp.Credit);
            }
            else
            {
                current = openingCurrent + (jc.Credit - jc.Debit);
                prior = openingPrior + (jp.Credit - jp.Debit);
            }

            if (isIncome)
            {
                totalIncomeCurrent += current;
                totalIncomePrior += prior;
                continue;
            }
            if (isExpense)
            {
                totalExpenseCurrent += current;
                totalExpensePrior += prior;
                continue;
            }

            if (current == 0 && prior == 0) continue;

            var line = new FinancialPositionLine(item.ledger.Code, item.ledger.Name, item.ledger.Notes ?? "", current, prior);
            if (isAsset)
            {
                assetLines.Add(line);
                totalAssetsCurrent += current;
                totalAssetsPrior += prior;
            }
            else if (isLiability)
            {
                liabilityLines.Add(line);
                totalLiabilitiesCurrent += current;
                totalLiabilitiesPrior += prior;
            }
            else
            {
                equityLines.Add(line);
                totalEquityCurrent += current;
                totalEquityPrior += prior;
            }
        }

        var unclosedEarningsCurrent = totalIncomeCurrent - totalExpenseCurrent;
        var unclosedEarningsPrior = totalIncomePrior - totalExpensePrior;
        totalEquityCurrent += unclosedEarningsCurrent;
        totalEquityPrior += unclosedEarningsPrior;

        return new FinancialPositionView(
            asAtDate.ToString("yyyy-MM-dd"),
            priorAsAtDate.ToString("yyyy-MM-dd"),
            assetLines,
            totalAssetsCurrent,
            totalAssetsPrior,
            liabilityLines,
            totalLiabilitiesCurrent,
            totalLiabilitiesPrior,
            equityLines,
            totalEquityCurrent,
            totalEquityPrior,
            unclosedEarningsCurrent,
            unclosedEarningsPrior,
            totalLiabilitiesCurrent + totalEquityCurrent,
            totalLiabilitiesPrior + totalEquityPrior);
    }

    private static long IncludedOpening(long? amount, string dc, DateOnly? openingDate, DateOnly asAtDate, bool isDebitNormal)
    {
        if (openingDate.HasValue && openingDate.Value > asAtDate) return 0;
        var value = amount ?? 0;
        var isCredit = string.Equals(dc, "Credit", StringComparison.OrdinalIgnoreCase);
        if (isDebitNormal) return isCredit ? -value : value;
        return isCredit ? value : -value;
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
