using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Transactions;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class TellerCashCloseTests
{
    [Fact]
    public void Overage_debits_teller_cash_and_credits_suspense()
    {
        var teller = Guid.NewGuid();
        var overage = Guid.NewGuid();
        var shortage = Guid.NewGuid();

        var lines = TellerCashClosePosting.CreateLines(teller, overage, shortage, 125);

        Assert.Collection(lines,
            debit => Assert.Equal(new PostingLineInput(teller, 125, 0, "TellerCash"), debit),
            credit => Assert.Equal(new PostingLineInput(overage, 0, 125, "TellerOverage"), credit));
    }

    [Fact]
    public void Shortage_debits_loss_and_credits_teller_cash()
    {
        var teller = Guid.NewGuid();
        var overage = Guid.NewGuid();
        var shortage = Guid.NewGuid();

        var lines = TellerCashClosePosting.CreateLines(teller, overage, shortage, -125);

        Assert.Collection(lines,
            debit => Assert.Equal(new PostingLineInput(shortage, 125, 0, "TellerShortage"), debit),
            credit => Assert.Equal(new PostingLineInput(teller, 0, 125, "TellerCash"), credit));
    }

    [Fact]
    public void Teller_book_balance_combines_opening_and_posted_net_with_account_nature()
    {
        var debitLedger = new CoaLedger { OpeningBalanceMinorUnits = 1000, OpeningBalanceDc = "Debit" };
        var creditLedger = new CoaLedger { OpeningBalanceMinorUnits = 1000, OpeningBalanceDc = "Credit" };
        var balance = new LedgerBalance { DebitMinorUnits = 250, CreditMinorUnits = 50 };

        Assert.Equal(1200, TellerCashBalance.Calculate(debitLedger, balance));
        Assert.Equal(-800, TellerCashBalance.Calculate(creditLedger, balance));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(long.MinValue)]
    public void Invalid_variance_is_rejected(long variance)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() =>
            TellerCashClosePosting.CreateLines(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid(), variance));
    }
}
