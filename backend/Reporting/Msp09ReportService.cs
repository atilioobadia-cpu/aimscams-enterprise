using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp09Line(
    string ItemName,
    long AmountMinorUnits);

public sealed record Msp09ReportView(IReadOnlyList<Msp09Line> Lines);

public sealed class Msp09ReportService(EnterpriseDbContext db)
{
    public async Task<Msp09ReportView> GetAsync(Guid institutionId, DateOnly asOfDate, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.CreatedAt.Date <= asOfDate.ToDateTime(TimeOnly.MinValue))
            .ToListAsync(ct);

        var totalAssets = loans.Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits);

        // Calculate profit/loss from journal entries (income - expenses)
        var incomeIds = await db.CoaGroups.AsNoTracking()
            .Where(g => g.InstitutionId == institutionId && g.GroupType == "Incomes")
            .Select(g => g.Id).ToListAsync(ct);
        var expenseIds = await db.CoaGroups.AsNoTracking()
            .Where(g => g.InstitutionId == institutionId && g.GroupType == "Expenses")
            .Select(g => g.Id).ToListAsync(ct);
        var incomeLedgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && incomeIds.Contains(l.GroupId) && l.IsActive)
            .Select(l => l.Id).ToListAsync(ct);
        var expenseLedgers = await db.CoaLedgers.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && expenseIds.Contains(l.GroupId) && l.IsActive)
            .Select(l => l.Id).ToListAsync(ct);

        var incomeRows = await (from line in db.JournalLines.AsNoTracking()
                                join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                                where line.InstitutionId == institutionId && incomeLedgers.Contains(line.LedgerId) &&
                                      entry.PostingDate <= asOfDate
                                select line).ToListAsync(ct);
        var expenseRows = await (from line in db.JournalLines.AsNoTracking()
                                 join entry in db.JournalEntries.AsNoTracking() on line.JournalEntryId equals entry.Id
                                 where line.InstitutionId == institutionId && expenseLedgers.Contains(line.LedgerId) &&
                                       entry.PostingDate <= asOfDate
                                 select line).ToListAsync(ct);
        var totalIncome = incomeRows.Sum(l => l.CreditMinorUnits - l.DebitMinorUnits);
        var totalExpense = expenseRows.Sum(l => l.DebitMinorUnits - l.CreditMinorUnits);
        var profitLossCurrentYear = totalIncome - totalExpense;

        var coreCapital = profitLossCurrentYear;

        var lines = new List<Msp09Line>
        {
            // A: CORE CAPITAL
            new("A: CORE CAPITAL", 0),
            new("Member Shares", 0),
            new("Voluntary Shares", 0),
            new("Other Shares", 0),
            new("Fixed Asset Revaluation Reserve", 0),
            new("Transitory Capital", 0),
            new("Donations and Grants (cash only)", 0),
            new("Reserve Funds", 0),
            new("Retained Earnings (Profit/Loss for Past Years)", 0),
            new("Profit/Loss for the Current Year", profitLossCurrentYear),
            new("Total Core Capital", coreCapital),
            // B: INSTITUTIONAL CAPITAL
            new("B: INSTITUTIONAL CAPITAL", 0),
            new("Total Institutional Capital", coreCapital),
            // C: NET INSTITUTIONAL CAPITAL
            new("C: NET INSTITUTIONAL CAPITAL", 0),
            new("Total Net Institutional Capital", coreCapital),
            // D: TOTAL ASSETS
            new("D: TOTAL ASSETS", 0),
            new("Total Assets", totalAssets),
            // E: CAPITAL ADEQUACY RATIOS
            new("E: CAPITAL ADEQUACY RATIOS", 0),
            new("Core Capital Ratio (CoreCapital/Total Assets) 8%", totalAssets > 0 ? coreCapital * 10000 / totalAssets : 0),
            new("Institutional Capital Ratio(Institutional Capital/Total Assets) 6%", totalAssets > 0 ? coreCapital * 10000 / totalAssets : 0),
            new("Net Institutional Capital Ratio (Net Institutional Capital/Total Assets) 6%", totalAssets > 0 ? coreCapital * 10000 / totalAssets : 0),
        };

        return new Msp09ReportView(lines);
    }
}