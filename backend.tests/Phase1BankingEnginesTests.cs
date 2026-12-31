using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Reporting;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class Phase1BankingEnginesTests
{
    private sealed class TestFixture
    {
        public EnterpriseDbContext Db { get; }
        public TransactionPostingService Transactions { get; }
        public SavingsInterestService SavingsInterest { get; }
        public SavingsDormancyService Dormancy { get; }
        public GuarantorExposureService Guarantors { get; }
        public AccountTransferService Transfers { get; }
        public OverpaymentRefundWorkflowService Overpayments { get; }

        public Guid InstitutionId { get; } = Guid.NewGuid();
        public Guid BranchAId { get; } = Guid.NewGuid();
        public Guid BranchBId { get; } = Guid.NewGuid();
        public Guid MakerUserId { get; } = Guid.NewGuid();
        public Guid CheckerUserId { get; } = Guid.NewGuid();

        public Guid CashLedgerId { get; } = Guid.NewGuid();
        public Guid LoanPrincipalLedgerId { get; } = Guid.NewGuid();
        public Guid InterBranchLedgerId { get; } = Guid.NewGuid();
        public Guid OverpaymentLedgerId { get; } = Guid.NewGuid();
        public Guid SavingsLedgerId { get; } = Guid.NewGuid();
        public Guid InterestPayableLedgerId { get; } = Guid.NewGuid();
        public Guid WithholdingTaxLedgerId { get; } = Guid.NewGuid();
        public Guid InterestIncomeLedgerId { get; } = Guid.NewGuid();
        public Guid InterestExpenseLedgerId { get; } = Guid.NewGuid();

        public Guid ClientAId { get; } = Guid.NewGuid();
        public Guid ClientBId { get; } = Guid.NewGuid();
        public Guid ProductId { get; } = Guid.NewGuid();
        public Guid SavingsAId { get; } = Guid.NewGuid();
        public Guid SavingsBId { get; } = Guid.NewGuid();

        public BranchScope MakerScope => new(InstitutionId, MakerUserId, true, []);
        public BranchScope CheckerScope => new(InstitutionId, CheckerUserId, true, []);

        public TestFixture()
        {
            var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
                .UseInMemoryDatabase($"phase1-engines-{Guid.NewGuid():N}")
                .Options;
            Db = new EnterpriseDbContext(options);

            var assets = Guid.NewGuid();
            var liabilities = Guid.NewGuid();
            var income = Guid.NewGuid();
            var expenses = Guid.NewGuid();
            Db.CoaGroups.AddRange(
                new CoaGroup { Id = assets, InstitutionId = InstitutionId, Name = "Assets", Code = "1000", GroupType = "Assets", IsActive = true },
                new CoaGroup { Id = liabilities, InstitutionId = InstitutionId, Name = "Liabilities", Code = "2000", GroupType = "Liabilities", IsActive = true },
                new CoaGroup { Id = income, InstitutionId = InstitutionId, Name = "Income", Code = "4000", GroupType = "Income", IsActive = true },
                new CoaGroup { Id = expenses, InstitutionId = InstitutionId, Name = "Expenses", Code = "5000", GroupType = "Expenses", IsActive = true });
            Db.CoaLedgers.AddRange(
                new CoaLedger { Id = CashLedgerId, InstitutionId = InstitutionId, GroupId = assets, Name = "Cash", Code = "1002", IsActive = true },
                new CoaLedger { Id = LoanPrincipalLedgerId, InstitutionId = InstitutionId, GroupId = assets, Name = "Loans receivable", Code = "1201", IsActive = true },
                new CoaLedger { Id = InterBranchLedgerId, InstitutionId = InstitutionId, GroupId = assets, Name = "Inter-branch clearing", Code = "1999", IsActive = true },
                new CoaLedger { Id = OverpaymentLedgerId, InstitutionId = InstitutionId, GroupId = liabilities, Name = "Overpayment liability", Code = "2004", IsActive = true },
                new CoaLedger { Id = SavingsLedgerId, InstitutionId = InstitutionId, GroupId = liabilities, Name = "Member savings", Code = "2201", IsActive = true },
                new CoaLedger { Id = InterestPayableLedgerId, InstitutionId = InstitutionId, GroupId = liabilities, Name = "Savings interest payable", Code = "2210", IsActive = true },
                new CoaLedger { Id = WithholdingTaxLedgerId, InstitutionId = InstitutionId, GroupId = liabilities, Name = "Withholding tax payable", Code = "2310", IsActive = true },
                new CoaLedger { Id = InterestIncomeLedgerId, InstitutionId = InstitutionId, GroupId = income, Name = "Interest income", Code = "4001", IsActive = true },
                new CoaLedger { Id = InterestExpenseLedgerId, InstitutionId = InstitutionId, GroupId = expenses, Name = "Savings interest expense", Code = "5101", IsActive = true });

            Db.Branches.AddRange(
                new Branch { Id = BranchAId, InstitutionId = InstitutionId, Name = "Branch A", Code = "BR-A", Region = "Dar", IsDefault = true, IsActive = true },
                new Branch { Id = BranchBId, InstitutionId = InstitutionId, Name = "Branch B", Code = "BR-B", Region = "Arusha", IsActive = true });
            Db.AccountingSettings.Add(new AccountingSettings
            {
                InstitutionId = InstitutionId,
                Name = "Test SACCOS",
                InterBranchLedgerId = InterBranchLedgerId
            });

            Db.Clients.AddRange(
                new Client { Id = ClientAId, InstitutionId = InstitutionId, BranchId = BranchAId, FullName = "Member A", Status = "ACTIVE", ReferenceNo = "MA" },
                new Client { Id = ClientBId, InstitutionId = InstitutionId, BranchId = BranchBId, FullName = "Member B", Status = "ACTIVE", ReferenceNo = "MB" });

            Db.SavingsProducts.Add(new SavingsProduct
            {
                Id = ProductId,
                InstitutionId = InstitutionId,
                Name = "Regular Savings",
                Type = "Savings",
                AccountName = "Member savings",
                GeneralLedgerCode = "2201",
                MinimumBalance = 100m,          // 10,000 minor units
                MinimumTransactionAmount = 50m, // 5,000 minor units
                MaximumTransactionAmount = 5_000m, // 500,000 minor units
                AllowedAsGuarantor = true,
                AllowInterestPayout = true,
                InterestRatePercent = 10m,
                WithholdingTaxRatePercent = 10m,
                InterestExpenseLedgerId = InterestExpenseLedgerId,
                InterestPayableLedgerId = InterestPayableLedgerId,
                WithholdingTaxLedgerId = WithholdingTaxLedgerId,
                InactiveDays = 60,
                DormantDays = 120
            });
            Db.SavingsAccounts.AddRange(
                new SavingsAccount
                {
                    Id = SavingsAId,
                    InstitutionId = InstitutionId,
                    BranchId = BranchAId,
                    ClientId = ClientAId,
                    ProductId = ProductId,
                    AccountNumber = "SAV-A",
                    Status = "Active",
                    DormancyStatus = "ACTIVE",
                    BalanceMinorUnits = 365_000,
                    CreatedAt = new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero),
                    LastActivityDate = new DateOnly(2026, 1, 1)
                },
                new SavingsAccount
                {
                    Id = SavingsBId,
                    InstitutionId = InstitutionId,
                    BranchId = BranchBId,
                    ClientId = ClientBId,
                    ProductId = ProductId,
                    AccountNumber = "SAV-B",
                    Status = "Active",
                    DormancyStatus = "ACTIVE",
                    BalanceMinorUnits = 100_000,
                    CreatedAt = new DateTimeOffset(2026, 12, 1, 0, 0, 0, TimeSpan.Zero),
                    LastActivityDate = new DateOnly(2026, 12, 1)
                });
            Db.SaveChanges();

            Transactions = new TransactionPostingService(
                Db, TimeProvider.System, new LoanInterestRecalculationService(Db), new CoaContractService(Db));
            SavingsInterest = new SavingsInterestService(Db, TimeProvider.System);
            Dormancy = new SavingsDormancyService(Db, TimeProvider.System);
            Guarantors = new GuarantorExposureService(Db);
            Transfers = new AccountTransferService(Db, Transactions, TimeProvider.System);
            Overpayments = new OverpaymentRefundWorkflowService(Db, Transactions, TimeProvider.System);
        }
    }

    [Fact]
    public async Task Savings_interest_accrual_is_idempotent_posts_with_wht_and_populates_msp02()
    {
        var fx = new TestFixture();
        var dec10 = new DateOnly(2026, 12, 10);

        // 10% annual on 365,000 => 100 minor units/day for A; 100,000 * 0.10 / 365 => 27 minor units/day for B.
        var first = await fx.SavingsInterest.AccrueDailyAsync(fx.InstitutionId, dec10, fx.MakerUserId, CancellationToken.None);
        Assert.False(first.SkippedAlreadyRun);
        Assert.Equal(2, first.AccountsProcessed);
        Assert.Equal(127, first.TotalInterestMinorUnits);

        // Re-running same business date is strictly idempotent.
        var duplicate = await fx.SavingsInterest.AccrueDailyAsync(fx.InstitutionId, dec10, fx.MakerUserId, CancellationToken.None);
        Assert.True(duplicate.SkippedAlreadyRun);
        Assert.Equal(0, duplicate.AccountsProcessed);

        // Post interest with 10% WHT: A = 100 gross -> 10 tax, 90 net; B = 27 gross -> 3 tax, 24 net.
        var posted = await fx.SavingsInterest.PostInterestAsync(fx.InstitutionId, dec10, fx.CheckerUserId, CancellationToken.None);
        Assert.False(posted.SkippedAlreadyRun);
        Assert.Equal(127, posted.TotalInterestMinorUnits);
        Assert.Equal(13, posted.TotalTaxMinorUnits);

        var savA = await fx.Db.SavingsAccounts.SingleAsync(a => a.Id == fx.SavingsAId);
        Assert.Equal(365_090, savA.BalanceMinorUnits);
        Assert.Equal(0, savA.AccruedInterestMinorUnits);

        var whtBal = await fx.Db.LedgerBalances.SingleAsync(b => b.LedgerId == fx.WithholdingTaxLedgerId);
        Assert.Equal(13, whtBal.CreditMinorUnits - whtBal.DebitMinorUnits);

        // Interest Payable clears to 0 after posting.
        var payableBal = await fx.Db.LedgerBalances.SingleAsync(b => b.LedgerId == fx.InterestPayableLedgerId);
        Assert.Equal(0, payableBal.CreditMinorUnits - payableBal.DebitMinorUnits);

        // MSP02 reports exact MTD savings interest expense.
        var msp02 = await new Msp02ReportService(fx.Db).GetAsync(fx.InstitutionId, new DateOnly(2026, 12, 31), CancellationToken.None);
        var expLine = msp02.Lines.Single(l => l.ItemName == "Interest Expense on Member Savings and Deposit Accounts");
        Assert.Equal(127, expLine.MonthToDateMinorUnits);
    }

    [Fact]
    public async Task Savings_limits_dormancy_block_and_reactivation_work()
    {
        var fx = new TestFixture();

        // Below minimum transaction amount (5,000 minor units).
        var tooSmall = await fx.Transactions.CreateAsync(fx.MakerScope, fx.BranchAId, new CreateTransactionRequest(
            "Savings Withdrawal", "Savings", 1_000, "TZS", 0, 0, "WD-SMALL", "Too small",
            "2026-01-10", "WD-SMALL-1", "wd-small-1",
            [new PostingLineInput(fx.SavingsLedgerId, 1_000, 0, "Savings"), new PostingLineInput(fx.CashLedgerId, 0, 1_000, "Cash")],
            SavingsAccountId: fx.SavingsAId), CancellationToken.None);
        Assert.Null(tooSmall.Transaction);
        Assert.Contains("minimum", tooSmall.Error!, StringComparison.OrdinalIgnoreCase);

        // Evaluate dormancy after 70 days (inactive >= 60, < 120) -> INACTIVE; after 150 days -> DORMANT.
        var evalInactive = await fx.Dormancy.EvaluateDormancyAsync(fx.InstitutionId, new DateOnly(2026, 3, 12), fx.MakerUserId, CancellationToken.None);
        Assert.Equal(1, evalInactive.MarkedInactive);
        Assert.Equal("INACTIVE", (await fx.Db.SavingsAccounts.SingleAsync(a => a.Id == fx.SavingsAId)).DormancyStatus);

        var evalDormant = await fx.Dormancy.EvaluateDormancyAsync(fx.InstitutionId, new DateOnly(2026, 6, 1), fx.MakerUserId, CancellationToken.None);
        Assert.Equal(1, evalDormant.MarkedDormant);
        Assert.Equal("DORMANT", (await fx.Db.SavingsAccounts.SingleAsync(a => a.Id == fx.SavingsAId)).DormancyStatus);

        // Withdrawal on dormant account is blocked.
        var dormantWd = await fx.Transactions.CreateAsync(fx.MakerScope, fx.BranchAId, new CreateTransactionRequest(
            "Savings Withdrawal", "Savings", 10_000, "TZS", 0, 0, "WD-DORM", "Dormant",
            "2026-06-02", "WD-DORM-1", "wd-dorm-1",
            [new PostingLineInput(fx.SavingsLedgerId, 10_000, 0, "Savings"), new PostingLineInput(fx.CashLedgerId, 0, 10_000, "Cash")],
            SavingsAccountId: fx.SavingsAId), CancellationToken.None);
        Assert.Null(dormantWd.Transaction);
        Assert.Contains("dormant", dormantWd.Error!, StringComparison.OrdinalIgnoreCase);

        // Reactivate -> withdrawal allowed again, and minimum balance (10,000) enforced on approval.
        var (ok, err, _) = await fx.Dormancy.ReactivateAsync(fx.MakerScope, fx.SavingsAId, "KYC verified in branch", CancellationToken.None);
        Assert.True(ok, err);
        var tooLowBal = await fx.Transactions.CreateAsync(fx.MakerScope, fx.BranchAId, new CreateTransactionRequest(
            "Savings Withdrawal", "Savings", 360_000, "TZS", 0, 0, "WD-MINBAL", "Breach min bal",
            "2026-12-20", "WD-MINBAL-1", "wd-minbal-1",
            [new PostingLineInput(fx.SavingsLedgerId, 360_000, 0, "Savings"), new PostingLineInput(fx.CashLedgerId, 0, 360_000, "Cash")],
            SavingsAccountId: fx.SavingsAId), CancellationToken.None);
        Assert.NotNull(tooLowBal.Transaction);
        await fx.Transactions.SubmitAsync(fx.MakerScope, tooLowBal.Transaction!.Id, CancellationToken.None);
        var minBalReject = await fx.Transactions.ApproveAsync(fx.CheckerScope, tooLowBal.Transaction.Id, "Check", CancellationToken.None);
        Assert.Null(minBalReject.Transaction);
        Assert.Contains("minimum", minBalReject.Error!, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Guarantor_eligibility_auto_release_on_closure_and_enforcement_sweep()
    {
        var fx = new TestFixture();

        // Product disallowing guarantor blocks AddAsync.
        var prod = await fx.Db.SavingsProducts.SingleAsync(p => p.Id == fx.ProductId);
        prod.AllowedAsGuarantor = false;
        await fx.Db.SaveChangesAsync();
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            fx.Guarantors.AddAsync(fx.InstitutionId, Guid.NewGuid(), fx.ClientAId, 50_000, CancellationToken.None));

        prod.AllowedAsGuarantor = true;
        var loanId = Guid.NewGuid();
        fx.Db.LoanAccounts.Add(new LoanAccount
        {
            Id = loanId,
            InstitutionId = fx.InstitutionId,
            BranchId = fx.BranchAId,
            ClientId = fx.ClientBId,
            AccountNumber = "LN-G-1",
            Status = "DELINQUENT",
            DisbursedPrincipalMinorUnits = 200_000,
            RepaidPrincipalMinorUnits = 0,
            Balance = 2000m
        });
        await fx.Db.SaveChangesAsync();

        var g = await fx.Guarantors.AddAsync(fx.InstitutionId, loanId, fx.ClientAId, 100_000, CancellationToken.None);
        Assert.Equal(100_000, (await fx.Db.SavingsAccounts.SingleAsync(a => a.Id == fx.SavingsAId)).BlockedAmountMinorUnits);

        // Enforce 40,000 via maker-checker sweep.
        var sweep = await fx.Guarantors.RequestEnforcementSweepAsync(
            fx.MakerScope, loanId, g.Id, 40_000, "Arrears recovery sweep", fx.Transactions, TimeProvider.System, CancellationToken.None);
        Assert.True(sweep.Success, sweep.Error);
        var approved = await fx.Transactions.ApproveAsync(fx.CheckerScope, sweep.TransactionId!.Value, "Approved", CancellationToken.None);
        Assert.NotNull(approved.Transaction);

        var savAfterSweep = await fx.Db.SavingsAccounts.SingleAsync(a => a.Id == fx.SavingsAId);
        Assert.Equal(325_000, savAfterSweep.BalanceMinorUnits);
        Assert.Equal(60_000, savAfterSweep.BlockedAmountMinorUnits);

        // Auto-release remaining 60,000 when loan closes.
        var released = await fx.Guarantors.ReleaseAllForLoanAsync(fx.InstitutionId, loanId, fx.CheckerUserId, "Loan closed", CancellationToken.None);
        Assert.Equal(1, released);
        Assert.Equal(0, (await fx.Db.SavingsAccounts.SingleAsync(a => a.Id == fx.SavingsAId)).BlockedAmountMinorUnits);
        Assert.Equal("RELEASED", (await fx.Db.LoanGuarantors.SingleAsync(x => x.Id == g.Id)).Status);
    }

    [Fact]
    public async Task Same_branch_transfer_and_two_leg_inter_branch_transfer_net_clearing_to_zero()
    {
        var fx = new TestFixture();

        // Add another account in Branch A on the same product (shared control ledger 2201!).
        var savA2 = Guid.NewGuid();
        fx.Db.SavingsAccounts.Add(new SavingsAccount
        {
            Id = savA2,
            InstitutionId = fx.InstitutionId,
            BranchId = fx.BranchAId,
            ClientId = fx.ClientAId,
            ProductId = fx.ProductId,
            AccountNumber = "SAV-A2",
            Status = "Active",
            DormancyStatus = "ACTIVE",
            BalanceMinorUnits = 20_000
        });
        await fx.Db.SaveChangesAsync();

        var sameBranch = await fx.Transfers.RequestSavingsToSavingsAsync(fx.MakerScope,
            new SavingsTransferRequest(fx.SavingsAId, savA2, 50_000, ValueDate: "2026-12-20"), CancellationToken.None);
        Assert.True(sameBranch.Success, sameBranch.Error);
        Assert.False(sameBranch.IsInterBranch);
        Assert.Single(sameBranch.TransactionIds);
        Assert.NotNull((await fx.Transactions.ApproveAsync(fx.CheckerScope, sameBranch.TransactionIds[0], "OK", CancellationToken.None)).Transaction);
        Assert.Equal(315_000, (await fx.Db.SavingsAccounts.SingleAsync(a => a.Id == fx.SavingsAId)).BalanceMinorUnits);
        Assert.Equal(70_000, (await fx.Db.SavingsAccounts.SingleAsync(a => a.Id == savA2)).BalanceMinorUnits);

        // Cross-branch two-leg transfer A (Branch A) -> B (Branch B).
        var interBranch = await fx.Transfers.RequestSavingsToSavingsAsync(fx.MakerScope,
            new SavingsTransferRequest(fx.SavingsAId, fx.SavingsBId, 40_000, ValueDate: "2026-12-21"), CancellationToken.None);
        Assert.True(interBranch.Success, interBranch.Error);
        Assert.True(interBranch.IsInterBranch);
        Assert.Equal(2, interBranch.TransactionIds.Count);
        foreach (var txId in interBranch.TransactionIds)
            Assert.NotNull((await fx.Transactions.ApproveAsync(fx.CheckerScope, txId, "IB OK", CancellationToken.None)).Transaction);

        Assert.Equal(275_000, (await fx.Db.SavingsAccounts.SingleAsync(a => a.Id == fx.SavingsAId)).BalanceMinorUnits);
        Assert.Equal(140_000, (await fx.Db.SavingsAccounts.SingleAsync(a => a.Id == fx.SavingsBId)).BalanceMinorUnits);
        var ibBalance = await fx.Db.LedgerBalances.SingleAsync(b => b.LedgerId == fx.InterBranchLedgerId);
        Assert.Equal(0, ibBalance.DebitMinorUnits - ibBalance.CreditMinorUnits);
    }

    [Fact]
    public async Task Overpayment_credit_to_savings_resolves_record_and_credits_member_savings()
    {
        var fx = new TestFixture();
        var loanId = Guid.NewGuid();
        var repayTxId = Guid.NewGuid();
        fx.Db.LoanAccounts.Add(new LoanAccount
        {
            Id = loanId,
            InstitutionId = fx.InstitutionId,
            BranchId = fx.BranchAId,
            ClientId = fx.ClientAId,
            AccountNumber = "LN-OVP-1",
            Status = "CLOSED"
        });
        fx.Db.FinancialTransactions.Add(new FinancialTransaction
        {
            Id = repayTxId,
            InstitutionId = fx.InstitutionId,
            BranchId = fx.BranchAId,
            Number = "TX-OVP-1",
            Type = "Loan Repayment",
            Category = "Loan",
            Status = TransactionStatus.Posted,
            LoanOperation = "REPAYMENT",
            AmountMinorUnits = 150_000,
            Currency = "TZS",
            SourceReference = "SRC-OVP-1",
            IdempotencyKey = "idem-ovp-1",
            RequestFingerprint = "fp",
            MakerUserId = fx.MakerUserId,
            CheckerUserId = fx.CheckerUserId,
            ValueDate = new DateOnly(2026, 12, 20)
        });
        var recordId = Guid.NewGuid();
        fx.Db.OverpaymentRecords.Add(new OverpaymentRecord
        {
            Id = recordId,
            InstitutionId = fx.InstitutionId,
            LoanAccountId = loanId,
            TransactionId = repayTxId,
            AmountMinorUnits = 25_000,
            Currency = "TZS",
            Status = "Pending",
            CreatedAt = DateTimeOffset.UtcNow
        });
        await fx.Db.SaveChangesAsync();

        var (ok, err, txId) = await fx.Overpayments.RequestCreditToSavingsAsync(fx.MakerScope, recordId, fx.SavingsAId, CancellationToken.None);
        Assert.True(ok, err);
        Assert.Equal("CreditPending", (await fx.Db.OverpaymentRecords.SingleAsync(r => r.Id == recordId)).Status);

        var approved = await fx.Transactions.ApproveAsync(fx.CheckerScope, txId!.Value, "Credit verified", CancellationToken.None);
        Assert.NotNull(approved.Transaction);
        Assert.Equal("Resolved", (await fx.Db.OverpaymentRecords.SingleAsync(r => r.Id == recordId)).Status);
        Assert.Equal(390_000, (await fx.Db.SavingsAccounts.SingleAsync(a => a.Id == fx.SavingsAId)).BalanceMinorUnits);
    }
}
