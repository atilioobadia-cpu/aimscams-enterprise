using Aimscams.Enterprise.Api.Reporting;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class LoanLossRatioCalculatorTests
{
    [Fact]
    public void Calculates_ratios_from_posted_principal_history_and_time_weighted_portfolio()
    {
        var loanId = Guid.NewGuid();
        var accounts = new[] { new LoanLossRatioAccount(loanId, 0, 1_000, 100, 900, 100) };
        var events = new[]
        {
            new LoanLossRatioEvent(loanId, new DateOnly(2026, 1, 1), "DISBURSEMENT", 1_000),
            new LoanLossRatioEvent(loanId, new DateOnly(2026, 1, 2), "REPAYMENT", 100),
            new LoanLossRatioEvent(loanId, new DateOnly(2026, 1, 3), "WRITE_OFF", 900),
            new LoanLossRatioEvent(loanId, new DateOnly(2026, 1, 4), "RECOVERY", 100),
        };

        var result = LoanLossRatioCalculator.Calculate(
            accounts, events, new DateOnly(2026, 1, 1), new DateOnly(2026, 1, 5));

        Assert.True(result.Available);
        Assert.Collection(result.Rows,
            row => Assert.Equal(["Charge-off Ratio", "189.47"], row),
            row => Assert.Equal(["Recovery Ratio", "11.11"], row),
            row => Assert.Equal(["Net Charge-off Ratio", "168.42"], row),
            row => Assert.Equal("Annual Loss Rate", row[0]));
    }

    [Fact]
    public void Refuses_ratios_when_posted_history_does_not_reconcile_to_loan_subledger()
    {
        var loanId = Guid.NewGuid();
        var result = LoanLossRatioCalculator.Calculate(
            [new LoanLossRatioAccount(loanId, 0, 1_000, 0, 0, 0)],
            [], new DateOnly(2026, 1, 1), new DateOnly(2027, 1, 1));

        Assert.False(result.Available);
        Assert.Contains("complete posted", result.Reason, StringComparison.OrdinalIgnoreCase);
        Assert.All(result.Rows, row => Assert.Equal("—", row[1]));
    }
}
