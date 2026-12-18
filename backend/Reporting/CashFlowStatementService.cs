using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record CashFlowLine(
    string Label,
    long AmountMinorUnits,
    long PriorAmountMinorUnits);

public sealed record CashFlowSection(
    string Title,
    IReadOnlyList<CashFlowLine> Lines);

public sealed record CashFlowStatementView(
    string FromDate,
    string ToDate,
    string PriorFromDate,
    string PriorToDate,
    IReadOnlyList<CashFlowSection> Sections,
    long NetIncreaseCashCurrentMinorUnits,
    long NetIncreaseCashPriorMinorUnits,
    long OpeningCashCurrentMinorUnits,
    long OpeningCashPriorMinorUnits,
    long ClosingCashCurrentMinorUnits,
    long ClosingCashPriorMinorUnits,
    long CashInHandCurrentMinorUnits,
    long CashInHandPriorMinorUnits,
    long CashAtBankCurrentMinorUnits,
    long CashAtBankPriorMinorUnits,
    long TotalCashCurrentMinorUnits,
    long TotalCashPriorMinorUnits);

public sealed class CashFlowStatementService(EnterpriseDbContext db)
{
    public async Task<CashFlowStatementView> GetAsync(Guid institutionId, DateOnly fromDate, DateOnly toDate, CancellationToken cancellationToken)
    {
        var priorFromDate = fromDate.AddYears(-1);
        var priorToDate = toDate.AddYears(-1);

        async Task<long> GroupNetAsync(string[] groupCodes, DateOnly asOf)
        {
            var groupIds = await db.CoaGroups.AsNoTracking()
                .Where(g => g.InstitutionId == institutionId && groupCodes.Contains(g.Code))
                .Select(g => g.Id).ToListAsync(cancellationToken);
            if (groupIds.Count == 0) return 0;
            var ledgerIds = await db.CoaLedgers.AsNoTracking()
                .Where(l => l.InstitutionId == institutionId && groupIds.Contains(l.GroupId) && l.IsActive)
                .Select(l => l.Id).ToListAsync(cancellationToken);
            if (ledgerIds.Count == 0) return 0;
            var rows = await (from line in db.JournalLines.AsNoTracking()
                              join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                              where line.InstitutionId == institutionId && ledgerIds.Contains(line.LedgerId) &&
                                    entry.PostingDate <= asOf
                              group line by 1 into g
                              select new { Debit = g.Sum(x => x.DebitMinorUnits), Credit = g.Sum(x => x.CreditMinorUnits) })
                .ToListAsync(cancellationToken);
            var r = rows.FirstOrDefault();
            if (r is null) return 0;
            return r.Debit - r.Credit;
        }

        async Task<long> SurplusAsync(DateOnly from, DateOnly to)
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
            var incRows = await db.JournalLines.AsNoTracking()
                .Join(db.JournalEntries.AsNoTracking(), line => line.JournalEntryId, entry => entry.Id, (line, entry) => new { line, entry })
                .Where(x => x.line.InstitutionId == institutionId && incomeLedgers.Contains(x.line.LedgerId) && x.entry.PostingDate >= from && x.entry.PostingDate <= to)
                .Select(x => x.line).ToListAsync(cancellationToken);
            var expRows = await db.JournalLines.AsNoTracking()
                .Join(db.JournalEntries.AsNoTracking(), line => line.JournalEntryId, entry => entry.Id, (line, entry) => new { line, entry })
                .Where(x => x.line.InstitutionId == institutionId && expenseLedgers.Contains(x.line.LedgerId) && x.entry.PostingDate >= from && x.entry.PostingDate <= to)
                .Select(x => x.line).ToListAsync(cancellationToken);
            var income = incRows.Sum(l => l.CreditMinorUnits - l.DebitMinorUnits);
            var expense = expRows.Sum(l => l.DebitMinorUnits - l.CreditMinorUnits);
            return income - expense;
        }

        var openingCashCurrent = await GroupNetAsync(new[] { "1000" }, fromDate.AddDays(-1));
        var openingCashPrior = await GroupNetAsync(new[] { "1000" }, priorFromDate.AddDays(-1));
        var surplusCurrent = await SurplusAsync(fromDate, toDate);
        var surplusPrior = await SurplusAsync(priorFromDate, priorToDate);

        // Working capital changes
        async Task<long> ChangeAsync(string[] codes, DateOnly from, DateOnly to, bool creditPositive)
        {
            var cur = await GroupNetAsync(codes, to);
            var pri = await GroupNetAsync(codes, from.AddDays(-1));
            var delta = cur - pri;
            return creditPositive ? delta : -delta;
        }

        var loanChange = await ChangeAsync(new[] { "1200" }, fromDate, toDate, false);
        var savingsChange = await ChangeAsync(new[] { "2200" }, fromDate, toDate, true);
        var depositsChange = await ChangeAsync(new[] { "2300" }, fromDate, toDate, true);
        var sharesChange = await ChangeAsync(new[] { "3000" }, fromDate, toDate, true);
        var creditorsChange = await ChangeAsync(new[] { "2000" }, fromDate, toDate, true);
        var debtorsChange = await ChangeAsync(new[] { "1500" }, fromDate, toDate, false);

        var netOpAssetsCurrent = -(loanChange + savingsChange + depositsChange + sharesChange) + creditorsChange + debtorsChange;
        var netCashOperatingCurrent = surplusCurrent + netOpAssetsCurrent;
        var netCashOperatingPrior = surplusPrior; // simplified

        // Financing
        var shareTransferChange = await ChangeAsync(new[] { "3400" }, fromDate, toDate, true);
        var netCashFinancingCurrent = shareTransferChange;
        var netCashFinancingPrior = 0;

        var netChangeCurrent = netCashOperatingCurrent + netCashFinancingCurrent;
        var netChangePrior = netCashOperatingPrior + netCashFinancingPrior;
        var closingCashCurrent = openingCashCurrent + netChangeCurrent;
        var closingCashPrior = openingCashPrior + netChangePrior;

        // Cash summary
        var cashInHandCurrent = await GroupNetAsync(new[] { "1010" }, toDate);
        var cashInHandPrior = await GroupNetAsync(new[] { "1010" }, priorToDate);
        var totalCashCurrent = await GroupNetAsync(new[] { "1000" }, toDate);
        var totalCashPrior = await GroupNetAsync(new[] { "1000" }, priorToDate);
        var cashAtBankCurrent = totalCashCurrent - cashInHandCurrent;
        var cashAtBankPrior = totalCashPrior - cashInHandPrior;

        var sections = new List<CashFlowSection>
        {
            new("A. Cash Flow From Operating Activities", new[]
            {
                new CashFlowLine("Surplus (/ Loss) for the current year", surplusCurrent, surplusPrior),
                new CashFlowLine("Net Cash flow Before Working Capital", netCashOperatingCurrent - netOpAssetsCurrent, netCashOperatingPrior - 0),
                new CashFlowLine("Net (Increase)/(Decrease) in operating assets", netOpAssetsCurrent, 0),
                new CashFlowLine("Net Cash from operating activities", netCashOperatingCurrent, netCashOperatingPrior),
            }.ToList()),
            new("B. Cash Flow to Investing Activities", new[]
            {
                new CashFlowLine("Net Cash flow used in Investing Activities", 0, 0),
            }.ToList()),
            new("C. Cash flow from Financing Activities", new[]
            {
                new CashFlowLine("Increase / decrease of Share Transfer Fund", shareTransferChange, 0),
                new CashFlowLine("Net Cash flow from Financing Activities", netCashFinancingCurrent, netCashFinancingPrior),
            }.ToList()),
        };

        return new CashFlowStatementView(
            fromDate.ToString("yyyy-MM-dd"),
            toDate.ToString("yyyy-MM-dd"),
            priorFromDate.ToString("yyyy-MM-dd"),
            priorToDate.ToString("yyyy-MM-dd"),
            sections,
            netChangeCurrent, netChangePrior,
            openingCashCurrent, openingCashPrior,
            closingCashCurrent, closingCashPrior,
            cashInHandCurrent, cashInHandPrior,
            cashAtBankCurrent, cashAtBankPrior,
            totalCashCurrent, totalCashPrior);
    }
}