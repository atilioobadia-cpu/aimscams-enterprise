using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Reporting;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class ShareCapitalLifecycleTests
{
    private sealed class TestFixture
    {
        public EnterpriseDbContext Db { get; }
        public TransactionPostingService Transactions { get; }
        public ShareAccountService Shares { get; }
        public Guid InstitutionId { get; } = Guid.NewGuid();
        public Guid BranchId { get; } = Guid.NewGuid();
        public Guid OtherBranchId { get; } = Guid.NewGuid();
        public Guid MakerUserId { get; } = Guid.NewGuid();
        public Guid CheckerUserId { get; } = Guid.NewGuid();
        public Guid CashLedgerId { get; } = Guid.NewGuid();
        public Guid SavingsLedgerId { get; } = Guid.NewGuid();
        public Guid ShareCapitalLedgerId { get; } = Guid.NewGuid();
        public Guid DividendPayableLedgerId { get; } = Guid.NewGuid();
        public Guid RetainedEarningsLedgerId { get; } = Guid.NewGuid();
        public Guid ClientAId { get; } = Guid.NewGuid();
        public Guid ClientBId { get; } = Guid.NewGuid();
        public Guid SavingsProductId { get; } = Guid.NewGuid();
        public Guid SavingsAccountAId { get; } = Guid.NewGuid();
        public BranchScope MakerScope => new(InstitutionId, MakerUserId, true, []);
        public BranchScope CheckerScope => new(InstitutionId, CheckerUserId, true, []);
        public BranchScope BranchOnlyMakerScope => new(InstitutionId, MakerUserId, false, [BranchId]);

        public TestFixture()
        {
            var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
                .UseInMemoryDatabase($"share-lifecycle-{Guid.NewGuid():N}")
                .Options;
            Db = new EnterpriseDbContext(options);

            var assetGroupId = Guid.NewGuid();
            var liabilityGroupId = Guid.NewGuid();
            var equityGroupId = Guid.NewGuid();
            Db.CoaGroups.AddRange(
                new CoaGroup { Id = assetGroupId, InstitutionId = InstitutionId, Name = "Assets", Code = "1000", GroupType = "Assets", IsActive = true },
                new CoaGroup { Id = liabilityGroupId, InstitutionId = InstitutionId, Name = "Liabilities", Code = "2000", GroupType = "Liabilities", IsActive = true },
                new CoaGroup { Id = equityGroupId, InstitutionId = InstitutionId, Name = "Equity", Code = "3000", GroupType = "Equity", IsActive = true });
            Db.CoaLedgers.AddRange(
                new CoaLedger { Id = CashLedgerId, InstitutionId = InstitutionId, GroupId = assetGroupId, Name = "Cash on hand", Code = "1002", IsActive = true },
                new CoaLedger { Id = SavingsLedgerId, InstitutionId = InstitutionId, GroupId = liabilityGroupId, Name = "Member savings", Code = "2201", IsActive = true },
                new CoaLedger { Id = DividendPayableLedgerId, InstitutionId = InstitutionId, GroupId = liabilityGroupId, Name = "Dividend payable", Code = "2305", IsActive = true },
                new CoaLedger { Id = ShareCapitalLedgerId, InstitutionId = InstitutionId, GroupId = equityGroupId, Name = "Share capital", Code = "3001", IsActive = true },
                new CoaLedger { Id = RetainedEarningsLedgerId, InstitutionId = InstitutionId, GroupId = equityGroupId, Name = "Retained earnings", Code = "3101", IsActive = true });

            Db.Branches.AddRange(
                new Branch { Id = BranchId, InstitutionId = InstitutionId, Name = "Main", Code = "MAIN", Region = "Dar", IsDefault = true, IsActive = true },
                new Branch { Id = OtherBranchId, InstitutionId = InstitutionId, Name = "Other", Code = "OTHR", Region = "Arusha", IsActive = true });

            Db.Clients.AddRange(
                new Client { Id = ClientAId, InstitutionId = InstitutionId, BranchId = BranchId, FullName = "Member Alpha", Status = "ACTIVE", ReferenceNo = "M-A" },
                new Client { Id = ClientBId, InstitutionId = InstitutionId, BranchId = BranchId, FullName = "Member Beta", Status = "ACTIVE", ReferenceNo = "M-B" });

            Db.SavingsProducts.Add(new SavingsProduct
            {
                Id = SavingsProductId,
                InstitutionId = InstitutionId,
                Name = "Ordinary Savings",
                Type = "Savings",
                AccountName = "Member savings",
                GeneralLedgerCode = "2201"
            });
            Db.SavingsAccounts.Add(new SavingsAccount
            {
                Id = SavingsAccountAId,
                InstitutionId = InstitutionId,
                ClientId = ClientAId,
                ProductId = SavingsProductId,
                AccountNumber = "SAV-A-01",
                Status = "Active",
                BalanceMinorUnits = 500_000,
                BlockedAmountMinorUnits = 200_000
            });
            Db.SaveChanges();

            Transactions = new TransactionPostingService(
                Db, TimeProvider.System, new LoanInterestRecalculationService(Db), new CoaContractService(Db));
            Shares = new ShareAccountService(Db, Transactions, TimeProvider.System);
        }

        public async Task<ShareProduct> CreateProductAsync(long parValue = 10_000, long minUnits = 1, long maxUnits = 100, int lockInDays = 0)
        {
            var result = await Shares.CreateProductAsync(MakerScope, new ShareProductRequest(
                "Ordinary Shares", "Core member shares", parValue, minUnits, maxUnits, lockInDays,
                ShareCapitalLedgerId, DividendPayableLedgerId, RetainedEarningsLedgerId), CancellationToken.None);
            Assert.True(result.Success, result.Error);
            return Assert.IsType<ShareProduct>(result.Data);
        }

        public async Task<ShareAccount> OpenAccountAsync(Guid clientId, string number, Guid productId, Guid? branchId = null)
        {
            var result = await Shares.OpenAsync(MakerScope, new OpenShareAccountRequest(clientId, number, productId, branchId ?? BranchId), CancellationToken.None);
            Assert.True(result.Success, result.Error);
            return Assert.IsType<ShareAccount>(result.Data);
        }
    }

    [Fact]
    public async Task Purchase_requires_maker_checker_approval_and_posts_balanced_gl()
    {
        var fx = new TestFixture();
        var product = await fx.CreateProductAsync(parValue: 10_000, minUnits: 1, maxUnits: 50);
        var account = await fx.OpenAccountAsync(fx.ClientAId, "9532040001", product.Id);

        var purchase = await fx.Shares.RequestPurchaseAsync(fx.MakerScope, account.Id, new SharePurchaseRequest(
            Units: 10, AmountMinorUnits: 100_000, CashLedgerId: fx.CashLedgerId, ValueDate: "2026-12-15"), CancellationToken.None);
        Assert.True(purchase.Success, purchase.Error);
        var txId = Assert.IsType<Guid>(purchase.TransactionId);

        // Units remain 0 while pending checker approval.
        Assert.Equal(0, (await fx.Db.ShareAccounts.SingleAsync(a => a.Id == account.Id)).Units);

        // Self-approval is rejected.
        var selfApprove = await fx.Transactions.ApproveAsync(fx.MakerScope, txId, "Self", CancellationToken.None);
        Assert.Null(selfApprove.Transaction);
        Assert.Equal(403, selfApprove.StatusCode);

        // Independent checker approves -> units + GL updated atomically.
        var approved = await fx.Transactions.ApproveAsync(fx.CheckerScope, txId, "Verified cash deposit", CancellationToken.None);
        Assert.NotNull(approved.Transaction);
        Assert.Equal(TransactionStatus.Posted, approved.Transaction!.Status);

        var updated = await fx.Db.ShareAccounts.SingleAsync(a => a.Id == account.Id);
        Assert.Equal(10, updated.Units);
        Assert.Equal(100_000, updated.TotalPaidMinorUnits);

        var shareBalance = await fx.Db.LedgerBalances.SingleAsync(b => b.LedgerId == fx.ShareCapitalLedgerId);
        Assert.Equal(100_000, shareBalance.CreditMinorUnits - shareBalance.DebitMinorUnits);

        var recon = await new SavingsShareReconciliationService(fx.Db).GetAsync(fx.InstitutionId, CancellationToken.None);
        var shareItem = recon.Items.Single(i => i.ProductType == "Shares");
        Assert.True(shareItem.IsReconciled);
        Assert.Equal(0, shareItem.VarianceMinorUnits);
        Assert.Equal(100_000, shareItem.GlNetMinorUnits);
    }

    [Fact]
    public async Task Purchase_from_savings_enforces_blocked_balance()
    {
        var fx = new TestFixture();
        var product = await fx.CreateProductAsync(parValue: 10_000, minUnits: 1, maxUnits: 100);
        var account = await fx.OpenAccountAsync(fx.ClientAId, "9532040002", product.Id);

        // Available unblocked balance is 500_000 - 200_000 = 300_000. Requesting 400_000 must fail on posting.
        var tooLarge = await fx.Shares.RequestPurchaseAsync(fx.MakerScope, account.Id, new SharePurchaseRequest(
            Units: 40, AmountMinorUnits: 400_000, SavingsAccountId: fx.SavingsAccountAId, ValueDate: "2026-12-15"), CancellationToken.None);
        Assert.True(tooLarge.Success, tooLarge.Error);
        var blockedApproval = await fx.Transactions.ApproveAsync(fx.CheckerScope, tooLarge.TransactionId!.Value, "Check", CancellationToken.None);
        Assert.Null(blockedApproval.Transaction);
        Assert.Equal(409, blockedApproval.StatusCode);

        // Buying 25 units (250_000 <= 300_000) succeeds and debits savings atomically.
        var valid = await fx.Shares.RequestPurchaseAsync(fx.MakerScope, account.Id, new SharePurchaseRequest(
            Units: 25, AmountMinorUnits: 250_000, SavingsAccountId: fx.SavingsAccountAId, ValueDate: "2026-12-15"), CancellationToken.None);
        Assert.True(valid.Success, valid.Error);
        var approved = await fx.Transactions.ApproveAsync(fx.CheckerScope, valid.TransactionId!.Value, "Approved", CancellationToken.None);
        Assert.NotNull(approved.Transaction);

        Assert.Equal(250_000, (await fx.Db.SavingsAccounts.SingleAsync(s => s.Id == fx.SavingsAccountAId)).BalanceMinorUnits);
        Assert.Equal(25, (await fx.Db.ShareAccounts.SingleAsync(a => a.Id == account.Id)).Units);
    }

    [Fact]
    public async Task Redemption_enforces_lockin_and_loan_share_cover_and_posts_gl()
    {
        var fx = new TestFixture();
        var lockedProduct = await fx.CreateProductAsync(parValue: 10_000, minUnits: 1, maxUnits: 100, lockInDays: 30);
        var account = await fx.OpenAccountAsync(fx.ClientAId, "9532040003", lockedProduct.Id);
        var buy = await fx.Shares.RequestPurchaseAsync(fx.MakerScope, account.Id, new SharePurchaseRequest(
            Units: 20, AmountMinorUnits: 200_000, CashLedgerId: fx.CashLedgerId, ValueDate: "2026-12-15"), CancellationToken.None);
        Assert.NotNull((await fx.Transactions.ApproveAsync(fx.CheckerScope, buy.TransactionId!.Value, "OK", CancellationToken.None)).Transaction);

        // Lock-in blocks immediate redemption.
        var lockedRedeem = await fx.Shares.RequestRedemptionAsync(fx.MakerScope, account.Id, new ShareRedemptionRequest(
            Units: 5, AmountMinorUnits: 50_000, CashLedgerId: fx.CashLedgerId, ValueDate: "2026-12-16"), CancellationToken.None);
        Assert.False(lockedRedeem.Success);
        Assert.Contains("lock-in", lockedRedeem.Error!, StringComparison.OrdinalIgnoreCase);

        // Unlock product and add an active loan requiring 150_000 share cover (300_000 / 2).
        var savedProduct = await fx.Db.ShareProducts.SingleAsync(p => p.Id == lockedProduct.Id);
        savedProduct.LockInDays = 0;
        fx.Db.LoanAccounts.Add(new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = fx.InstitutionId,
            BranchId = fx.BranchId,
            ClientId = fx.ClientAId,
            AccountNumber = "LN-COVER-1",
            Status = "ACTIVE",
            DisbursedPrincipalMinorUnits = 300_000,
            RepaidPrincipalMinorUnits = 0,
            MultiplierOnShares = 2
        });
        await fx.Db.SaveChangesAsync();

        // Redeeming 10 units leaves 100_000 < 150_000 -> blocked.
        var breach = await fx.Shares.RequestRedemptionAsync(fx.MakerScope, account.Id, new ShareRedemptionRequest(
            Units: 10, AmountMinorUnits: 100_000, CashLedgerId: fx.CashLedgerId, ValueDate: "2026-12-16"), CancellationToken.None);
        Assert.False(breach.Success);
        Assert.Contains("share cover", breach.Error!, StringComparison.OrdinalIgnoreCase);

        // Redeeming 5 units leaves 150_000 >= 150_000 -> succeeds.
        var ok = await fx.Shares.RequestRedemptionAsync(fx.MakerScope, account.Id, new ShareRedemptionRequest(
            Units: 5, AmountMinorUnits: 50_000, CashLedgerId: fx.CashLedgerId, ValueDate: "2026-12-16"), CancellationToken.None);
        Assert.True(ok.Success, ok.Error);
        var approved = await fx.Transactions.ApproveAsync(fx.CheckerScope, ok.TransactionId!.Value, "OK", CancellationToken.None);
        Assert.NotNull(approved.Transaction);

        var finalAccount = await fx.Db.ShareAccounts.SingleAsync(a => a.Id == account.Id);
        Assert.Equal(15, finalAccount.Units);
        Assert.Equal(150_000, finalAccount.TotalPaidMinorUnits);
    }

    [Fact]
    public async Task Transfer_moves_units_atomically_and_keeps_reconciliation_zero_variance()
    {
        var fx = new TestFixture();
        var product = await fx.CreateProductAsync(parValue: 10_000, minUnits: 1, maxUnits: 100);
        var source = await fx.OpenAccountAsync(fx.ClientAId, "9532040004", product.Id);
        var target = await fx.OpenAccountAsync(fx.ClientBId, "9532040005", product.Id);

        var buy = await fx.Shares.RequestPurchaseAsync(fx.MakerScope, source.Id, new SharePurchaseRequest(
            Units: 20, AmountMinorUnits: 200_000, CashLedgerId: fx.CashLedgerId, ValueDate: "2026-12-15"), CancellationToken.None);
        Assert.NotNull((await fx.Transactions.ApproveAsync(fx.CheckerScope, buy.TransactionId!.Value, "OK", CancellationToken.None)).Transaction);

        var transfer = await fx.Shares.TransferAsync(fx.BranchOnlyMakerScope, source.Id, new ShareTransferRequest(target.Id, 8, "XFER-001"), CancellationToken.None);
        Assert.True(transfer.Success, transfer.Error);
        var transferTxId = Assert.IsType<Guid>(transfer.TransactionId);

        // Units remain unchanged until independent checker approval.
        Assert.Equal(20, (await fx.Db.ShareAccounts.SingleAsync(a => a.Id == source.Id)).Units);
        Assert.Equal(0, (await fx.Db.ShareAccounts.SingleAsync(a => a.Id == target.Id)).Units);

        // Self-approval is rejected.
        var selfApprove = await fx.Transactions.ApproveAsync(fx.MakerScope, transferTxId, "Self", CancellationToken.None);
        Assert.Null(selfApprove.Transaction);
        Assert.Equal(403, selfApprove.StatusCode);

        // Checker approves -> units move atomically.
        var approvedTransfer = await fx.Transactions.ApproveAsync(fx.CheckerScope, transferTxId, "Verified transfer", CancellationToken.None);
        Assert.NotNull(approvedTransfer.Transaction);
        Assert.Equal(TransactionStatus.Posted, approvedTransfer.Transaction!.Status);

        Assert.Equal(12, (await fx.Db.ShareAccounts.SingleAsync(a => a.Id == source.Id)).Units);
        Assert.Equal(8, (await fx.Db.ShareAccounts.SingleAsync(a => a.Id == target.Id)).Units);
        Assert.Equal(120_000, (await fx.Db.ShareAccounts.SingleAsync(a => a.Id == source.Id)).TotalPaidMinorUnits);
        Assert.Equal(80_000, (await fx.Db.ShareAccounts.SingleAsync(a => a.Id == target.Id)).TotalPaidMinorUnits);

        var recon = await new SavingsShareReconciliationService(fx.Db).GetAsync(fx.InstitutionId, CancellationToken.None);
        var shareItem = recon.Items.Single(i => i.ProductType == "Shares");
        Assert.True(shareItem.IsReconciled);
        Assert.Equal(0, shareItem.VarianceMinorUnits);
    }

    [Fact]
    public async Task Dividend_declaration_approval_payout_updates_gl_and_msp02_report()
    {
        var fx = new TestFixture();
        var product = await fx.CreateProductAsync(parValue: 10_000, minUnits: 1, maxUnits: 100);
        var accountA = await fx.OpenAccountAsync(fx.ClientAId, "9532040006", product.Id);
        var accountB = await fx.OpenAccountAsync(fx.ClientBId, "9532040007", product.Id);
        // Backdate accounts so cutoff covers them.
        var dbA = await fx.Db.ShareAccounts.SingleAsync(a => a.Id == accountA.Id);
        var dbB = await fx.Db.ShareAccounts.SingleAsync(a => a.Id == accountB.Id);
        dbA.CreatedAt = new DateTimeOffset(2026, 1, 10, 0, 0, 0, TimeSpan.Zero);
        dbB.CreatedAt = new DateTimeOffset(2026, 1, 10, 0, 0, 0, TimeSpan.Zero);
        await fx.Db.SaveChangesAsync();

        var buyA = await fx.Shares.RequestPurchaseAsync(fx.MakerScope, accountA.Id, new SharePurchaseRequest(
            Units: 10, AmountMinorUnits: 100_000, CashLedgerId: fx.CashLedgerId, ValueDate: "2026-11-01"), CancellationToken.None);
        var buyB = await fx.Shares.RequestPurchaseAsync(fx.MakerScope, accountB.Id, new SharePurchaseRequest(
            Units: 20, AmountMinorUnits: 200_000, CashLedgerId: fx.CashLedgerId, ValueDate: "2026-11-01"), CancellationToken.None);
        Assert.NotNull((await fx.Transactions.ApproveAsync(fx.CheckerScope, buyA.TransactionId!.Value, "OK", CancellationToken.None)).Transaction);
        Assert.NotNull((await fx.Transactions.ApproveAsync(fx.CheckerScope, buyB.TransactionId!.Value, "OK", CancellationToken.None)).Transaction);

        // Declare 10% dividend -> total 30_000 (10_000 for A, 20_000 for B).
        var declared = await fx.Shares.DeclareDividendAsync(fx.MakerScope, new ShareDividendDeclarationRequest(
            product.Id, "FY2026", new DateOnly(2026, 12, 1), 10m, ValueDate: "2026-12-01"), CancellationToken.None);
        Assert.True(declared.Success, declared.Error);
        var declTxId = Assert.IsType<Guid>(declared.TransactionId);

        // Approve declaration -> DR Retained Earnings / CR Dividend Payable.
        Assert.NotNull((await fx.Transactions.ApproveAsync(fx.CheckerScope, declTxId, "AGM approved", CancellationToken.None)).Transaction);
        var divPayableBal = await fx.Db.LedgerBalances.SingleAsync(b => b.LedgerId == fx.DividendPayableLedgerId);
        Assert.Equal(30_000, divPayableBal.CreditMinorUnits - divPayableBal.DebitMinorUnits);

        var declaration = await fx.Db.ShareDividendDeclarations.SingleAsync(d => d.ShareProductId == product.Id);
        Assert.Equal("APPROVED", declaration.Status);
        var payouts = await fx.Db.ShareDividendPayouts.Where(p => p.DeclarationId == declaration.Id).ToListAsync();
        Assert.Equal(2, payouts.Count);

        var payoutA = payouts.Single(p => p.ShareAccountId == accountA.Id);
        var payoutB = payouts.Single(p => p.ShareAccountId == accountB.Id);

        // Pay A in November (previous month) to savings, B in December (MTD) in cash.
        var payA = await fx.Shares.RequestDividendPayoutAsync(fx.MakerScope, declaration.Id, payoutA.Id,
            new ShareDividendPayoutRequest(SavingsAccountId: fx.SavingsAccountAId, ValueDate: "2026-11-25"), CancellationToken.None);
        var payB = await fx.Shares.RequestDividendPayoutAsync(fx.MakerScope, declaration.Id, payoutB.Id,
            new ShareDividendPayoutRequest(CashLedgerId: fx.CashLedgerId, ValueDate: "2026-12-20"), CancellationToken.None);
        Assert.True(payA.Success, payA.Error);
        Assert.True(payB.Success, payB.Error);
        Assert.NotNull((await fx.Transactions.ApproveAsync(fx.CheckerScope, payA.TransactionId!.Value, "Paid A", CancellationToken.None)).Transaction);
        Assert.NotNull((await fx.Transactions.ApproveAsync(fx.CheckerScope, payB.TransactionId!.Value, "Paid B", CancellationToken.None)).Transaction);

        // Declaration is now fully PAID and Dividend Payable clears to 0.
        Assert.Equal("PAID", (await fx.Db.ShareDividendDeclarations.SingleAsync(d => d.Id == declaration.Id)).Status);
        divPayableBal = await fx.Db.LedgerBalances.SingleAsync(b => b.LedgerId == fx.DividendPayableLedgerId);
        Assert.Equal(0, divPayableBal.CreditMinorUnits - divPayableBal.DebitMinorUnits);
        Assert.Equal(510_000, (await fx.Db.SavingsAccounts.SingleAsync(s => s.Id == fx.SavingsAccountAId)).BalanceMinorUnits);

        // MSP02 reports exact MTD (20_000) and previous month (10_000) dividends!
        var msp02 = await new Msp02ReportService(fx.Db).GetAsync(fx.InstitutionId, new DateOnly(2026, 12, 31), CancellationToken.None);
        var divLine = msp02.Lines.Single(l => l.ItemName == "Dividend Paid on Shares*");
        Assert.Equal(20_000, divLine.MonthToDateMinorUnits);
        Assert.Equal(10_000, divLine.PreviousMonthMinorUnits);
    }

    [Fact]
    public async Task Open_account_rejects_out_of_branch_member()
    {
        var fx = new TestFixture();
        var product = await fx.CreateProductAsync();
        var otherClientId = Guid.NewGuid();
        fx.Db.Clients.Add(new Client { Id = otherClientId, InstitutionId = fx.InstitutionId, BranchId = fx.OtherBranchId, FullName = "Remote Member", Status = "ACTIVE", ReferenceNo = "M-R" });
        await fx.Db.SaveChangesAsync();

        var result = await fx.Shares.OpenAsync(fx.BranchOnlyMakerScope, new OpenShareAccountRequest(otherClientId, "SHR-REM-01", product.Id, fx.OtherBranchId), CancellationToken.None);
        Assert.False(result.Success);
        Assert.Equal(403, result.StatusCode);
    }
}
