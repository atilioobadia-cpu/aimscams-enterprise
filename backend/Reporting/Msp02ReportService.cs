using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp02Line(
    string ItemName,
    long MonthToDateMinorUnits,
    long PreviousMonthMinorUnits);

public sealed record Msp02ReportView(IReadOnlyList<Msp02Line> Lines);

public sealed class Msp02ReportService(EnterpriseDbContext db)
{
    public async Task<Msp02ReportView> GetAsync(Guid institutionId, DateOnly asOfDate, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.CreatedAt.Date <= asOfDate.ToDateTime(TimeOnly.MinValue))
            .ToListAsync(ct);

        var interestIncomeOnLoans = loans.Sum(l => l.AccruedInterestMinorUnits);

        var monthStart = new DateOnly(asOfDate.Year, asOfDate.Month, 1);
        var prevMonthStart = monthStart.AddMonths(-1);
        var prevMonthEnd = monthStart.AddDays(-1);
        var postedDividends = await db.ShareTransactions.AsNoTracking()
            .Where(t => t.InstitutionId == institutionId && t.Type == "DIVIDEND" && t.Status == "POSTED")
            .Select(t => new { t.AmountMinorUnits, EffectiveDate = t.ValueDate ?? DateOnly.FromDateTime(t.CreatedAt.UtcDateTime) })
            .ToListAsync(ct);
        var dividendMtd = postedDividends
            .Where(t => t.EffectiveDate >= monthStart && t.EffectiveDate <= asOfDate)
            .Sum(t => t.AmountMinorUnits);
        var dividendPrev = postedDividends
            .Where(t => t.EffectiveDate >= prevMonthStart && t.EffectiveDate <= prevMonthEnd)
            .Sum(t => t.AmountMinorUnits);

        var savingsAccruals = await db.SavingsInterestRuns.AsNoTracking()
            .Where(r => r.InstitutionId == institutionId && r.RunType == "ACCRUAL")
            .Select(r => new { r.AsOfDate, r.TotalInterestMinorUnits })
            .ToListAsync(ct);
        var savingsInterestMtd = savingsAccruals
            .Where(r => r.AsOfDate >= monthStart && r.AsOfDate <= asOfDate)
            .Sum(r => r.TotalInterestMinorUnits);
        var savingsInterestPrev = savingsAccruals
            .Where(r => r.AsOfDate >= prevMonthStart && r.AsOfDate <= prevMonthEnd)
            .Sum(r => r.TotalInterestMinorUnits);

        var lines = new List<Msp02Line>
        {
            // Interest Income
            new("Interest Income", 0, 0),
            new("Interest Income on Loans", interestIncomeOnLoans, interestIncomeOnLoans),
            new("Interest Income - Government Securities", 0, 0),
            new("Interest Income Deposits in Financial Institutions", 0, 0),
            new("Interest Income Other SACCOS and 2nd Tier organizations", 0, 0),
            new("Interest Income Other Investments", 0, 0),
            new("Total Interest Income", interestIncomeOnLoans, interestIncomeOnLoans),
            // Interest Expense
            new("Interest Expense", 0, 0),
            new("Interest Expense on Borrowings", 0, 0),
            new("Interest Expense on Member Savings and Deposit Accounts", savingsInterestMtd, savingsInterestPrev),
            new("Other Interest Expense", 0, 0),
            new("Total Interest Expense", 0, 0),
            new("Net Interest Income = (Total Interest Income - Total Interest Expense)", interestIncomeOnLoans, interestIncomeOnLoans),
            // Non Interest Income
            new("Non Interest Income", 0, 0),
            new("Commissions and Fees", 0, 0),
            new("Penalties", 0, 0),
            new("Other Non Interest Income", 0, 0),
            new("Total Non Interest Income", 0, 0),
            new("Gross Operating Income = (Net Interest Income + Non Interest Income)", interestIncomeOnLoans, interestIncomeOnLoans),
            // Operating Expenses
            new("Operating Expenses", 0, 0),
            new("Salaries and Wages", 0, 0),
            new("Other Personnel Costs and Benefits", 0, 0),
            new("Office Occupancy (Rent)", 0, 0),
            new("Operations Expenses (supplies, travel, training, communications, utilities, marketing, other administrative)", 0, 0),
            new("Professional Fees and Services", 0, 0),
            new("Depreciation", 0, 0),
            new("Maintenance/Repairs", 0, 0),
            new("Other Operating Expenses", 0, 0),
            new("Total Operating Expenses", 0, 0),
            new("Net Operating Income", interestIncomeOnLoans, interestIncomeOnLoans),
            // Loan Loss Provisions (Recoveries)
            new("Loan Loss Provisions (Recoveries)", 0, 0),
            new("Provision for Loan Losses", 0, 0),
            new("(Less: Recoveries)", 0, 0),
            new("Provisions for Investments and Other Losses", 0, 0),
            new("Net Provision for Losses", 0, 0),
            // Extraordinary Items
            new("Extraordinary Items", 0, 0),
            new("Extraordinary Income", 0, 0),
            new("Extraordinary Expenses", 0, 0),
            new("Donations and Grants (cash only)", 0, 0),
            new("Prior Period Adjustments", 0, 0),
            new("Total Extraordinary Income/Expenses", 0, 0),
            new("Net Profit Before Tax = ( Net Operating Income +/- Net Provision for Loan Loss +/- Total Extraordinary Income)", interestIncomeOnLoans, interestIncomeOnLoans),
            new("Tax Provisions", 0, 0),
            new("Net Profit After Tax = ( Net Profit Before Tax - Tax Provisions)", interestIncomeOnLoans, interestIncomeOnLoans),
            new("Dividend Paid on Shares*", dividendMtd, dividendPrev),
        };

        return new Msp02ReportView(lines);
    }
}