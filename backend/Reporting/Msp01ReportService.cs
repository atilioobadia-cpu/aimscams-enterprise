using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp01Line(
    string ItemName,
    long MonthToDateMinorUnits,
    long PreviousMonthMinorUnits);

public sealed record Msp01ReportView(IReadOnlyList<Msp01Line> Lines);

public sealed class Msp01ReportService(EnterpriseDbContext db)
{
    public async Task<Msp01ReportView> GetAsync(Guid institutionId, DateOnly asOfDate, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.CreatedAt.Date <= asOfDate.ToDateTime(TimeOnly.MinValue))
            .ToListAsync(ct);

        var savings = await db.SavingsAccounts.AsNoTracking()
            .Where(s => s.InstitutionId == institutionId && s.CreatedAt.Date <= asOfDate.ToDateTime(TimeOnly.MinValue))
            .ToListAsync(ct);

        var shortTerm = loans.Where(l => l.Tenure <= 12).Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits);
        var mediumTerm = loans.Where(l => l.Tenure > 12 && l.Tenure <= 36).Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits);
        var longTerm = loans.Where(l => l.Tenure > 36).Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits);
        var totalNetLoans = shortTerm + mediumTerm + longTerm;

        var totalSavings = savings.Sum(s => s.BalanceMinorUnits);

        var lines = new List<Msp01Line>
        {
            // Earning Assets Loans
            new("Earning Assets Loans", 0, 0),
            new("Short-term Loans (<= 1 year)", shortTerm, shortTerm),
            new("Medium-term Loans (>1<=3 years)", mediumTerm, mediumTerm),
            new("Long-term Loans (>3 years)", longTerm, longTerm),
            new("Loan Participations*", 0, 0),
            new("(Less the Allowance for Loan Losses)", 0, 0),
            new("Total Net Loans", totalNetLoans, totalNetLoans),
            // Earning Assets Investments
            new("Earning Assets Investments", 0, 0),
            new("Government Securities <= 30 days to maturity", 0, 0),
            new("Government Securities > 30 days to maturity", 0, 0),
            new("Investments in Banks and other Financial Institutions <= 30 days to maturity(FDR)", 0, 0),
            new("Investments in Banks and other Financial Institutions > 30 days to maturity (FDR)", 0, 0),
            new("Investment in other SACCOS or 2nd tier organizations", 0, 0),
            new("Other Investments", 0, 0),
            new("(Less the Allowance for Investment Loss)", 0, 0),
            new("Non-Financial Investments", 0, 0),
            new("Total Net Earning Assets Investments", 0, 0),
            // Non-Earning Assets (Cash and Cash Equivalent)
            new("Non-Earning Assets (Cash and Cash Equivalent)", 0, 0),
            new("Cash on Hand", 0, 0),
            new("Current Accounts with banks and other financial institutions", 0, 0),
            new("Other Non-earning Deposits with banks and other financial institutions*", 0, 0),
            new("Balances with Mobile Money Networks e.g MPESA, TIGOPESA", 0, 0),
            new("Agent Banking Account Balances ( NMB OR CRDB Wakala)", 0, 0),
            new("Total Non-Earning Assets ( Cash and Cash Equivalent )", 0, 0),
            // Non-Earning Assets (Fixed Assets)
            new("Non-Earning Assets ( Fixed Assets)", 0, 0),
            new("Land (cost)", 0, 0),
            new("Buildings (cost)", 0, 0),
            new("Furniture, Fixtures and Equipment (cost)", 0, 0),
            new("Other Fixed Assets (cost)", 0, 0),
            new("Leasehold Improvements (cost)", 0, 0),
            new("Revaluation of Fixed Assets", 0, 0),
            new("(Less Accumulated Depreciation)", 0, 0),
            new("Total Net Non-Earning Assets (Fixed Assets)", 0, 0),
            // Non-Earning Assets (Other Assets)
            new("Non-Earning Assets (Other Assets)", 0, 0),
            new("Accounts Receivable due in <=30 days", 0, 0),
            new("Accounts Receivable due in > 30 days", 0, 0),
            new("Accrued Income on Loans", 0, 0),
            new("Accrued Income on Investments", 0, 0),
            new("Other Accrued Income", 0, 0),
            new("Prepaid Expenses", 0, 0),
            new("Internal Receivables", 0, 0),
            new("Assets in Liquidation", 0, 0),
            new("Suspense Accounts", 0, 0),
            new("Other Assets", 0, 0),
            new("(Less Allowance for Other Asset Losses)", 0, 0),
            new("Total Net Non-Earning Assets (Other Assets)", 0, 0),
            new("Total Assets", totalNetLoans, totalNetLoans),
            // Liabilities and Equity
            new("Liabilities and Equity", 0, 0),
            new("Short-Term Borrowings from other SACCOs and 2nd Tier Organizations(< =30 days to maturity)", 0, 0),
            new("Short-Term Borrowings from Banks and Financial Insititutions(< =30 days to maturity)", 0, 0),
            new("Long-Term Borrowings from other SACCOs and 2nd Tier Organizations (> 30 days to maturity)", 0, 0),
            new("Long-Term Borrowings from Banks and Financial Institutions(> 30 days to maturity)", 0, 0),
            new("Total Borrowed Funds", 0, 0),
            // Interest Bearing Savings Deposits
            new("Interest Bearing Savings Deposits", 0, 0),
            new("Savings Accounts", totalSavings, totalSavings),
            new("Term Deposits", 0, 0),
            new("Special Savings", 0, 0),
            new("Other Savings", 0, 0),
            new("Total Savings and Deposits", totalSavings, totalSavings),
            // Non-Interest Bearing Liabilities
            new("Non-Interest Bearing Liabilities", 0, 0),
            new("Accounts Payable due in < 30 days", 0, 0),
            new("Other Payables", 0, 0),
            new("Accrued Interest Payable on Savings", 0, 0),
            new("Accrued Interest Payable on External Credit", 0, 0),
            new("Taxes Payable", 0, 0),
            new("Internal Payable", 0, 0),
            new("Suspense Accounts", 0, 0),
            new("Other Liabilities", 0, 0),
            new("Total Non-Interest Bearing Liabilities", 0, 0),
            new("Total Liabilities", totalSavings, totalSavings),
            // Equity/Core Capital
            new("Equity/Core Capital", 0, 0),
            new("Member Shares", 0, 0),
            new("Voluntary Shares", 0, 0),
            new("Other Shares", 0, 0),
            new("Fixed Asset Revaluation Reserve", 0, 0),
            new("Transitory Capital", 0, 0),
            new("Donations and Grants (cash only)", 0, 0),
            new("Reserve Funds", 0, 0),
            new("Retained Earnings (Profit/Loss for Past Years)", 0, 0),
            new("Profit/Loss for the Current Year", 0, 0),
            new("Total Equity", totalNetLoans - totalSavings, totalNetLoans - totalSavings),
            new("Total Liabilities and Equity", totalNetLoans, totalNetLoans),
            new("Off Balance Sheet Other SACCOS Commitments and Obligations such as unfunded member lines of credit.", 0, 0),
        };

        return new Msp01ReportView(lines);
    }
}