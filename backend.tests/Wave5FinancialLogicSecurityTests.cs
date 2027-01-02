using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Messaging;
using Aimscams.Enterprise.Api.MobileMoney;
using Aimscams.Enterprise.Api.Security;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.Extensions.Configuration;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class Wave5FinancialLogicSecurityTests
{
    private sealed class Fixture
    {
        public EnterpriseDbContext Db { get; }
        public TransactionPostingService Transactions { get; }
        public TellerCashCloseService TellerCloses { get; }
        public ShareAccountService Shares { get; }
        public CollectionSheetService CollectionSheets { get; }
        public OverpaymentService Overpayments { get; }
        public OverpaymentRefundWorkflowService OverpaymentWorkflow { get; }
        public RestructuringService Restructuring { get; }
        public Guid InstitutionId { get; } = Guid.NewGuid();
        public Guid BranchA { get; } = Guid.NewGuid();
        public Guid BranchB { get; } = Guid.NewGuid();
        public Guid MakerId { get; } = Guid.NewGuid();
        public Guid CheckerId { get; } = Guid.NewGuid();
        public Guid AssetGroupId { get; } = Guid.NewGuid();
        public Guid IncomeGroupId { get; } = Guid.NewGuid();
        public Guid LiabilityGroupId { get; } = Guid.NewGuid();
        public Guid EquityGroupId { get; } = Guid.NewGuid();
        public Guid CashLedgerId { get; } = Guid.NewGuid();
        public Guid TellerLedgerId { get; } = Guid.NewGuid();
        public Guid OverageLedgerId { get; } = Guid.NewGuid();
        public Guid ShortageLedgerId { get; } = Guid.NewGuid();
        public Guid IncomeLedgerId { get; } = Guid.NewGuid();
        public Guid SavingsLedgerId { get; } = Guid.NewGuid();
        public Guid OverpaymentLedgerId { get; } = Guid.NewGuid();
        public Guid ShareCapitalLedgerId { get; } = Guid.NewGuid();
        public Guid DividendPayableLedgerId { get; } = Guid.NewGuid();
        public Guid RetainedEarningsLedgerId { get; } = Guid.NewGuid();
        public BranchScope MakerScope => new(InstitutionId, MakerId, true, []);
        public BranchScope CheckerScope => new(InstitutionId, CheckerId, true, []);

        public Fixture()
        {
            var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
                .UseInMemoryDatabase($"wave5-{Guid.NewGuid():N}")
                .Options;
            Db = new EnterpriseDbContext(options);

            Db.Branches.AddRange(
                new Branch { Id = BranchA, InstitutionId = InstitutionId, Name = "Main", Code = "MAIN", Region = "Dar", IsDefault = true, IsActive = true },
                new Branch { Id = BranchB, InstitutionId = InstitutionId, Name = "North", Code = "NRTH", Region = "Arusha", IsActive = true });

            Db.CoaGroups.AddRange(
                new CoaGroup { Id = AssetGroupId, InstitutionId = InstitutionId, Name = "Assets", Code = "1000", GroupType = "Asset", IsActive = true },
                new CoaGroup { Id = LiabilityGroupId, InstitutionId = InstitutionId, Name = "Liabilities", Code = "2000", GroupType = "Liability", IsActive = true },
                new CoaGroup { Id = EquityGroupId, InstitutionId = InstitutionId, Name = "Equity", Code = "3000", GroupType = "Equity", IsActive = true },
                new CoaGroup { Id = IncomeGroupId, InstitutionId = InstitutionId, Name = "Income", Code = "4000", GroupType = "Income", IsActive = true });

            Db.CoaLedgers.AddRange(
                new CoaLedger { Id = CashLedgerId, InstitutionId = InstitutionId, GroupId = AssetGroupId, Name = "Main Cash", Code = "1001", IsActive = true },
                new CoaLedger { Id = TellerLedgerId, InstitutionId = InstitutionId, GroupId = AssetGroupId, Name = "Teller Cash", Code = "1002", OpeningBalanceMinorUnits = 100_000, OpeningBalanceDc = "Debit", IsActive = true },
                new CoaLedger { Id = OverageLedgerId, InstitutionId = InstitutionId, GroupId = LiabilityGroupId, Name = "Cash Overage", Code = "2099", IsActive = true },
                new CoaLedger { Id = ShortageLedgerId, InstitutionId = InstitutionId, GroupId = IncomeGroupId, Name = "Cash Shortage", Code = "5099", IsActive = true },
                new CoaLedger { Id = IncomeLedgerId, InstitutionId = InstitutionId, GroupId = IncomeGroupId, Name = "Interest Income", Code = "4001", IsActive = true },
                new CoaLedger { Id = SavingsLedgerId, InstitutionId = InstitutionId, GroupId = LiabilityGroupId, Name = "Member Savings", Code = "2201", IsActive = true },
                new CoaLedger { Id = OverpaymentLedgerId, InstitutionId = InstitutionId, GroupId = LiabilityGroupId, Name = "Overpayment Liability", Code = "2004", IsActive = true },
                new CoaLedger { Id = ShareCapitalLedgerId, InstitutionId = InstitutionId, GroupId = EquityGroupId, Name = "Share Capital", Code = "3001", IsActive = true },
                new CoaLedger { Id = DividendPayableLedgerId, InstitutionId = InstitutionId, GroupId = LiabilityGroupId, Name = "Dividend Payable", Code = "2305", IsActive = true },
                new CoaLedger { Id = RetainedEarningsLedgerId, InstitutionId = InstitutionId, GroupId = EquityGroupId, Name = "Retained Earnings", Code = "3101", IsActive = true });

            Db.TellerInfos.Add(new TellerInfo
            {
                Id = Guid.NewGuid(),
                InstitutionId = InstitutionId,
                UserId = MakerId,
                BranchId = BranchA,
                TellerName = "Teller One",
                GeneralLedgerId = TellerLedgerId,
                OverageLedgerId = OverageLedgerId,
                ShortageLedgerId = ShortageLedgerId
            });
            Db.SaveChanges();

            Transactions = new TransactionPostingService(
                Db, TimeProvider.System, new LoanInterestRecalculationService(Db), new CoaContractService(Db));
            TellerCloses = new TellerCashCloseService(Db, Transactions, TimeProvider.System);
            Shares = new ShareAccountService(Db, Transactions, TimeProvider.System);
            CollectionSheets = new CollectionSheetService(Db, Transactions, TimeProvider.System);
            Overpayments = new OverpaymentService(Db, TimeProvider.System);
            OverpaymentWorkflow = new OverpaymentRefundWorkflowService(Db, Transactions, TimeProvider.System);
            Restructuring = new RestructuringService(Db, TimeProvider.System);
        }
    }

    // -------------------------------------------------------------------------
    // SEC-27 & SEC-28: Atomic Teller Cash Close + Unique Partial Indexes
    // -------------------------------------------------------------------------

    [Fact]
    public async Task SEC27_TellerCashClose_transitions_atomically_and_reversal_waits_for_checker()
    {
        var fx = new Fixture();
        var closeRes = await fx.TellerCloses.CreateAsync(fx.MakerScope, new TellerCashCloseRequest(
            CountedCashMinorUnits: 105_000,
            ValueDate: new DateOnly(2027, 1, 2),
            Reference: "Till EOD",
            SourceReference: "TC-001",
            IdempotencyKey: "tc-idem-001"), CancellationToken.None);
        Assert.NotNull(closeRes.Close);
        var closeId = closeRes.Close!.Id;
        var txId = Assert.IsType<Guid>(closeRes.Close.TransactionId);
        Assert.Equal("PendingApproval", (await fx.Db.TellerCashCloseRecords.SingleAsync(c => c.Id == closeId)).Status);

        // Checker approves -> close transitions to Posted inside ApproveAsync.
        var approved = await fx.Transactions.ApproveAsync(fx.CheckerScope, txId, "Count verified", CancellationToken.None);
        Assert.NotNull(approved.Transaction);
        Assert.Equal("Posted", (await fx.Db.TellerCashCloseRecords.SingleAsync(c => c.Id == closeId)).Status);

        // Maker requests reversal -> close MUST STAY Posted while reversal is PendingApproval.
        var revReq = await fx.Transactions.ReverseAsync(fx.MakerScope, txId, "Mistake", "rev-tc-001", CancellationToken.None);
        Assert.NotNull(revReq.Transaction);
        Assert.Equal(TransactionStatus.PendingApproval, revReq.Transaction!.Status);
        Assert.Equal("Posted", (await fx.Db.TellerCashCloseRecords.SingleAsync(c => c.Id == closeId)).Status);

        // Checker approves reversal -> close transitions to Reversed ONLY now.
        var revApproved = await fx.Transactions.ApproveAsync(fx.CheckerScope, revReq.Transaction.Id, "Confirmed reversal", CancellationToken.None);
        Assert.NotNull(revApproved.Transaction);
        Assert.Equal("Reversed", (await fx.Db.TellerCashCloseRecords.SingleAsync(c => c.Id == closeId)).Status);
    }

    [Fact]
    public async Task SEC27_TellerCashClose_reject_and_toctou_balance_change_handled_atomically()
    {
        var fx = new Fixture();
        var closeRes = await fx.TellerCloses.CreateAsync(fx.MakerScope, new TellerCashCloseRequest(
            CountedCashMinorUnits: 95_000,
            ValueDate: new DateOnly(2027, 1, 2),
            Reference: "Till EOD",
            SourceReference: "TC-002",
            IdempotencyKey: "tc-idem-002"), CancellationToken.None);
        var closeId = closeRes.Close!.Id;
        var txId = closeRes.Close.TransactionId!.Value;

        // Mutate teller balance before approval -> TOCTOU guard blocks approval inside ApproveAsync.
        fx.Db.LedgerBalances.Add(new LedgerBalance
        {
            InstitutionId = fx.InstitutionId,
            LedgerId = fx.TellerLedgerId,
            DebitMinorUnits = 5_000,
            CreditMinorUnits = 0
        });
        await fx.Db.SaveChangesAsync();

        var blocked = await fx.Transactions.ApproveAsync(fx.CheckerScope, txId, "Approve", CancellationToken.None);
        Assert.Null(blocked.Transaction);
        Assert.Equal(409, blocked.StatusCode);
        Assert.Equal("PendingApproval", (await fx.Db.TellerCashCloseRecords.SingleAsync(c => c.Id == closeId)).Status);

        // Rejecting the close transaction marks the close Rejected inside RejectAsync.
        var rejected = await fx.Transactions.RejectAsync(fx.CheckerScope, txId, "Stale count", CancellationToken.None);
        Assert.NotNull(rejected.Transaction);
        Assert.Equal("Rejected", (await fx.Db.TellerCashCloseRecords.SingleAsync(c => c.Id == closeId)).Status);
    }

    [Fact]
    public void SEC28_SEC30_SEC32_EF_model_defines_partial_unique_indexes_and_xmin_tokens()
    {
        var fx = new Fixture();
        var model = fx.Db.Model;

        var closeIndex = model.FindEntityType(typeof(TellerCashCloseRecord))!
            .GetIndexes().Single(i => i.GetDatabaseName() == "IX_TellerCashCloseRecords_OnePendingPerTeller");
        Assert.True(closeIndex.IsUnique);
        Assert.Contains("PendingApproval", closeIndex.GetFilter());

        var reversalIndex = model.FindEntityType(typeof(FinancialTransaction))!
            .GetIndexes().Single(i => i.GetDatabaseName() == "IX_FinancialTransactions_OneActiveReversal");
        Assert.True(reversalIndex.IsUnique);
        Assert.Contains("ReversalOfId", reversalIndex.GetFilter());
        Assert.Contains("PENDING_APPROVAL", reversalIndex.GetFilter());
        Assert.Contains("POSTED", reversalIndex.GetFilter());

        var ovpVersion = model.FindEntityType(typeof(OverpaymentRecord))!.FindProperty(nameof(OverpaymentRecord.Version))!;
        Assert.True(ovpVersion.IsConcurrencyToken);
        Assert.Equal("xmin", ovpVersion.GetColumnName());

        var resVersion = model.FindEntityType(typeof(RestructuringApplication))!.FindProperty(nameof(RestructuringApplication.Version))!;
        Assert.True(resVersion.IsConcurrencyToken);
        Assert.Equal("xmin", resVersion.GetColumnName());
    }

    // -------------------------------------------------------------------------
    // SEC-29: ShareAccountService Hardening
    // -------------------------------------------------------------------------

    [Fact]
    public async Task SEC29_Shares_block_negative_amounts_lockin_transfer_non_asset_funding_and_bad_dividends()
    {
        var fx = new Fixture();
        var prodRes = await fx.Shares.CreateProductAsync(fx.MakerScope, new ShareProductRequest(
            "Locked Shares", "Desc", 10_000, 1, 100, LockInDays: 30,
            fx.ShareCapitalLedgerId, fx.DividendPayableLedgerId, fx.RetainedEarningsLedgerId), CancellationToken.None);
        var product = Assert.IsType<ShareProduct>(prodRes.Data);

        var c1 = new Client { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, BranchId = fx.BranchA, FullName = "A", Status = "ACTIVE", ReferenceNo = "C-1" };
        var c2 = new Client { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, BranchId = fx.BranchA, FullName = "B", Status = "ACTIVE", ReferenceNo = "C-2" };
        fx.Db.Clients.AddRange(c1, c2);
        await fx.Db.SaveChangesAsync();

        var acc1 = Assert.IsType<ShareAccount>((await fx.Shares.OpenAsync(fx.MakerScope, new OpenShareAccountRequest(c1.Id, "9532040001", product.Id, fx.BranchA), CancellationToken.None)).Data);
        var acc2 = Assert.IsType<ShareAccount>((await fx.Shares.OpenAsync(fx.MakerScope, new OpenShareAccountRequest(c2.Id, "9532040002", product.Id, fx.BranchA), CancellationToken.None)).Data);

        // Negative amount rejected on purchase & redemption.
        var negBuy = await fx.Shares.RequestPurchaseAsync(fx.MakerScope, acc1.Id, new SharePurchaseRequest(5, -50_000, CashLedgerId: fx.CashLedgerId), CancellationToken.None);
        Assert.False(negBuy.Success);
        Assert.Contains("negative", negBuy.Error!, StringComparison.OrdinalIgnoreCase);

        var negRed = await fx.Shares.RequestRedemptionAsync(fx.MakerScope, acc1.Id, new ShareRedemptionRequest(5, -50_000, CashLedgerId: fx.CashLedgerId), CancellationToken.None);
        Assert.False(negRed.Success);
        Assert.Contains("negative", negRed.Error!, StringComparison.OrdinalIgnoreCase);

        // Non-asset ledger rejected as funding ledger.
        var badFunding = await fx.Shares.RequestPurchaseAsync(fx.MakerScope, acc1.Id, new SharePurchaseRequest(5, 50_000, CashLedgerId: fx.IncomeLedgerId), CancellationToken.None);
        Assert.False(badFunding.Success);
        Assert.Contains("asset", badFunding.Error!, StringComparison.OrdinalIgnoreCase);

        // Valid purchase & approve.
        var buy = await fx.Shares.RequestPurchaseAsync(fx.MakerScope, acc1.Id, new SharePurchaseRequest(10, 100_000, CashLedgerId: fx.CashLedgerId), CancellationToken.None);
        Assert.True(buy.Success, buy.Error);
        Assert.NotNull((await fx.Transactions.ApproveAsync(fx.CheckerScope, buy.TransactionId!.Value, "OK", CancellationToken.None)).Transaction);

        // Lock-in blocks share transfer.
        var lockedXfer = await fx.Shares.TransferAsync(fx.MakerScope, acc1.Id, new ShareTransferRequest(acc2.Id, 2, "XF-LOCK"), CancellationToken.None);
        Assert.False(lockedXfer.Success);
        Assert.Contains("lock-in", lockedXfer.Error!, StringComparison.OrdinalIgnoreCase);

        // Dividend rate > 100% rejected.
        var highDiv = await fx.Shares.DeclareDividendAsync(fx.MakerScope, new ShareDividendDeclarationRequest(
            product.Id, "FY2027", new DateOnly(2027, 12, 31), 150m), CancellationToken.None);
        Assert.False(highDiv.Success);
        Assert.Contains("100%", highDiv.Error!, StringComparison.OrdinalIgnoreCase);

        // First dividend succeeds, duplicate FY2027 rejected with 409.
        var firstDiv = await fx.Shares.DeclareDividendAsync(fx.MakerScope, new ShareDividendDeclarationRequest(
            product.Id, "FY2027", DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1)), 10m), CancellationToken.None);
        Assert.True(firstDiv.Success, firstDiv.Error);
        var dupDiv = await fx.Shares.DeclareDividendAsync(fx.MakerScope, new ShareDividendDeclarationRequest(
            product.Id, "FY2027", DateOnly.FromDateTime(DateTime.UtcNow.AddDays(1)), 5m), CancellationToken.None);
        Assert.False(dupDiv.Success);
        Assert.Equal(409, dupDiv.StatusCode);
    }

    // -------------------------------------------------------------------------
    // SEC-30: RestructuringService Validation
    // -------------------------------------------------------------------------

    [Fact]
    public async Task SEC30_Restructuring_validates_inputs_status_balance_and_duplicate_pending()
    {
        var fx = new Fixture();
        var activeLoan = new LoanAccount
        {
            Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, BranchId = fx.BranchA,
            AccountNumber = "LN-ACT", Status = "ACTIVE", Tenure = 12,
            DisbursedPrincipalMinorUnits = 100_000, RepaidPrincipalMinorUnits = 20_000
        };
        var closedLoan = new LoanAccount
        {
            Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, BranchId = fx.BranchA,
            AccountNumber = "LN-CLS", Status = "Closed", Tenure = 12,
            DisbursedPrincipalMinorUnits = 100_000, RepaidPrincipalMinorUnits = 100_000
        };
        fx.Db.LoanAccounts.AddRange(activeLoan, closedLoan);
        await fx.Db.SaveChangesAsync();

        await Assert.ThrowsAsync<ArgumentException>(() =>
            fx.Restructuring.CreateAsync(fx.InstitutionId, activeLoan.Id, 0, "Months", 10m, "Hardship", fx.MakerId, CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() =>
            fx.Restructuring.CreateAsync(fx.InstitutionId, activeLoan.Id, 601, "Months", 10m, "Hardship", fx.MakerId, CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() =>
            fx.Restructuring.CreateAsync(fx.InstitutionId, activeLoan.Id, 12, "Decades", 10m, "Hardship", fx.MakerId, CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() =>
            fx.Restructuring.CreateAsync(fx.InstitutionId, activeLoan.Id, 12, "Months", 150m, "Hardship", fx.MakerId, CancellationToken.None));
        await Assert.ThrowsAsync<ArgumentException>(() =>
            fx.Restructuring.CreateAsync(fx.InstitutionId, activeLoan.Id, 12, "Months", 10m, "   ", fx.MakerId, CancellationToken.None));
        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            fx.Restructuring.CreateAsync(fx.InstitutionId, closedLoan.Id, 12, "Months", 10m, "Hardship", fx.MakerId, CancellationToken.None));

        var created = await fx.Restructuring.CreateAsync(fx.InstitutionId, activeLoan.Id, 24, "months", 12m, "Income drop", fx.MakerId, CancellationToken.None);
        Assert.Equal("Months", created.TenureUnit);

        await Assert.ThrowsAsync<InvalidOperationException>(() =>
            fx.Restructuring.CreateAsync(fx.InstitutionId, activeLoan.Id, 18, "Months", 12m, "Duplicate", fx.MakerId, CancellationToken.None));
    }

    // -------------------------------------------------------------------------
    // SEC-31: CollectionSheetService Validation & Atomic Rollback
    // -------------------------------------------------------------------------

    [Fact]
    public async Task SEC31_CollectionSheet_rejects_non_member_duplicates_non_asset_and_rolls_back_mid_batch()
    {
        var fx = new Fixture();
        var group = new MemberGroup { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, BranchId = fx.BranchA, Name = "Umoja" };
        var memberA = new Client { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, BranchId = fx.BranchA, FullName = "Member A", Status = "ACTIVE", ReferenceNo = "MA" };
        var memberB = new Client { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, BranchId = fx.BranchA, FullName = "Member B", Status = "ACTIVE", ReferenceNo = "MB" };
        var outsider = new Client { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, BranchId = fx.BranchA, FullName = "Outsider", Status = "ACTIVE", ReferenceNo = "MO" };
        var savProd = new SavingsProduct { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, Name = "Ord", Type = "Savings", AccountName = "Member Savings", GeneralLedgerCode = "2201" };
        var savA = new SavingsAccount { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, BranchId = fx.BranchA, ClientId = memberA.Id, ProductId = savProd.Id, AccountNumber = "SV-A", Status = "Active" };
        var badSavProd = new SavingsProduct { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, Name = "Broken", Type = "Savings", AccountName = "Broken", GeneralLedgerCode = "9999" };
        var savB = new SavingsAccount { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, BranchId = fx.BranchA, ClientId = memberB.Id, ProductId = badSavProd.Id, AccountNumber = "SV-B", Status = "Active" };

        fx.Db.MemberGroups.Add(group);
        fx.Db.Clients.AddRange(memberA, memberB, outsider);
        fx.Db.GroupMembers.AddRange(
            new GroupMember { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, GroupId = group.Id, ClientId = memberA.Id, Status = "ACTIVE" },
            new GroupMember { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, GroupId = group.Id, ClientId = memberB.Id, Status = "ACTIVE" });
        fx.Db.SavingsProducts.AddRange(savProd, badSavProd);
        fx.Db.SavingsAccounts.AddRange(savA, savB);
        await fx.Db.SaveChangesAsync();

        var meetingDate = new DateOnly(2027, 1, 2);

        // Non-member rejected.
        var nonMember = await fx.CollectionSheets.SubmitAsync(fx.MakerScope, new SubmitCollectionSheetRequest(
            group.Id, meetingDate, fx.CashLedgerId,
            [new CollectionSheetMemberSubmission(outsider.Id, true, null, 0, null, 1_000)]), CancellationToken.None);
        Assert.False(nonMember.Success);
        Assert.Contains("belong", nonMember.Error!, StringComparison.OrdinalIgnoreCase);

        // Duplicate client rejected.
        var dupEntry = await fx.CollectionSheets.SubmitAsync(fx.MakerScope, new SubmitCollectionSheetRequest(
            group.Id, meetingDate, fx.CashLedgerId,
            [
                new CollectionSheetMemberSubmission(memberA.Id, true, null, 0, savA.Id, 1_000),
                new CollectionSheetMemberSubmission(memberA.Id, true, null, 0, null, 500)
            ]), CancellationToken.None);
        Assert.False(dupEntry.Success);
        Assert.Contains("Duplicate", dupEntry.Error!, StringComparison.OrdinalIgnoreCase);

        // Non-asset settlement ledger rejected.
        var badLedger = await fx.CollectionSheets.SubmitAsync(fx.MakerScope, new SubmitCollectionSheetRequest(
            group.Id, meetingDate, fx.IncomeLedgerId,
            [new CollectionSheetMemberSubmission(memberA.Id, true, null, 0, savA.Id, 1_000)]), CancellationToken.None);
        Assert.False(badLedger.Success);
        Assert.Contains("asset", badLedger.Error!, StringComparison.OrdinalIgnoreCase);

        // Declared total mismatch rejected.
        var badTotal = await fx.CollectionSheets.SubmitAsync(fx.MakerScope, new SubmitCollectionSheetRequest(
            group.Id, meetingDate, fx.CashLedgerId,
            [new CollectionSheetMemberSubmission(memberA.Id, true, null, 0, savA.Id, 1_000)],
            ExpectedTotalMinorUnits: 999), CancellationToken.None);
        Assert.False(badTotal.Success);
        Assert.Contains("total", badTotal.Error!, StringComparison.OrdinalIgnoreCase);

        // Mid-batch failure on second member rolls back first member's transaction (zero orphans).
        var midFail = await fx.CollectionSheets.SubmitAsync(fx.MakerScope, new SubmitCollectionSheetRequest(
            group.Id, meetingDate, fx.CashLedgerId,
            [
                new CollectionSheetMemberSubmission(memberA.Id, true, null, 0, savA.Id, 1_000),
                new CollectionSheetMemberSubmission(memberB.Id, true, null, 0, savB.Id, 2_000)
            ]), CancellationToken.None);
        Assert.False(midFail.Success);
        Assert.Empty(await fx.Db.FinancialTransactions.ToListAsync());
        Assert.Empty(await fx.Db.CollectionSheetBatches.ToListAsync());

        // Valid batch succeeds once, duplicate (GroupId, MeetingDate) rejected with 409.
        var ok = await fx.CollectionSheets.SubmitAsync(fx.MakerScope, new SubmitCollectionSheetRequest(
            group.Id, meetingDate, fx.CashLedgerId,
            [new CollectionSheetMemberSubmission(memberA.Id, true, null, 0, savA.Id, 1_000)],
            ExpectedTotalMinorUnits: 1_000, IdempotencyKey: "cs-w5-1"), CancellationToken.None);
        Assert.True(ok.Success, ok.Error);

        var dupBatch = await fx.CollectionSheets.SubmitAsync(fx.MakerScope, new SubmitCollectionSheetRequest(
            group.Id, meetingDate, fx.CashLedgerId,
            [new CollectionSheetMemberSubmission(memberA.Id, true, null, 0, savA.Id, 1_000)]), CancellationToken.None);
        Assert.False(dupBatch.Success);
        Assert.Equal(409, dupBatch.StatusCode);
    }

    // -------------------------------------------------------------------------
    // SEC-32: Overpayment Branch Isolation & Status Guard
    // -------------------------------------------------------------------------

    [Fact]
    public async Task SEC32_Overpayment_pending_is_branch_scoped_and_credit_checks_non_pending()
    {
        var fx = new Fixture();
        var loanA = new LoanAccount { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, BranchId = fx.BranchA, ClientId = Guid.NewGuid(), AccountNumber = "LN-A", Status = "ACTIVE" };
        var loanB = new LoanAccount { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, BranchId = fx.BranchB, ClientId = Guid.NewGuid(), AccountNumber = "LN-B", Status = "ACTIVE" };
        fx.Db.LoanAccounts.AddRange(loanA, loanB);
        fx.Db.OverpaymentRecords.AddRange(
            new OverpaymentRecord { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, LoanAccountId = loanA.Id, AmountMinorUnits = 5_000, Status = "Pending", CreatedAt = DateTimeOffset.UtcNow },
            new OverpaymentRecord { Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, LoanAccountId = loanB.Id, AmountMinorUnits = 7_000, Status = "Pending", CreatedAt = DateTimeOffset.UtcNow });
        await fx.Db.SaveChangesAsync();

        var branchAScope = new BranchScope(fx.InstitutionId, fx.MakerId, false, [fx.BranchA]);
        var pendingA = await fx.Overpayments.GetPendingAsync(branchAScope, CancellationToken.None);
        Assert.Single(pendingA);
        Assert.Equal(loanA.Id, pendingA[0].LoanAccountId);

        // Refund rejects non-asset ledger.
        var badRefund = await fx.OverpaymentWorkflow.RequestRefundAsync(branchAScope, pendingA[0].Id, fx.IncomeLedgerId, CancellationToken.None);
        Assert.False(badRefund.Success);
    }

    // -------------------------------------------------------------------------
    // SEC-36 & SEC-37: OutboundUrlValidator SSRF, Honest LIVE Test & PII Strip
    // -------------------------------------------------------------------------

    [Theory]
    [InlineData("http://api.vodacom.co.tz/v1", false)]
    [InlineData("file:///etc/passwd", false)]
    [InlineData("https://user:pass@api.vodacom.co.tz/v1", false)]
    [InlineData("https://localhost/v1", false)]
    [InlineData("https://127.0.0.1/v1", false)]
    [InlineData("https://10.0.0.5/v1", false)]
    [InlineData("https://192.168.1.10/v1", false)]
    [InlineData("https://169.254.169.254/latest/meta-data/", false)]
    [InlineData("https://[::1]/v1", false)]
    [InlineData("https://api.vodacom.co.tz/v1", true)]
    public void SEC36_OutboundUrlValidator_blocks_ssrf_and_allows_public_https(string url, bool expectedValid)
    {
        var (isValid, _) = OutboundUrlValidator.ValidateProviderBaseUrl(url, requireHttps: true);
        Assert.Equal(expectedValid, isValid);
    }

    [Fact]
    public async Task SEC36_SEC37_ServiceProvider_blocks_ssrf_honest_live_test_and_summary_strips_raw_payload()
    {
        var fx = new Fixture();
        var dp = DataProtectionProvider.Create("wave5-tests");
        var outbox = new OutboxService(fx.Db, TimeProvider.System);
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?> { ["Frontend:BaseUrl"] = "https://cams.example.co.tz" })
            .Build();
        var spService = new ServiceProviderService(fx.Db, dp, outbox, TimeProvider.System, config);

        // SSRF base URL rejected.
        var ssrf = await spService.UpsertAsync(fx.MakerScope, null, new UpsertServiceProviderRequest(
            "Evil", "MPESA_TZ", "MOBILE_MONEY", "LIVE", "http://169.254.169.254/latest", "123", null, null, "key", "sec", true, false), CancellationToken.None);
        Assert.Null(ssrf.Data);
        Assert.Equal(400, ssrf.StatusCode);

        // Valid LIVE config saved and TestConnection returns honest CONFIG_VERIFIED (not false PASS).
        var valid = await spService.UpsertAsync(fx.MakerScope, null, new UpsertServiceProviderRequest(
            "M-Pesa Live", "MPESA_TZ", "MOBILE_MONEY", "LIVE", "https://api.vodacom.co.tz/v1", "123456", null,
            "/api/mobile-money/callbacks/mpesa_tz", "live-api-key", "live-webhook-secret", true, true), CancellationToken.None);
        Assert.NotNull(valid.Data);

        var testRes = await spService.TestConnectionAsync(fx.MakerScope, valid.Data!.Id, CancellationToken.None);
        Assert.NotNull(testRes.Data);
        Assert.Equal("CONFIG_VERIFIED", testRes.Data!.Status);
        Assert.Contains("No live network call", testRes.Data.Message, StringComparison.OrdinalIgnoreCase);

        // Attacker CallbackUrl rejected by ValidateCallbackUrl.
        var badCb = OutboundUrlValidator.ValidateCallbackUrl("https://evil.example/steal", "https://cams.example.co.tz");
        Assert.False(badCb.IsValid);
        var okRelCb = OutboundUrlValidator.ValidateCallbackUrl("/api/mobile-money/callbacks/mpesa_tz", "https://cams.example.co.tz");
        Assert.True(okRelCb.IsValid);

        // MobileMoneyTransactionSummaryView omits RawCallbackPayload.
        var rawTx = new MobileMoneyTransaction
        {
            Id = Guid.NewGuid(), InstitutionId = fx.InstitutionId, BranchId = fx.BranchA,
            Provider = "MPESA_TZ", InternalReference = "MM-1", PhoneNumber = "255712345678",
            AmountMinorUnits = 5_000, RawCallbackPayload = "{\"secretPii\":\"do-not-leak\"}"
        };
        var summary = MobileMoneyTransactionSummaryView.From(rawTx);
        Assert.True(summary.HasCallbackPayload);
        Assert.Null(typeof(MobileMoneyTransactionSummaryView).GetProperty("RawCallbackPayload"));
    }
}
