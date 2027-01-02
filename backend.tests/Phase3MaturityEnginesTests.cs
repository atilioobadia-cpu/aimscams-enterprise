using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Messaging;
using Aimscams.Enterprise.Api.MobileMoney;
using Aimscams.Enterprise.Api.Reporting;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Tests;

public class Phase3MaturityEnginesTests
{
    private sealed class SimpleHttpClientFactory : IHttpClientFactory
    {
        public HttpClient CreateClient(string name) => new();
    }

    private sealed class TestFixture
    {
        public EnterpriseDbContext Db { get; }
        public Guid InstitutionId { get; } = Guid.NewGuid();
        public Guid BranchId { get; } = Guid.NewGuid();
        public Guid UserId { get; } = Guid.NewGuid();
        public Guid ClientId { get; } = Guid.NewGuid();
        public Guid SavingsProductId { get; } = Guid.NewGuid();
        public Guid SavingsAccountId { get; } = Guid.NewGuid();

        public Guid CashLedgerId { get; } = Guid.NewGuid();
        public Guid SavingsLedgerId { get; } = Guid.NewGuid();
        public Guid TdLiabilityLedgerId { get; } = Guid.NewGuid();
        public Guid TdInterestExpenseLedgerId { get; } = Guid.NewGuid();
        public Guid TdInterestPayableLedgerId { get; } = Guid.NewGuid();
        public Guid WhtLedgerId { get; } = Guid.NewGuid();
        public Guid PenaltyIncomeLedgerId { get; } = Guid.NewGuid();

        public BranchScope Scope => new(InstitutionId, UserId, true, []);

        public TestFixture()
        {
            var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
                .UseInMemoryDatabase($"phase3-maturity-{Guid.NewGuid():N}")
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
                new CoaLedger { Id = SavingsLedgerId, InstitutionId = InstitutionId, GroupId = liabilities, Name = "Savings Control", Code = "2201", IsActive = true },
                new CoaLedger { Id = TdLiabilityLedgerId, InstitutionId = InstitutionId, GroupId = liabilities, Name = "Term Deposits", Code = "2220", IsActive = true },
                new CoaLedger { Id = TdInterestPayableLedgerId, InstitutionId = InstitutionId, GroupId = liabilities, Name = "TD Interest Payable", Code = "2225", IsActive = true },
                new CoaLedger { Id = WhtLedgerId, InstitutionId = InstitutionId, GroupId = liabilities, Name = "WHT Payable", Code = "2310", IsActive = true },
                new CoaLedger { Id = PenaltyIncomeLedgerId, InstitutionId = InstitutionId, GroupId = income, Name = "Premature Penalty Income", Code = "4205", IsActive = true },
                new CoaLedger { Id = TdInterestExpenseLedgerId, InstitutionId = InstitutionId, GroupId = expenses, Name = "TD Interest Expense", Code = "5105", IsActive = true });

            Db.Branches.Add(new Branch
            {
                Id = BranchId,
                InstitutionId = InstitutionId,
                Name = "HQ",
                Code = "HQ",
                Region = "Dar",
                IsDefault = true,
                IsActive = true
            });

            Db.Clients.Add(new Client
            {
                Id = ClientId,
                InstitutionId = InstitutionId,
                BranchId = BranchId,
                FullName = "Asha Hassan",
                MemberNo = "MEM-1001",
                ReferenceNo = "REF-1001",
                NationalId = "19900101-12345-00001-12",
                Phone = "255712345678",
                Status = "ACTIVE"
            });

            Db.SavingsProducts.Add(new SavingsProduct
            {
                Id = SavingsProductId,
                InstitutionId = InstitutionId,
                Name = "Voluntary Savings",
                GeneralLedgerCode = "2201"
            });

            Db.SavingsAccounts.Add(new SavingsAccount
            {
                Id = SavingsAccountId,
                InstitutionId = InstitutionId,
                BranchId = BranchId,
                ClientId = ClientId,
                ProductId = SavingsProductId,
                AccountNumber = "SV-1001",
                Status = "Active",
                BalanceMinorUnits = 10_000_000
            });

            Db.SaveChanges();
        }
    }

    [Fact]
    public async Task Fixed_deposit_accrues_matures_with_wht_and_rolls_over()
    {
        var fx = new TestFixture();
        var service = new TermDepositService(fx.Db, TimeProvider.System);

        var productRes = await service.CreateProductAsync(fx.Scope, new TermDepositProductRequest(
            Name: "12% Fixed Deposit",
            DepositType: "FIXED",
            Description: "Standard 90-day FD",
            MinPrincipalMinorUnits: 100_000,
            MaxPrincipalMinorUnits: 50_000_000,
            MinTenureDays: 30,
            MaxTenureDays: 365,
            AnnualInterestRatePercent: 12m,
            WithholdingTaxRatePercent: 10m,
            PrematurePenaltyRatePercent: 25m,
            DepositLiabilityLedgerId: fx.TdLiabilityLedgerId,
            InterestExpenseLedgerId: fx.TdInterestExpenseLedgerId,
            InterestPayableLedgerId: fx.TdInterestPayableLedgerId,
            WithholdingTaxLedgerId: fx.WhtLedgerId,
            PenaltyIncomeLedgerId: fx.PenaltyIncomeLedgerId), CancellationToken.None);
        Assert.True(productRes.Success, productRes.Error);
        var product = Assert.IsType<TermDepositProduct>(productRes.Data);

        var start = new DateOnly(2026, 1, 1);
        var openRes = await service.OpenAccountAsync(fx.Scope, new OpenTermDepositRequest(
            ProductId: product.Id,
            ClientId: fx.ClientId,
            AccountNumber: "9532050001",
            PrincipalMinorUnits: 1_000_000,
            TenureDays: 90,
            StartDate: start,
            BranchId: fx.BranchId,
            FundingSavingsAccountId: fx.SavingsAccountId,
            MaturityAction: "ROLLOVER"), CancellationToken.None);
        Assert.True(openRes.Success, openRes.Error);
        var fd = Assert.IsType<TermDepositAccount>(openRes.Data);

        var savingsAfterOpen = await fx.Db.SavingsAccounts.SingleAsync(s => s.Id == fx.SavingsAccountId);
        Assert.Equal(9_000_000, savingsAfterOpen.BalanceMinorUnits);

        var accrueRes = await service.AccrueDailyAsync(fx.Scope, fd.Id, start.AddDays(89), CancellationToken.None);
        Assert.True(accrueRes.Success, accrueRes.Error);
        Assert.True(fd.AccruedInterestMinorUnits > 0);

        var matureRes = await service.MatureAsync(fx.Scope, fd.Id, new TermDepositSettlementRequest(
            AsOfDate: start.AddDays(90)), CancellationToken.None);
        Assert.True(matureRes.Success, matureRes.Error);
        Assert.Equal("ROLLED_OVER", fd.Status);
        Assert.NotNull(fd.RolloverToAccountId);
        Assert.True(fd.TotalTaxWithheldMinorUnits > 0);

        var renewed = await fx.Db.TermDepositAccounts.SingleAsync(a => a.Id == fd.RolloverToAccountId);
        Assert.Equal("ACTIVE", renewed.Status);
        Assert.Equal(fd.PrincipalMinorUnits + fd.AccruedInterestMinorUnits - fd.TotalTaxWithheldMinorUnits, renewed.PrincipalMinorUnits);
    }

    [Fact]
    public async Task Fixed_deposit_premature_closure_applies_penalty_and_wht_and_rd_pays_installments()
    {
        var fx = new TestFixture();
        var service = new TermDepositService(fx.Db, TimeProvider.System);

        var fdProduct = Assert.IsType<TermDepositProduct>((await service.CreateProductAsync(fx.Scope, new TermDepositProductRequest(
            "FD Penalty", "FIXED", null, 100_000, 50_000_000, 30, 365, 10m, 10m, 20m,
            fx.TdLiabilityLedgerId, fx.TdInterestExpenseLedgerId, fx.TdInterestPayableLedgerId,
            fx.WhtLedgerId, fx.PenaltyIncomeLedgerId), CancellationToken.None)).Data);

        var fd = Assert.IsType<TermDepositAccount>((await service.OpenAccountAsync(fx.Scope, new OpenTermDepositRequest(
            fdProduct.Id, fx.ClientId, "9532050002", 1_000_000, 180, new DateOnly(2026, 1, 1), fx.BranchId,
            CashLedgerId: fx.CashLedgerId, LinkedSavingsAccountId: fx.SavingsAccountId), CancellationToken.None)).Data);

        await service.AccrueDailyAsync(fx.Scope, fd.Id, new DateOnly(2026, 2, 1), CancellationToken.None);
        var closeRes = await service.ClosePrematureAsync(fx.Scope, fd.Id, new TermDepositSettlementRequest(
            AsOfDate: new DateOnly(2026, 2, 2), Reason: "Emergency withdrawal"), CancellationToken.None);
        Assert.True(closeRes.Success, closeRes.Error);
        Assert.Equal("CLOSED_PREMATURE", fd.Status);
        Assert.True(fd.PenaltyChargedMinorUnits > 0);
        Assert.True(fd.TotalTaxWithheldMinorUnits > 0);

        // Recurring deposit schedule & installment payment
        var rdProduct = Assert.IsType<TermDepositProduct>((await service.CreateProductAsync(fx.Scope, new TermDepositProductRequest(
            "RD Monthly", "RECURRING", null, 50_000, 5_000_000, 90, 365, 8m, 10m, 10m,
            fx.TdLiabilityLedgerId, fx.TdInterestExpenseLedgerId, fx.TdInterestPayableLedgerId), CancellationToken.None)).Data);

        var rd = Assert.IsType<TermDepositAccount>((await service.OpenAccountAsync(fx.Scope, new OpenTermDepositRequest(
            rdProduct.Id, fx.ClientId, "9532050003", 100_000, 90, new DateOnly(2026, 1, 1), fx.BranchId,
            CashLedgerId: fx.CashLedgerId, RecurringInstallmentCount: 3), CancellationToken.None)).Data);

        var instRes = await service.PayRecurringInstallmentAsync(fx.Scope, rd.Id, new PayRecurringInstallmentRequest(
            InstallmentNo: 2, AmountMinorUnits: 100_000, CashLedgerId: fx.CashLedgerId), CancellationToken.None);
        Assert.True(instRes.Success, instRes.Error);
        Assert.Equal(200_000, rd.PrincipalMinorUnits);
        Assert.Equal("PAID", Assert.IsType<TermDepositInstallment>(instRes.Data).Status);
    }

    [Fact]
    public async Task Outbox_retries_dead_letters_and_mobile_money_reconciles_idempotently()
    {
        var fx = new TestFixture();
        var outbox = new OutboxService(fx.Db, TimeProvider.System);

        var msg = await outbox.EnqueueAsync(
            fx.InstitutionId, "SMS", "test.alert", "255712345678", "{}", "idem-1", maxAttempts: 2);
        var failed1 = await outbox.DispatchPendingAsync((_, _) => throw new InvalidOperationException("boom"), 10);
        Assert.Equal(0, failed1);
        var after1 = await fx.Db.OutboxMessages.SingleAsync(m => m.Id == msg.Id);
        Assert.Equal(OutboxMessageStatus.Pending, after1.Status);
        after1.NextAttemptAt = DateTimeOffset.UtcNow.AddMinutes(-1);
        await fx.Db.SaveChangesAsync();

        await outbox.DispatchPendingAsync((_, _) => throw new InvalidOperationException("boom-2"), 10);
        var after2 = await fx.Db.OutboxMessages.SingleAsync(m => m.Id == msg.Id);
        Assert.Equal(OutboxMessageStatus.DeadLetter, after2.Status);

        var (retried, _, _) = await outbox.RetryAsync(fx.InstitutionId, msg.Id, CancellationToken.None);
        Assert.NotNull(retried);
        var okCount = await outbox.DispatchPendingAsync((_, _) => Task.CompletedTask, 10);
        Assert.Equal(1, okCount);
        Assert.Equal(OutboxMessageStatus.Processed, (await fx.Db.OutboxMessages.SingleAsync(m => m.Id == msg.Id)).Status);

        // Mobile money sandbox initiation & signed HMAC webhook reconciliation
        const string webhookSecret = "unit-test-webhook-secret-123";
        var provider = new TzMobileMoneyProvider(
            new TzMobileMoneyOptions("MPESA_TZ", Sandbox: true, BaseUrl: null, ApiKey: null, WebhookSecret: webhookSecret, BusinessShortCode: "123456"),
            new SimpleHttpClientFactory());
        var momo = new MobileMoneyOrchestrationService(fx.Db, provider, outbox, TimeProvider.System);

        var init = await momo.InitiateCollectionAsync(fx.Scope, new InitiateMobileMoneyCollectionRequest(
            PhoneNumber: "0712345678",
            AmountMinorUnits: 250_000,
            TargetType: "SAVINGS",
            SavingsAccountId: fx.SavingsAccountId), CancellationToken.None);
        Assert.True(init.Success, init.Error);
        Assert.Equal("255712345678", init.Transaction!.PhoneNumber);

        var payload = JsonSerializer.Serialize(new MobileMoneyCallbackPayload(
            ProviderName: "MPESA_TZ",
            ProviderReference: init.Transaction.ProviderReference,
            InternalReference: init.Transaction.InternalReference,
            Status: MobileMoneyPaymentStatusValue.Completed,
            AmountMinorUnits: 250_000,
            PhoneNumber: "255712345678",
            RawPayload: null));

        var badSig = await momo.ReconcileCallbackAsync("MPESA_TZ", payload, "bad-sig", CancellationToken.None);
        Assert.False(badSig.Success);
        Assert.Equal(401, badSig.StatusCode);

        var goodSig = TzMobileMoneyProvider.ComputeWebhookSignature(webhookSecret, payload);
        var firstCallback = await momo.ReconcileCallbackAsync("MPESA_TZ", payload, goodSig, CancellationToken.None);
        Assert.True(firstCallback.Success, firstCallback.Error);
        Assert.False(firstCallback.AlreadyProcessed);
        Assert.Equal("COMPLETED", firstCallback.Transaction!.Status);

        var replayCallback = await momo.ReconcileCallbackAsync("MPESA_TZ", payload, goodSig, CancellationToken.None);
        Assert.True(replayCallback.Success);
        Assert.True(replayCallback.AlreadyProcessed);

        var outboxItems = await outbox.ListAsync(fx.InstitutionId, null, 20, CancellationToken.None);
        Assert.Contains(outboxItems, m => m.IdempotencyKey == $"momo-completed:{init.Transaction.InternalReference}");
    }

    [Fact]
    public async Task Client_documents_version_with_sha256_nok_caps_at_100_and_crb_exports_csv_and_json()
    {
        var fx = new TestFixture();
        var docs = new ClientDocumentService(fx.Db, TimeProvider.System);

        var pngHeader = new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A };
        var v1Bytes = pngHeader.Concat("nida-front-v1"u8.ToArray()).ToArray();
        var v2Bytes = pngHeader.Concat("nida-front-v2"u8.ToArray()).ToArray();
        var v1Data = Convert.ToBase64String(v1Bytes);
        var v2Data = Convert.ToBase64String(v2Bytes);

        var v1 = Assert.IsType<ClientDocumentVersion>((await docs.UploadDocumentVersionAsync(
            fx.Scope, fx.ClientId, new UploadClientDocumentRequest("NIDA", "nida-v1.png", v1Data, "image/png"), CancellationToken.None)).Data);
        var v2 = Assert.IsType<ClientDocumentVersion>((await docs.UploadDocumentVersionAsync(
            fx.Scope, fx.ClientId, new UploadClientDocumentRequest("NIDA", "nida-v2.png", v2Data, "image/png"), CancellationToken.None)).Data);

        Assert.Equal(1, v1.VersionNumber);
        Assert.False(v1.IsCurrent);
        Assert.Equal(2, v2.VersionNumber);
        Assert.True(v2.IsCurrent);
        Assert.Equal(DocumentIntegrity.ComputeSha256(v2Bytes), v2.Sha256Checksum);

        var verify = await docs.VerifyDocumentAsync(fx.Scope, fx.ClientId, v2.Id, new VerifyClientDocumentRequest(true, "Verified against NIDA"), CancellationToken.None);
        Assert.True(verify.Success);
        Assert.Equal("VERIFIED", v2.VerificationStatus);

        var nok1 = await docs.AddNextOfKinAsync(fx.Scope, fx.ClientId, new AddClientNextOfKinRequest("Juma Hassan", "Spouse", "255711111111", null, "Dar", 60m), CancellationToken.None);
        Assert.True(nok1.Success);
        var nokFail = await docs.AddNextOfKinAsync(fx.Scope, fx.ClientId, new AddClientNextOfKinRequest("Salma Hassan", "Sister", "255722222222", null, "Dar", 50m), CancellationToken.None);
        Assert.False(nokFail.Success);
        var nokOk = await docs.AddNextOfKinAsync(fx.Scope, fx.ClientId, new AddClientNextOfKinRequest("Salma Hassan", "Sister", "255722222222", null, "Dar", 40m), CancellationToken.None);
        Assert.True(nokOk.Success);

        // Seed a loan for CRB export
        var loanId = Guid.NewGuid();
        fx.Db.LoanAccounts.Add(new LoanAccount
        {
            Id = loanId,
            InstitutionId = fx.InstitutionId,
            BranchId = fx.BranchId,
            ClientId = fx.ClientId,
            AccountNumber = "LN-CRB-001",
            MemberName = "Asha Hassan",
            Status = "DELINQUENT",
            DisbursedPrincipalMinorUnits = 2_000_000,
            RepaidPrincipalMinorUnits = 500_000,
            OverdueDays = 100
        });
        fx.Db.LoanScheduleInstallments.Add(new LoanScheduleInstallment
        {
            Id = Guid.NewGuid(),
            InstitutionId = fx.InstitutionId,
            LoanAccountId = loanId,
            Sequence = 1,
            DueDate = new DateOnly(2026, 9, 1),
            PrincipalDueMinorUnits = 500_000,
            InterestDueMinorUnits = 50_000
        });
        await fx.Db.SaveChangesAsync();

        var crb = new CrbExportService(fx.Db, TimeProvider.System);
        var jsonExport = await crb.GenerateExportAsync(fx.Scope, new DateOnly(2026, 12, 31), "json", CancellationToken.None);
        Assert.Equal(1, jsonExport.RecordCount);
        Assert.Equal("SUBSTANDARD", jsonExport.Records[0].Classification);
        Assert.Equal(1_500_000, jsonExport.Records[0].OutstandingPrincipalMinorUnits);

        var csvExport = await crb.GenerateExportAsync(fx.Scope, new DateOnly(2026, 12, 31), "csv", CancellationToken.None);
        Assert.NotNull(csvExport.CsvContent);
        Assert.Contains("LN-CRB-001", csvExport.CsvContent);
        Assert.Contains("SUBSTANDARD", csvExport.CsvContent);
        Assert.Equal(2, (await crb.GetHistoryAsync(fx.InstitutionId, CancellationToken.None)).Count);
    }
}
