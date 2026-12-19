using Aimscams.Enterprise.Api.Access;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed record Msp08Line(
    string ItemName,
    long AmountMinorUnits);

public sealed record Msp08ReportView(IReadOnlyList<Msp08Line> Lines);

public sealed class Msp08ReportService(EnterpriseDbContext db)
{
    public async Task<Msp08ReportView> GetAsync(Guid institutionId, DateOnly asOfDate, CancellationToken ct)
    {
        var loans = await db.LoanAccounts.AsNoTracking()
            .Where(l => l.InstitutionId == institutionId && l.CreatedAt.Date <= asOfDate.ToDateTime(TimeOnly.MinValue))
            .ToListAsync(ct);

        var savings = await db.SavingsAccounts.AsNoTracking()
            .Where(s => s.InstitutionId == institutionId && s.CreatedAt.Date <= asOfDate.ToDateTime(TimeOnly.MinValue))
            .ToListAsync(ct);

        var totalAssets = loans.Sum(l => l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits);
        var totalSavings = savings.Sum(s => s.BalanceMinorUnits);

        var lines = new List<Msp08Line>
        {
            new("A: AVAILABLE LIQUID ASSETS", 0),
            new("Cash in hand", 0),
            new("Current Accounts with banks and other financial institutions", 0),
            new("Accounts Receivable due in <=30 days", 0),
            new("Government Securities <= 30 days to maturity", 0),
            new("Investments in banks and other Financial Institutions <= 30 days to maturity (FDR)", 0),
            new("Balances with Mobile Money Networks e.g MPESA, TIGOPESA", 0),
            new("Agent Banking Account Balances (Wakala)", 0),
            new("Other Liquid assets maturing <= 30 days to maturity", 0),
            new("Total Available Liquid Assets", 0),
            new("B: SHORT TERM LIABILITES", 0),
            new("Total Savings and Deposits", totalSavings),
            new("AccountsPayableLess30days", 0),
            new("Short-Term Borrowings from other SACCOs and 2nd Tier Organizations(<=30 days to maturity)", 0),
            new("Short-Term Borrowings from Banks and Financial Insititutions(< =30 days to maturity)", 0),
            new("Total Short Term Liabilities", totalSavings),
            new("C: Required Minimum Liquid Assets(15%*Total Short Term Liabilities)", totalSavings * 15 / 100),
            new("D: Excess (Deficiency) Liquid Assets (A-C)", -totalSavings * 15 / 100),
            new("E:Minimum Liquidity Ratio as per regulation (15%)", 0),
            new("E: Minimum Liquidity Ratio as per PEARLS* (15%)", 0),
        };

        return new Msp08ReportView(lines);
    }
}