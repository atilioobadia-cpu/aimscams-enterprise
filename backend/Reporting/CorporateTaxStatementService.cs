using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record CorporateTaxStatementView(
    string AsAtDate,
    string PriorAsAtDate,
    long OpeningBalanceCurrentMinorUnits,
    long OpeningBalancePriorMinorUnits,
    long CurrentYearTaxCurrentMinorUnits,
    long CurrentYearTaxPriorMinorUnits,
    long TotalTaxCurrentMinorUnits,
    long TotalTaxPriorMinorUnits,
    long TaxPaidCurrentMinorUnits,
    long TaxPaidPriorMinorUnits,
    long ClosingBalanceCurrentMinorUnits,
    long ClosingBalancePriorMinorUnits);

public sealed class CorporateTaxStatementService(EnterpriseDbContext db)
{
    public async Task<CorporateTaxStatementView> GetAsync(Guid institutionId, DateOnly asAtDate, CancellationToken cancellationToken)
    {
        var priorAsAtDate = asAtDate.AddYears(-1);

        // Surplus for current year = income - expenses
        async Task<long> SurplusAsync(DateOnly asOf)
        {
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
            var incRows = await (from line in db.JournalLines.AsNoTracking()
                                 join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                                 where line.InstitutionId == institutionId && incomeLedgers.Contains(line.LedgerId) &&
                                       entry.PostingDate <= asOf
                                 select line).ToListAsync(cancellationToken);
            var expRows = await (from line in db.JournalLines.AsNoTracking()
                                 join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                                 where line.InstitutionId == institutionId && expenseLedgers.Contains(line.LedgerId) &&
                                       entry.PostingDate <= asOf
                                 select line).ToListAsync(cancellationToken);
            var income = incRows.Sum(l => l.CreditMinorUnits - l.DebitMinorUnits);
            var expense = expRows.Sum(l => l.DebitMinorUnits - l.CreditMinorUnits);
            return income - expense;
        }

        var surplusCurrent = await SurplusAsync(asAtDate);
        var surplusPrior = await SurplusAsync(priorAsAtDate);
        var taxCurrent = surplusCurrent > 0 ? (long)Math.Round(surplusCurrent * 0.30m) : 0;
        var taxPrior = surplusPrior > 0 ? (long)Math.Round(surplusPrior * 0.30m) : 0;

        // Opening balance: tax payable ledger (group 2500 or ledger with tax)
        // Simplified: 0 for now
        long openingCurrent = 0;
        long openingPrior = 0;

        var totalTaxCurrent = openingCurrent + taxCurrent;
        var totalTaxPrior = openingPrior + taxPrior;

        // Tax paid: 0 for now (would need tax payment transactions)
        long taxPaidCurrent = 0;
        long taxPaidPrior = 0;

        var closingCurrent = totalTaxCurrent - taxPaidCurrent;
        var closingPrior = totalTaxPrior - taxPaidPrior;

        return new CorporateTaxStatementView(
            asAtDate.ToString("yyyy-MM-dd"),
            priorAsAtDate.ToString("yyyy-MM-dd"),
            openingCurrent, openingPrior,
            taxCurrent, taxPrior,
            totalTaxCurrent, totalTaxPrior,
            taxPaidCurrent, taxPaidPrior,
            closingCurrent, closingPrior);
    }
}