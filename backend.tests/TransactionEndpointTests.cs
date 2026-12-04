using System.Net;
using System.Net.Http.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Aimscams.Enterprise.Api.Tests;

public class TransactionEndpointTests
{
    [Fact]
    public async Task Maker_submits_and_checker_posts_a_balanced_journal()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.Approve, TransactionPermissions.View, "accounting.view"]);

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());

        var createdResponse = await client.PostAsJsonAsync("/api/transactions", fixture.Request("TXN-BASIC-0001"));
        Assert.Equal(HttpStatusCode.Created, createdResponse.StatusCode);
        var created = await createdResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(created);
        Assert.Equal(TransactionStatus.Draft, created.Status);

        var submitResponse = await client.PostAsync($"/api/transactions/{created.Id}/submit", null);
        Assert.Equal(HttpStatusCode.OK, submitResponse.StatusCode);
        var submitted = await submitResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(submitted);
        Assert.Equal(TransactionStatus.PendingApproval, submitted.Status);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var approveResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Approved for controlled test." });
        Assert.Equal(HttpStatusCode.OK, approveResponse.StatusCode);
        var posted = await approveResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(posted);
        Assert.Equal(TransactionStatus.Posted, posted.Status);
        Assert.Equal(fixture.CheckerId, posted.CheckerUserId);

        var journalResponse = await client.GetAsync("/api/accounting/journal-lines");
        Assert.Equal(HttpStatusCode.OK, journalResponse.StatusCode);
        var journalLines = await journalResponse.Content.ReadFromJsonAsync<List<JournalLineView>>();
        Assert.NotNull(journalLines);
        Assert.Equal(2, journalLines.Count);
        Assert.Equal(10_000, journalLines.Sum(line => line.DebitMinorUnits));
        Assert.Equal(10_000, journalLines.Sum(line => line.CreditMinorUnits));

        var reconciliationResponse = await client.GetAsync("/api/accounting/reconciliation");
        Assert.Equal(HttpStatusCode.OK, reconciliationResponse.StatusCode);
        var balances = await reconciliationResponse.Content.ReadFromJsonAsync<List<LedgerBalanceView>>();
        Assert.NotNull(balances);
        Assert.Equal(2, balances.Count);
        Assert.All(balances, balance => Assert.Equal(0, balance.VarianceMinorUnits));

        using var scope = fixture.App.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.True(await db.AuditEvents.AnyAsync(audit => audit.Action == "transaction-created"));
        Assert.True(await db.AuditEvents.AnyAsync(audit =>
            audit.Action == "transaction-created" &&
            audit.EntityType == "FinancialTransaction" &&
            audit.EntityId == created.Id.ToString() &&
            audit.CorrelationId == "TXN-BASIC-0001"));
        Assert.True(await db.AuditEvents.AnyAsync(audit => audit.Action == "transaction-submitted"));
        Assert.True(await db.AuditEvents.AnyAsync(audit => audit.Action == "transaction-approved"));
        Assert.True(await db.TransactionApprovals.AnyAsync(approval => approval.Decision == "APPROVED"));
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Synthetic_weekly_loan_can_be_disbursed_quoted_and_repaid_end_to_end()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.View, TransactionPermissions.Reverse],
            checkerPermissions: [TransactionPermissions.Approve, TransactionPermissions.View, "accounting.view"]);
        var clientId = Guid.NewGuid();
        var productId = Guid.NewGuid();
        var applicationId = Guid.NewGuid();
        var incomeGroupId = Guid.NewGuid();
        var otherIncomeLedgerId = Guid.NewGuid();
        var loan = new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = fixture.InstitutionId,
            LoanApplicationId = applicationId,
            BranchId = fixture.BranchId,
            AccountNumber = "LN-SYNTH-0001",
            ClientId = clientId,
            MemberName = "Synthetic test member",
            ProductId = productId,
            ProductName = "Four week synthetic product",
            LoanOfficerId = fixture.MakerId,
            LoanOfficerName = "Synthetic maker",
            Status = "NEW",
            Tenure = 4,
            TenureUnit = "Weeks",
            LoanAmount = 1_000.07m,
            ManagementFeeRatePercent = 8m,
            ManagementFeeLedgerId = fixture.IncomeLedger,
            InterestRate = 3.5m,
            InterestRateType = "Monthly",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
            RepaymentStrategy = "Interest, Principal",
            Charges = []
        };
        using (var scope = fixture.App.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.CoaGroups.Add(new CoaGroup
            {
                Id = incomeGroupId,
                InstitutionId = fixture.InstitutionId,
                Name = "Synthetic income group",
                Code = "IG",
                GroupType = "Income"
            });
            db.CoaLedgers.Add(new CoaLedger
            {
                Id = fixture.IncomeLedger,
                InstitutionId = fixture.InstitutionId,
                GroupId = incomeGroupId,
                Name = "Synthetic fee and interest income",
                Code = "3000"
            });
            db.CoaLedgers.Add(new CoaLedger
            {
                Id = otherIncomeLedgerId,
                InstitutionId = fixture.InstitutionId,
                GroupId = incomeGroupId,
                Name = "Other synthetic income",
                Code = "3001"
            });
            db.LoanApplications.Add(new LoanApplication
            {
                Id = applicationId,
                InstitutionId = fixture.InstitutionId,
                ClientId = clientId,
                MemberName = "Synthetic test member",
                ProductId = productId,
                ProductName = "Four week synthetic product",
                LoanOfficerId = fixture.MakerId,
                LoanOfficerName = "Synthetic maker",
                PrincipalAmount = 1_000.07m,
                Tenure = 4,
                TenurePeriod = "Weeks",
                InterestRate = 3.5m,
                InterestRatePeriod = "Monthly",
                InterestCalculationMethod = "Reducing Balance With Equal Installment",
                Status = "Approved"
            });
            db.LoanAccounts.Add(loan);
            await db.SaveChangesAsync();
        }

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var disbursement = new CreateTransactionRequest(
            "Disburse Loan", "Client Transaction", 100_007, "TZS", 0, 0,
            "SYNTH-DISB-001", "Synthetic loan disbursement", "2026-12-01",
            "SYNTH-DISB-001", "idem-synth-disb-001",
            [
                new PostingLineInput(fixture.CreditLedger, 100_007, 0, "Principal"),
                new PostingLineInput(fixture.DebitLedger, 0, 92_006, "Cash"),
                new PostingLineInput(fixture.IncomeLedger, 0, 8_001, "ManagementFee")
            ],
            new LoanPostingInput(loan.Id, "DISBURSEMENT", 100_007, 0, 0, 0, 8_001));
        using (var chargeScope = fixture.App.Services.CreateScope())
        {
            var db = chargeScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.LoanAccountCharges.Add(new LoanAccountCharge
            {
                Id = Guid.NewGuid(), LoanAccountId = loan.Id, ChargeName = "Invalid synthetic charge", Value = -1m
            });
            await db.SaveChangesAsync();
        }
        var invalidChargeResponse = await client.PostAsJsonAsync("/api/transactions", disbursement);
        Assert.Equal(HttpStatusCode.BadRequest, invalidChargeResponse.StatusCode);
        using (var chargeScope = fixture.App.Services.CreateScope())
        {
            var db = chargeScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.LoanAccountCharges.Remove(await db.LoanAccountCharges.SingleAsync(item => item.LoanAccountId == loan.Id));
            await db.SaveChangesAsync();
        }
        using (var configurationScope = fixture.App.Services.CreateScope())
        {
            var db = configurationScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var configuredLoan = await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
            configuredLoan.ManagementFeeRatePercent = null;
            configuredLoan.ManagementFeeLedgerId = null;
            await db.SaveChangesAsync();
        }
        var unconfigured = await client.PostAsJsonAsync("/api/transactions", disbursement);
        Assert.Equal(HttpStatusCode.BadRequest, unconfigured.StatusCode);
        Assert.Contains("not configured", await unconfigured.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
        using (var configurationScope = fixture.App.Services.CreateScope())
        {
            var db = configurationScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var configuredLoan = await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
            configuredLoan.ManagementFeeRatePercent = 8m;
            configuredLoan.ManagementFeeLedgerId = fixture.IncomeLedger;
            await db.SaveChangesAsync();
        }
        var incorrectFee = await client.PostAsJsonAsync("/api/transactions", disbursement with
        {
            Lines =
            [
                new PostingLineInput(fixture.CreditLedger, 100_007, 0, "Principal"),
                new PostingLineInput(fixture.DebitLedger, 0, 95_006, "Cash"),
                new PostingLineInput(fixture.IncomeLedger, 0, 5_001, "ManagementFee")
            ],
            LoanPosting = new LoanPostingInput(loan.Id, "DISBURSEMENT", 100_007, 0, 0, 0, 5_001)
        });
        Assert.Equal(HttpStatusCode.BadRequest, incorrectFee.StatusCode);
        var incorrectFeeLedger = await client.PostAsJsonAsync("/api/transactions", disbursement with
        {
            Lines =
            [
                new PostingLineInput(fixture.CreditLedger, 100_007, 0, "Principal"),
                new PostingLineInput(fixture.DebitLedger, 0, 92_006, "Cash"),
                new PostingLineInput(otherIncomeLedgerId, 0, 8_001, "ManagementFee")
            ]
        });
        Assert.Equal(HttpStatusCode.BadRequest, incorrectFeeLedger.StatusCode);
        var createdResponse = await client.PostAsJsonAsync("/api/transactions", disbursement);
        Assert.True(createdResponse.StatusCode == HttpStatusCode.Created, await createdResponse.Content.ReadAsStringAsync());
        var created = await createdResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(created);
        Assert.Equal(loan.Id, created.LoanAccountId);
        Assert.Equal(100_007, created.LoanPrincipalMinorUnits);
        Assert.Equal(8_001, created.LoanManagementFeeMinorUnits);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/transactions/{created.Id}/submit", null)).StatusCode);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        using (var chargeScope = fixture.App.Services.CreateScope())
        {
            var db = chargeScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.LoanAccountCharges.Add(new LoanAccountCharge
            {
                Id = Guid.NewGuid(), LoanAccountId = loan.Id, ChargeName = "Invalid synthetic charge", Value = -1m
            });
            await db.SaveChangesAsync();
        }
        var invalidChargeApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Synthetic invalid charge." });
        Assert.Equal(HttpStatusCode.Conflict, invalidChargeApproval.StatusCode);
        using (var chargeScope = fixture.App.Services.CreateScope())
        {
            var db = chargeScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            Assert.False(await db.JournalEntries.AnyAsync(item => item.TransactionId == created.Id));
            db.LoanAccountCharges.Remove(await db.LoanAccountCharges.SingleAsync(item => item.LoanAccountId == loan.Id));
            await db.SaveChangesAsync();
        }
        using (var ledgerScope = fixture.App.Services.CreateScope())
        {
            var db = ledgerScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            (await db.CoaGroups.SingleAsync(item => item.Id == incomeGroupId)).IsActive = false;
            await db.SaveChangesAsync();
        }
        var inactiveFeeLedgerApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Synthetic inactive fee ledger." });
        Assert.Equal(HttpStatusCode.Conflict, inactiveFeeLedgerApproval.StatusCode);
        using (var ledgerScope = fixture.App.Services.CreateScope())
        {
            var db = ledgerScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            Assert.False(await db.JournalEntries.AnyAsync(item => item.TransactionId == created.Id));
            (await db.CoaGroups.SingleAsync(item => item.Id == incomeGroupId)).IsActive = true;
            await db.SaveChangesAsync();
        }
        using (var configurationScope = fixture.App.Services.CreateScope())
        {
            var db = configurationScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var configuredLoan = await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
            configuredLoan.ManagementFeeRatePercent = 9m;
            configuredLoan.ManagementFeeLedgerId = fixture.IncomeLedger;
            await db.SaveChangesAsync();
        }
        var blockedApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Synthetic controlled disbursement." });
        Assert.Equal(HttpStatusCode.Conflict, blockedApproval.StatusCode);
        using (var configurationScope = fixture.App.Services.CreateScope())
        {
            var db = configurationScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            Assert.False(await db.JournalEntries.AnyAsync(item => item.TransactionId == created.Id));
            var configuredLoan = await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
            configuredLoan.ManagementFeeRatePercent = 8m;
            configuredLoan.ManagementFeeLedgerId = fixture.IncomeLedger;
            var application = await db.LoanApplications.SingleAsync(item => item.Id == applicationId);
            application.Status = "Rejected";
            await db.SaveChangesAsync();
        }
        var staleApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Synthetic stale application." });
        Assert.Equal(HttpStatusCode.Conflict, staleApproval.StatusCode);
        using (var verificationScope = fixture.App.Services.CreateScope())
        {
            var db = verificationScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            Assert.False(await db.JournalEntries.AnyAsync(item => item.TransactionId == created.Id));
            Assert.Empty(await db.JournalLines.ToListAsync());
            Assert.Empty(await db.LedgerBalances.ToListAsync());
            var storedLoan = await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
            Assert.Equal(0, storedLoan.DisbursedPrincipalMinorUnits);
            var application = await db.LoanApplications.SingleAsync(item => item.Id == applicationId);
            application.Status = "Approved";
            storedLoan.Tenure = 0;
            await db.SaveChangesAsync();
        }
        var invalidScheduleApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Synthetic invalid schedule." });
        Assert.Equal(HttpStatusCode.Conflict, invalidScheduleApproval.StatusCode);
        using (var verificationScope = fixture.App.Services.CreateScope())
        {
            var db = verificationScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            Assert.False(await db.JournalEntries.AnyAsync(item => item.TransactionId == created.Id));
            Assert.Empty(await db.JournalLines.ToListAsync());
            Assert.Empty(await db.LedgerBalances.ToListAsync());
            Assert.Empty(await db.LoanScheduleInstallments.ToListAsync());
            var storedLoan = await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
            Assert.Equal(0, storedLoan.DisbursedPrincipalMinorUnits);
            Assert.Equal(0, storedLoan.ManagementFeeChargedMinorUnits);
            Assert.Equal("NEW", storedLoan.Status);
            var storedTransaction = await db.FinancialTransactions.SingleAsync(item => item.Id == created.Id);
            Assert.Equal(TransactionStatus.PendingApproval, storedTransaction.Status);
            Assert.True(await db.AuditEvents.AnyAsync(item =>
                item.Action == "loan-transaction-approved" && item.Outcome == "conflict" &&
                item.EntityId == created.Id.ToString()));
            storedLoan.Tenure = 4;
            storedLoan.LoanAmount = 1_200m;
            var application = await db.LoanApplications.SingleAsync(item => item.Id == applicationId);
            application.PrincipalAmount = 1_200m;
            await db.SaveChangesAsync();
        }
        var changedPrincipalApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Synthetic changed approved amount." });
        Assert.Equal(HttpStatusCode.Conflict, changedPrincipalApproval.StatusCode);
        using (var verificationScope = fixture.App.Services.CreateScope())
        {
            var db = verificationScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            Assert.False(await db.JournalEntries.AnyAsync(item => item.TransactionId == created.Id));
            var storedLoan = await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
            Assert.Equal(0, storedLoan.DisbursedPrincipalMinorUnits);
            storedLoan.LoanAmount = 1_000.07m;
            var application = await db.LoanApplications.SingleAsync(item => item.Id == applicationId);
            application.PrincipalAmount = 1_000.07m;
            await db.SaveChangesAsync();
        }
        var disbursementApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Synthetic controlled disbursement." });
        Assert.True(disbursementApproval.StatusCode == HttpStatusCode.OK, await disbursementApproval.Content.ReadAsStringAsync());
        using (var verifyDisbursement = fixture.App.Services.CreateScope())
        {
            var db = verifyDisbursement.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var storedLoan = await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
            Assert.Equal("ACTIVE", storedLoan.Status);
            Assert.Equal(100_007, storedLoan.DisbursedPrincipalMinorUnits);
            Assert.Equal(8_001, storedLoan.ManagementFeeChargedMinorUnits);
            Assert.Equal(1_000.07m, storedLoan.Balance);
            Assert.Equal(4, await db.LoanScheduleInstallments.CountAsync(item => item.LoanAccountId == loan.Id));
            var journal = await db.JournalEntries.SingleAsync(item => item.TransactionId == created.Id);
            var feeLine = await db.JournalLines.SingleAsync(item =>
                item.JournalEntryId == journal.Id && item.Component == "ManagementFee");
            Assert.Equal(fixture.IncomeLedger, feeLine.LedgerId);
            Assert.Equal(8_001, feeLine.CreditMinorUnits);
        }

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        using var scheduleScope = fixture.App.Services.CreateScope();
        var scheduleDb = scheduleScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var firstInstallment = await scheduleDb.LoanScheduleInstallments
            .Where(item => item.LoanAccountId == loan.Id).OrderBy(item => item.Sequence).FirstAsync();
        var repaymentAmount = firstInstallment.PrincipalDueMinorUnits + firstInstallment.InterestDueMinorUnits;
        var quoteUrl = $"/api/transactions/loan-repayment-quote?loanAccountId={loan.Id}&amountMinorUnits={repaymentAmount}&valueDate={firstInstallment.DueDate:yyyy-MM-dd}";
        var quoteResponse = await client.GetAsync(quoteUrl);
        Assert.True(quoteResponse.StatusCode == HttpStatusCode.OK, await quoteResponse.Content.ReadAsStringAsync());
        var quote = await quoteResponse.Content.ReadFromJsonAsync<LoanRepaymentQuote>();
        Assert.NotNull(quote);
        Assert.Equal(firstInstallment.PrincipalDueMinorUnits, quote.PrincipalMinorUnits);
        Assert.Equal(firstInstallment.InterestDueMinorUnits, quote.InterestMinorUnits);

        var repayment = new CreateTransactionRequest(
            "Loan Repayment", "Client Transaction", repaymentAmount, "TZS", 0, 0,
            "SYNTH-REPAY-001", "Synthetic first weekly repayment", firstInstallment.DueDate.ToString("yyyy-MM-dd"),
            "SYNTH-REPAY-001", "idem-synth-repay-001",
            [
                new PostingLineInput(fixture.DebitLedger, repaymentAmount, 0, "Cash"),
                new PostingLineInput(fixture.CreditLedger, 0, quote.PrincipalMinorUnits, "Principal"),
                new PostingLineInput(fixture.IncomeLedger, 0, quote.InterestMinorUnits, "Interest")
            ],
            new LoanPostingInput(loan.Id, "REPAYMENT", quote.PrincipalMinorUnits,
                quote.InterestMinorUnits, quote.ChargesMinorUnits, quote.PenaltiesMinorUnits, 0));
        var repaymentResponse = await client.PostAsJsonAsync("/api/transactions", repayment);
        Assert.True(repaymentResponse.StatusCode == HttpStatusCode.Created, await repaymentResponse.Content.ReadAsStringAsync());
        var repaymentTransaction = await repaymentResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(repaymentTransaction);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/transactions/{repaymentTransaction.Id}/submit", null)).StatusCode);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var repaymentApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{repaymentTransaction.Id}/approve", new { reason = "Synthetic controlled repayment." });
        Assert.True(repaymentApproval.StatusCode == HttpStatusCode.OK, await repaymentApproval.Content.ReadAsStringAsync());

        using var verifyRepayment = fixture.App.Services.CreateScope();
        var finalDb = verifyRepayment.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var finalLoan = await finalDb.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
        var paidInstallment = await finalDb.LoanScheduleInstallments.SingleAsync(item => item.Id == firstInstallment.Id);
        Assert.Equal((100_007 - quote.PrincipalMinorUnits) / 100m, finalLoan.Balance);
        Assert.Equal(quote.PrincipalMinorUnits, finalLoan.RepaidPrincipalMinorUnits);
        Assert.Equal(quote.PrincipalMinorUnits, paidInstallment.PrincipalPaidMinorUnits);
        Assert.Equal(quote.InterestMinorUnits, paidInstallment.InterestPaidMinorUnits);
        Assert.Equal(2, await finalDb.JournalEntries.CountAsync());
        Assert.Equal(6, await finalDb.JournalLines.CountAsync());
        Assert.Contains(await finalDb.JournalLines.ToListAsync(), line => line.Component == "ManagementFee");
        Assert.Contains(await finalDb.JournalLines.ToListAsync(), line => line.Component == "Interest");

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var reversal = await client.PostAsJsonAsync($"/api/transactions/{repaymentTransaction.Id}/reverse",
            new { reason = "Synthetic loan reversal guard test.", idempotencyKey = "idem-synth-reversal-001" });
        Assert.Equal(HttpStatusCode.Conflict, reversal.StatusCode);
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task User_without_transaction_grant_is_forbidden()
    {
        var fixture = await NewFixtureAsync([], []);
        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());

        var response = await client.PostAsJsonAsync("/api/transactions", fixture.Request("TXN-FORBIDDEN-0001"));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Maker_cannot_approve_their_own_transaction()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.Approve, TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.View]);
        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());

        var createdResponse = await client.PostAsJsonAsync("/api/transactions", fixture.Request("TXN-SELF-0001"));
        var created = await createdResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(created);
        await client.PostAsync($"/api/transactions/{created.Id}/submit", null);

        var response = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Self approval attempt." });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Duplicate_idempotency_key_and_source_reference_are_rejected()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.View]);
        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());

        var firstRequest = fixture.Request("TXN-DUP-0001");
        var first = await client.PostAsJsonAsync("/api/transactions", firstRequest);
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        var reusedKey = firstRequest with
        {
            SourceReference = "TXN-DUP-0002",
            Reference = "Different reference"
        };
        var sameKey = await client.PostAsJsonAsync("/api/transactions", reusedKey);
        Assert.True(sameKey.StatusCode == HttpStatusCode.Conflict, await sameKey.Content.ReadAsStringAsync());

        var reusedSource = fixture.Request("TXN-DUP-0001") with { IdempotencyKey = "idem-dup-source" };
        var sameSource = await client.PostAsJsonAsync("/api/transactions", reusedSource);
        Assert.Equal(HttpStatusCode.Conflict, sameSource.StatusCode);

        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Reversal_is_requested_then_approved_by_a_separate_authorized_actor()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.Reverse, TransactionPermissions.View],
            checkerPermissions:
            [
                TransactionPermissions.Approve,
                TransactionPermissions.View,
                "accounting.view"
            ]);
        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());

        var createdResponse = await client.PostAsJsonAsync("/api/transactions", fixture.Request("TXN-REVERSE-0001"));
        var created = await createdResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(created);
        await client.PostAsync($"/api/transactions/{created.Id}/submit", null);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var approveResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Approved for reversal test." });
        Assert.Equal(HttpStatusCode.OK, approveResponse.StatusCode);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var requestResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/reverse",
            new { reason = "Reversal requested by original creator.", idempotencyKey = "idem-reversal-0001" });
        Assert.Equal(HttpStatusCode.OK, requestResponse.StatusCode);
        var requested = await requestResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(requested);
        Assert.Equal(TransactionStatus.PendingApproval, requested.Status);
        Assert.Equal(fixture.MakerId, requested.MakerUserId);
        Assert.Equal(created.Id, requested.ReversalOfId);
        Assert.Null(requested.CheckerUserId);
        Assert.Null(requested.PostedAt);

        using (var scope = fixture.App.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var storedOriginal = await db.FinancialTransactions.SingleAsync(item => item.Id == created.Id);
            Assert.Equal(TransactionStatus.Posted, storedOriginal.Status);
            Assert.Null(storedOriginal.ReversedById);
            Assert.Equal(1, await db.JournalEntries.CountAsync());
            Assert.Equal(0, await db.TransactionApprovals.CountAsync(item => item.Decision == "REVERSED"));
        }

        var secondRequest = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/reverse",
            new { reason = "Second reversal request.", idempotencyKey = "idem-reversal-0002" });
        Assert.Equal(HttpStatusCode.Conflict, secondRequest.StatusCode);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var approveReversalResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{requested.Id}/approve", new { reason = "Reversal approved by separate checker." });
        Assert.Equal(HttpStatusCode.OK, approveReversalResponse.StatusCode);
        var reversal = await approveReversalResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(reversal);
        Assert.Equal(TransactionStatus.Posted, reversal.Status);
        Assert.Equal(fixture.CheckerId, reversal.CheckerUserId);
        Assert.NotNull(reversal.PostedAt);

        var historyResponse = await client.GetAsync("/api/transactions");
        var history = await historyResponse.Content.ReadFromJsonAsync<List<TransactionView>>();
        Assert.NotNull(history);
        Assert.Contains(history, item => item.Id == created.Id && item.Status == TransactionStatus.Reversed);

        using (var verifyScope = fixture.App.Services.CreateScope())
        {
            var db = verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var storedOriginal = await db.FinancialTransactions.SingleAsync(item => item.Id == created.Id);
            Assert.Equal(TransactionStatus.Reversed, storedOriginal.Status);
            Assert.Equal(requested.Id, storedOriginal.ReversedById);
            Assert.Equal(2, await db.JournalEntries.CountAsync());
            Assert.Equal(4, await db.JournalLines.CountAsync());
            Assert.Single(db.TransactionApprovals.Where(item => item.Decision == "REVERSED"));
            Assert.True(await db.AuditEvents.AnyAsync(item => item.Action == "transaction-reversal-requested"));
            Assert.True(await db.AuditEvents.AnyAsync(item => item.Action == "transaction-reversed"));
        }

        var reconciliationResponse = await client.GetAsync("/api/accounting/reconciliation");
        var balances = await reconciliationResponse.Content.ReadFromJsonAsync<List<LedgerBalanceView>>();
        Assert.NotNull(balances);
        Assert.All(balances, balance => Assert.Equal(0, balance.VarianceMinorUnits));
        Assert.Equal(0, balances.Sum(balance => balance.NetMinorUnits));
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Approving_a_posted_transaction_returns_conflict_without_new_effects()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.Approve, TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.Approve, TransactionPermissions.View, "accounting.view"]);
        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());

        var createdResponse = await client.PostAsJsonAsync("/api/transactions", fixture.Request("TXN-APPROVE-POSTED-0001"));
        var created = await createdResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(created);
        await client.PostAsync($"/api/transactions/{created.Id}/submit", null);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var firstApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Initial approval." });
        Assert.Equal(HttpStatusCode.OK, firstApproval.StatusCode);

        var duplicateApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Duplicate approval." });
        Assert.Equal(HttpStatusCode.Conflict, duplicateApproval.StatusCode);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var makerApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Maker approval after posting." });
        Assert.Equal(HttpStatusCode.Conflict, makerApproval.StatusCode);

        using var scope = fixture.App.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Single(db.JournalEntries);
        Assert.Single(db.TransactionApprovals);
        Assert.Single(db.AuditEvents.Where(item => item.Action == "transaction-approved" && item.Outcome == "success"));
        Assert.Equal(2, await db.AuditEvents.CountAsync(item =>
            item.Action == "transaction-approved" && item.Outcome == "conflict"));
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Reversal_requester_cannot_approve_their_own_reversal()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.Reverse, TransactionPermissions.Approve, TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.Approve, TransactionPermissions.View]);
        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());

        var createdResponse = await client.PostAsJsonAsync("/api/transactions", fixture.Request("TXN-REVERSE-SELF-0001"));
        var created = await createdResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(created);
        await client.PostAsync($"/api/transactions/{created.Id}/submit", null);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var approveResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Approved for self-reversal test." });
        Assert.Equal(HttpStatusCode.OK, approveResponse.StatusCode);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var requestResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/reverse",
            new { reason = "Reversal requested then self-approved.", idempotencyKey = "idem-reversal-self-0001" });
        var requested = await requestResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(requested);

        var approval = await client.PostAsJsonAsync(
            $"/api/transactions/{requested.Id}/approve", new { reason = "Improper self-approval." });
        Assert.Equal(HttpStatusCode.Forbidden, approval.StatusCode);

        using var scope = fixture.App.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var storedOriginal = await db.FinancialTransactions.SingleAsync(item => item.Id == created.Id);
        var storedReversal = await db.FinancialTransactions.SingleAsync(item => item.Id == requested.Id);
        Assert.Equal(TransactionStatus.Posted, storedOriginal.Status);
        Assert.Equal(TransactionStatus.PendingApproval, storedReversal.Status);
        Assert.Equal(1, await db.JournalEntries.CountAsync());
        Assert.Equal(0, await db.TransactionApprovals.CountAsync(item => item.Decision == "REVERSED"));
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Original_creator_cannot_approve_a_reversal_requested_by_another_user()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.Approve, TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.Approve, TransactionPermissions.Reverse, TransactionPermissions.View]);
        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());

        var createdResponse = await client.PostAsJsonAsync("/api/transactions", fixture.Request("TXN-REVERSE-ORIGINAL-0001"));
        var created = await createdResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(created);
        await client.PostAsync($"/api/transactions/{created.Id}/submit", null);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var approveResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Approved for original-creator denial test." });
        Assert.Equal(HttpStatusCode.OK, approveResponse.StatusCode);

        var requestResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/reverse",
            new { reason = "Reversal requested by checker.", idempotencyKey = "idem-reversal-original-0001" });
        var requested = await requestResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(requested);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var approval = await client.PostAsJsonAsync(
            $"/api/transactions/{requested.Id}/approve", new { reason = "Original creator approval attempt." });
        Assert.Equal(HttpStatusCode.Forbidden, approval.StatusCode);

        using var scope = fixture.App.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Equal(TransactionStatus.Posted,
            (await db.FinancialTransactions.SingleAsync(item => item.Id == created.Id)).Status);
        Assert.Equal(TransactionStatus.PendingApproval,
            (await db.FinancialTransactions.SingleAsync(item => item.Id == requested.Id)).Status);
        Assert.Equal(1, await db.JournalEntries.CountAsync());
        Assert.Equal(0, await db.TransactionApprovals.CountAsync(item => item.Decision == "REVERSED"));
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Import_preview_executes_valid_rows_and_reports_invalid_rows()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.Approve, TransactionPermissions.View, "accounting.view"],
            uploaderPermissions:
            [
                TransactionPermissions.ImportCreate,
                TransactionPermissions.ImportExecute,
                TransactionPermissions.ImportView,
                TransactionPermissions.View
            ]);

        const string csv =
            "SourceReference,Type,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration,FeeMinorUnits,TaxMinorUnits\n" +
            "IMP-VALID-0001,Cash Deposit,10000,TZS,1000,2000,2026-11-27,IMPREF-1,Valid row,0,0\n" +
            "IMP-INVALID-0001,Cash Deposit,5000,TZS,9999,2000,2026-11-27,IMPREF-2,Invalid ledger,0,0\n";

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.UploaderId.ToString());
        var batch = await UploadPreviewAsync(client, csv);
        Assert.Equal(2, batch.TotalRows);
        Assert.Equal(1, batch.ValidRows);
        Assert.Equal(1, batch.InvalidRows);
        Assert.Equal("INVALID", batch.Rows.Single(row => row.SourceReference == "IMP-INVALID-0001").Status);

        var executeResponse = await client.PostAsync($"/api/imports/transactions/{batch.Id}/execute", null);
        Assert.Equal(HttpStatusCode.OK, executeResponse.StatusCode);
        var executed = await executeResponse.Content.ReadFromJsonAsync<ImportBatchView>();
        Assert.NotNull(executed);
        Assert.Equal(1, executed.ImportedRows);
        Assert.Equal(ImportStatus.PartiallyCompleted, executed.Status);
        Assert.NotNull(executed.Rows.Single(row => row.SourceReference == "IMP-VALID-0001").TransactionId);

        var transactionsResponse = await client.GetAsync("/api/transactions");
        var transactions = await transactionsResponse.Content.ReadFromJsonAsync<List<TransactionView>>();
        Assert.NotNull(transactions);
        Assert.Single(transactions);
        Assert.Equal("IMP-VALID-0001", transactions[0].SourceReference);
        Assert.Equal(TransactionStatus.PendingApproval, transactions[0].Status);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var approveResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{transactions[0].Id}/approve", new { reason = "Approved imported row for controlled test." });
        Assert.True(approveResponse.StatusCode == HttpStatusCode.OK, await approveResponse.Content.ReadAsStringAsync());

        using var scope = fixture.App.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Equal(2, await db.JournalLines.CountAsync());
        Assert.True(await db.AuditEvents.AnyAsync(audit =>
            audit.Action == "transaction-import-executed" &&
            audit.Outcome == "partial" &&
            audit.EntityType == "ImportBatch" &&
            audit.EntityId == batch.Id.ToString() &&
            audit.CorrelationId == batch.Reference));
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Import_preview_rejects_ambiguous_active_ledger_codes()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.View],
            uploaderPermissions: [TransactionPermissions.ImportCreate, TransactionPermissions.ImportView]);
        const string csv =
            "SourceReference,Type,Category,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration,FeeMinorUnits,TaxMinorUnits\n" +
            "AMBIGUOUS-PREVIEW,Cash Deposit,Client Transaction,10000,TZS,1000,2000,2026-11-27,AMBIGUOUS-PREVIEW-REF,Ambiguous preview row,0,0\n";

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.UploaderId.ToString());
        using (var scope = fixture.App.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var original = await db.CoaLedgers.SingleAsync(item =>
                item.InstitutionId == fixture.InstitutionId && item.Code == "1000");
            db.CoaLedgers.Add(new CoaLedger
            {
                Id = Guid.NewGuid(),
                InstitutionId = fixture.InstitutionId,
                GroupId = original.GroupId,
                Name = "Duplicate synthetic cash",
                Code = "1000",
                IsActive = true,
                CreatedAt = DateTimeOffset.UtcNow
            });
            await db.SaveChangesAsync();
        }

        using var response = await PostImportPreviewAsync(client, csv);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<Dictionary<string, string>>();
        Assert.Equal(
            "Active ledger codes are configured more than once: 1000. Resolve the configuration before importing.",
            body?["message"]);

        using var verifyScope = fixture.App.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Equal(0, await verifyDb.ImportBatches.CountAsync());
        Assert.Equal(0, await verifyDb.ImportRows.CountAsync());
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Import_execution_rejects_ambiguous_active_ledger_codes_before_creating_transactions()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.View],
            uploaderPermissions:
            [
                TransactionPermissions.ImportCreate,
                TransactionPermissions.ImportExecute,
                TransactionPermissions.ImportView,
                TransactionPermissions.View
            ]);
        const string csv =
            "SourceReference,Type,Category,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration,FeeMinorUnits,TaxMinorUnits\n" +
            "AMBIGUOUS-EXECUTE,Cash Deposit,Client Transaction,10000,TZS,1000,2000,2026-11-27,AMBIGUOUS-EXECUTE-REF,Ambiguous execution row,0,0\n";

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.UploaderId.ToString());
        var batch = await UploadPreviewAsync(client, csv);
        Assert.Equal(1, batch.ValidRows);

        using (var scope = fixture.App.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var original = await db.CoaLedgers.SingleAsync(item =>
                item.InstitutionId == fixture.InstitutionId && item.Code == "1000");
            db.CoaLedgers.Add(new CoaLedger
            {
                Id = Guid.NewGuid(),
                InstitutionId = fixture.InstitutionId,
                GroupId = original.GroupId,
                Name = "Duplicate synthetic cash",
                Code = "1000",
                IsActive = true,
                CreatedAt = DateTimeOffset.UtcNow
            });
            await db.SaveChangesAsync();
        }

        var response = await client.PostAsync($"/api/imports/transactions/{batch.Id}/execute", null);
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<Dictionary<string, string>>();
        Assert.Equal(
            "Active ledger codes are configured more than once: 1000. Resolve the configuration before importing.",
            body?["message"]);

        using var verifyScope = fixture.App.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Equal(0, await verifyDb.FinancialTransactions.CountAsync());
        Assert.Equal(0, await verifyDb.ImportRows.CountAsync(row => row.Status == "IMPORTED"));
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Import_row_correction_rejects_ambiguous_active_ledger_codes()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.View],
            uploaderPermissions: [TransactionPermissions.ImportCreate, TransactionPermissions.ImportView]);
        const string csv =
            "SourceReference,Type,Category,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration\n" +
            "AMBIGUOUS-CORRECTION,Cash Deposit,Client Transaction,10000,TZS,1000,2000,2026-11-27,AMBIGUOUS-CORRECTION-REF,Ambiguous correction row\n";

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.UploaderId.ToString());
        var batch = await UploadPreviewAsync(client, csv);
        var row = Assert.Single(batch.Rows);

        using (var scope = fixture.App.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var original = await db.CoaLedgers.SingleAsync(item =>
                item.InstitutionId == fixture.InstitutionId && item.Code == "1000");
            db.CoaLedgers.Add(new CoaLedger
            {
                Id = Guid.NewGuid(),
                InstitutionId = fixture.InstitutionId,
                GroupId = original.GroupId,
                Name = "Duplicate synthetic cash",
                Code = "1000",
                IsActive = true,
                CreatedAt = DateTimeOffset.UtcNow
            });
            await db.SaveChangesAsync();
        }

        var response = await PatchImportRowAsync(client, batch.Id, row.Id,
            new UpdateImportRowRequest(null, null, null, null, "1000", null, null, null));
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<Dictionary<string, string>>();
        Assert.Equal(
            "Active ledger codes are configured more than once: 1000. Resolve the configuration before importing.",
            body?["message"]);

        using var verifyScope = fixture.App.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var stored = await verifyDb.ImportRows.SingleAsync(item => item.Id == row.Id);
        Assert.Equal("VALID", stored.Status);
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Import_row_correction_revalidates_and_recalculates_counts()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.View, "accounting.view"],
            uploaderPermissions: [TransactionPermissions.ImportCreate, TransactionPermissions.ImportView]);
        const string csv =
            "SourceReference,Type,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration\n" +
            "CORRECT-VALID-0001,Cash Deposit,10000,TZS,1000,2000,2026-11-27,CORRECTREF-1,Valid row\n" +
            "CORRECT-INVALID-0001,Cash Deposit,5000,TZS,9999,2000,2026-11-27,CORRECTREF-2,Invalid ledger\n";

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.UploaderId.ToString());
        var batch = await UploadPreviewAsync(client, csv);
        var invalidRow = batch.Rows.Single(row => row.SourceReference == "CORRECT-INVALID-0001");
        Assert.Equal("INVALID", invalidRow.Status);

        var response = await PatchImportRowAsync(client, batch.Id, invalidRow.Id,
            new UpdateImportRowRequest(null, null, null, null, "1000", null, null, null));
        Assert.True(response.StatusCode == HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        var corrected = await response.Content.ReadFromJsonAsync<ImportBatchView>();
        Assert.NotNull(corrected);
        Assert.Equal(2, corrected.ValidRows);
        Assert.Equal(0, corrected.InvalidRows);
        var correctedRow = corrected.Rows.Single(row => row.SourceReference == "CORRECT-INVALID-0001");
        Assert.Equal("VALID", correctedRow.Status);
        Assert.Empty(correctedRow.Errors);

        using var scope = fixture.App.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.True(await db.AuditEvents.AnyAsync(audit =>
            audit.Action == "transaction-import-row-corrected" &&
            audit.EntityType == "ImportRow" &&
            audit.EntityId == invalidRow.Id.ToString() &&
            audit.CorrelationId == batch.Id.ToString()));
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Duplicate_source_reference_correction_is_rejected_by_validation()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.View],
            uploaderPermissions: [TransactionPermissions.ImportCreate, TransactionPermissions.ImportView]);
        const string csv =
            "SourceReference,Type,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration\n" +
            "DUP-FIRST-0001,Cash Deposit,10000,TZS,1000,2000,2026-11-27,DUPREF-1,First row\n" +
            "DUP-SECOND-0001,Cash Deposit,5000,TZS,9999,2000,2026-11-27,DUPREF-2,Second row\n";

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.UploaderId.ToString());
        var batch = await UploadPreviewAsync(client, csv);
        var secondRow = batch.Rows.Single(row => row.SourceReference == "DUP-SECOND-0001");

        var response = await PatchImportRowAsync(client, batch.Id, secondRow.Id,
            new UpdateImportRowRequest("DUP-FIRST-0001", null, null, null, "1000", null, null, null));
        Assert.True(response.StatusCode == HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        var corrected = await response.Content.ReadFromJsonAsync<ImportBatchView>();
        Assert.NotNull(corrected);
        Assert.Equal(1, corrected.ValidRows);
        Assert.Equal(1, corrected.InvalidRows);
        var duplicateRow = corrected.Rows.Single(row => row.Id == secondRow.Id);
        Assert.Equal("INVALID", duplicateRow.Status);
        Assert.Contains(duplicateRow.Errors, error => error == "Source reference already exists.");
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Import_row_correction_is_rejected_after_execution()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.View],
            uploaderPermissions:
            [
                TransactionPermissions.ImportCreate,
                TransactionPermissions.ImportExecute,
                TransactionPermissions.ImportView
            ]);
        const string csv =
            "SourceReference,Type,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration\n" +
            "EXECUTED-0001,Cash Deposit,10000,TZS,1000,2000,2026-11-27,EXECREF-1,Executed row\n";

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.UploaderId.ToString());
        var batch = await UploadPreviewAsync(client, csv);
        var executeResponse = await client.PostAsync($"/api/imports/transactions/{batch.Id}/execute", null);
        Assert.Equal(HttpStatusCode.OK, executeResponse.StatusCode);

        var response = await PatchImportRowAsync(client, batch.Id, batch.Rows[0].Id,
            new UpdateImportRowRequest("EXECUTED-CORRECTED-0001", null, null, null, "1000", null, null, null));
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Import_row_correction_requires_import_create_permission()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.View],
            uploaderPermissions: [TransactionPermissions.ImportCreate, TransactionPermissions.ImportView]);
        const string csv =
            "SourceReference,Type,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration\n" +
            "FORBIDDEN-0001,Cash Deposit,10000,TZS,1000,2000,2026-11-27,FORBIDDENREF-1,Forbidden correction\n";

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.UploaderId.ToString());
        var batch = await UploadPreviewAsync(client, csv);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var response = await PatchImportRowAsync(client, batch.Id, batch.Rows[0].Id,
            new UpdateImportRowRequest("FORBIDDEN-CORRECTED-0001", null, null, null, "1000", null, null, null));
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Journal_lines_can_be_filtered_to_one_transaction()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.View],
            checkerPermissions:
            [
                TransactionPermissions.Approve,
                TransactionPermissions.View,
                "accounting.view"
            ]);

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var firstResponse = await client.PostAsJsonAsync("/api/transactions", fixture.Request("JOURNAL-FILTER-0001"));
        var first = await firstResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(first);
        await client.PostAsync($"/api/transactions/{first.Id}/submit", null);
        var secondResponse = await client.PostAsJsonAsync("/api/transactions", fixture.Request("JOURNAL-FILTER-0002"));
        var second = await secondResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(second);
        await client.PostAsync($"/api/transactions/{second.Id}/submit", null);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var firstApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{first.Id}/approve", new { reason = "Approved first filtered transaction." });
        Assert.Equal(HttpStatusCode.OK, firstApproval.StatusCode);
        var secondApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{second.Id}/approve", new { reason = "Approved second filtered transaction." });
        Assert.Equal(HttpStatusCode.OK, secondApproval.StatusCode);

        var filteredResponse = await client.GetAsync($"/api/accounting/journal-lines?transactionId={first.Id}");
        Assert.Equal(HttpStatusCode.OK, filteredResponse.StatusCode);
        var filtered = await filteredResponse.Content.ReadFromJsonAsync<List<JournalLineView>>();
        Assert.NotNull(filtered);
        Assert.Equal(2, filtered.Count);
        Assert.All(filtered, line => Assert.Equal(first.Number, line.TransactionNumber));

        var allResponse = await client.GetAsync("/api/accounting/journal-lines");
        var all = await allResponse.Content.ReadFromJsonAsync<List<JournalLineView>>();
        Assert.NotNull(all);
        Assert.Equal(4, all.Count);
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Import_execution_preflight_blocks_duplicate_references_before_creating_transactions()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.View],
            uploaderPermissions:
            [
                TransactionPermissions.ImportCreate,
                TransactionPermissions.ImportExecute,
                TransactionPermissions.ImportView,
                TransactionPermissions.View
            ]);
        const string csv =
            "SourceReference,Type,Category,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration,FeeMinorUnits,TaxMinorUnits\n" +
            "PREFLIGHT-A,Cash Deposit,Client Transaction,10000,TZS,1000,2000,2026-11-27,PREFLIGHTREF-1,First row,0,0\n" +
            "PREFLIGHT-B,Cash Deposit,Client Transaction,5000,TZS,1000,2000,2026-11-27,PREFLIGHTREF-2,Second row,0,0\n";

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.UploaderId.ToString());
        var batch = await UploadPreviewAsync(client, csv);
        Assert.Equal(2, batch.ValidRows);

        using (var scope = fixture.App.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var rows = await db.ImportRows
                .Where(row => row.BatchId == batch.Id)
                .OrderBy(row => row.RowNumber)
                .ToListAsync();
            Assert.Equal(2, rows.Count);
            rows[1].SourceReference = rows[0].SourceReference;
            foreach (var row in rows)
            {
                row.Status = "VALID";
                row.ErrorsJson = "[]";
            }
            await db.SaveChangesAsync();
        }

        var response = await client.PostAsync($"/api/imports/transactions/{batch.Id}/execute", null);
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<Dictionary<string, string>>();
        Assert.Equal("Duplicate source references must be corrected before execution.", body?["message"]);

        using var verifyScope = fixture.App.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Equal(0, await verifyDb.FinancialTransactions.CountAsync());
        Assert.Equal(0, await verifyDb.ImportRows.CountAsync(row => row.Status == "IMPORTED"));
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Import_execution_uses_mapped_metadata_for_created_transactions()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.View],
            uploaderPermissions:
            [
                TransactionPermissions.ImportCreate,
                TransactionPermissions.ImportExecute,
                TransactionPermissions.ImportView,
                TransactionPermissions.View
            ]);
        const string csv =
            "SourceReference,Type,Category,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration,FeeMinorUnits,TaxMinorUnits\n" +
            "MAPPED-0001,Cash Deposit,Synthetic Category,12000,TZS,1000,2000,2026-11-27,MAPPED-REF-1,Mapped synthetic row,0,0\n";

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.UploaderId.ToString());
        var batch = await UploadPreviewAsync(client, csv);
        var previewed = Assert.Single(batch.Rows);
        Assert.Equal("Synthetic Category", previewed.Category);
        Assert.Equal("MAPPED-REF-1", previewed.Reference);
        Assert.Equal(0, previewed.FeeMinorUnits);
        Assert.Equal(0, previewed.TaxMinorUnits);

        var executeResponse = await client.PostAsync($"/api/imports/transactions/{batch.Id}/execute", null);
        Assert.Equal(HttpStatusCode.OK, executeResponse.StatusCode);

        var transactionsResponse = await client.GetAsync("/api/transactions");
        var transactions = await transactionsResponse.Content.ReadFromJsonAsync<List<TransactionView>>();
        Assert.NotNull(transactions);
        var transaction = Assert.Single(transactions);
        Assert.Equal("MAPPED-0001", transaction.SourceReference);
        Assert.Equal("Synthetic Category", transaction.Category);
        Assert.Equal("MAPPED-REF-1", transaction.Reference);
        Assert.Equal(0, transaction.FeeMinorUnits);
        Assert.Equal(0, transaction.TaxMinorUnits);
        Assert.Equal(TransactionStatus.PendingApproval, transaction.Status);
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Approval_rejects_a_transaction_when_a_posting_ledger_is_inactive()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.Approve, TransactionPermissions.View, "accounting.view"]);

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var createResponse = await client.PostAsJsonAsync("/api/transactions", fixture.Request("INACTIVE-LEDGER-0001"));
        var created = await createResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(created);
        var submitResponse = await client.PostAsync($"/api/transactions/{created.Id}/submit", null);
        Assert.Equal(HttpStatusCode.OK, submitResponse.StatusCode);

        using (var scope = fixture.App.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var ledger = await db.CoaLedgers.SingleAsync(item =>
                item.InstitutionId == fixture.InstitutionId && item.Code == "1000");
            ledger.IsActive = false;
            await db.SaveChangesAsync();
        }

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var approveResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Approval after ledger deactivation." });
        Assert.Equal(HttpStatusCode.Conflict, approveResponse.StatusCode);
        var body = await approveResponse.Content.ReadFromJsonAsync<Dictionary<string, string>>();
        Assert.Equal("A posting ledger is no longer available in the approved chart of accounts.", body?["message"]);

        using var verifyScope = fixture.App.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var stored = await verifyDb.FinancialTransactions.SingleAsync(item => item.Id == created.Id);
        Assert.Equal(TransactionStatus.PendingApproval, stored.Status);
        Assert.Equal(0, await verifyDb.JournalEntries.CountAsync());
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Branch_scoped_checker_cannot_approve_or_reject_outside_granted_branch()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.Approve, TransactionPermissions.View, "accounting.view"],
            branchScopedGrants: true);

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var createdResponse = await client.PostAsJsonAsync("/api/transactions", fixture.Request("TXN-SCOPE-0001"));
        var created = await createdResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(created);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/transactions/{created.Id}/submit", null)).StatusCode);

        using (var scope = fixture.App.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            await ReassignUserGrantsAsync(db, fixture.InstitutionId, fixture.CheckerId, fixture.OtherBranchId);
        }

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var approveResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Cross-branch approval attempt." });
        Assert.Equal(HttpStatusCode.Forbidden, approveResponse.StatusCode);

        var rejectResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/reject", new { reason = "Cross-branch rejection attempt." });
        Assert.Equal(HttpStatusCode.Forbidden, rejectResponse.StatusCode);

        using var verifyScope = fixture.App.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var stored = await verifyDb.FinancialTransactions.SingleAsync(item => item.Id == created.Id);
        Assert.Equal(TransactionStatus.PendingApproval, stored.Status);
        Assert.Equal(0, await verifyDb.JournalEntries.CountAsync());
        Assert.True(await verifyDb.AuditEvents.AnyAsync(audit =>
            audit.Action == "transaction-approved" && audit.Outcome == "denied" &&
            audit.EntityType == "FinancialTransaction" && audit.EntityId == created.Id.ToString()));
        Assert.True(await verifyDb.AuditEvents.AnyAsync(audit =>
            audit.Action == "transaction-rejected" && audit.Outcome == "denied"));
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Branch_scoped_checker_cannot_reverse_outside_granted_branch()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.View],
            checkerPermissions:
            [
                TransactionPermissions.Approve,
                TransactionPermissions.Reverse,
                TransactionPermissions.View,
                "accounting.view"
            ],
            branchScopedGrants: true);

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var createdResponse = await client.PostAsJsonAsync("/api/transactions", fixture.Request("TXN-REVERSE-SCOPE-0001"));
        var created = await createdResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(created);
        await client.PostAsync($"/api/transactions/{created.Id}/submit", null);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var approveResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Approved inside granted branch." });
        Assert.Equal(HttpStatusCode.OK, approveResponse.StatusCode);

        using (var scope = fixture.App.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            await ReassignUserGrantsAsync(db, fixture.InstitutionId, fixture.CheckerId, fixture.OtherBranchId);
        }

        var reverseResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/reverse",
            new { reason = "Cross-branch reversal attempt.", idempotencyKey = "idem-cross-branch-reversal" });
        Assert.Equal(HttpStatusCode.Forbidden, reverseResponse.StatusCode);

        using var verifyScope = fixture.App.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var stored = await verifyDb.FinancialTransactions.SingleAsync(item => item.Id == created.Id);
        Assert.Equal(TransactionStatus.Posted, stored.Status);
        Assert.Null(stored.ReversedById);
        Assert.Equal(0, await verifyDb.TransactionApprovals.CountAsync(item => item.Decision == "REVERSED"));
        var balances = await verifyDb.LedgerBalances.ToListAsync();
        Assert.Equal(0, balances.Sum(item => item.NetMinorUnits));
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Branch_scoped_reads_exclude_out_of_scope_records_and_reconciliation()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions:
            [
                TransactionPermissions.Create,
                TransactionPermissions.View,
                "accounting.view"
            ],
            checkerPermissions:
            [
                TransactionPermissions.Approve,
                TransactionPermissions.View,
                "accounting.view"
            ],
            branchScopedGrants: true);

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var createdResponse = await client.PostAsJsonAsync("/api/transactions", fixture.Request("TXN-READ-SCOPE-0001"));
        var created = await createdResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(created);
        await client.PostAsync($"/api/transactions/{created.Id}/submit", null);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var approveResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Approved for scoped reads." });
        Assert.Equal(HttpStatusCode.OK, approveResponse.StatusCode);

        using (var scope = fixture.App.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            await ReassignUserGrantsAsync(db, fixture.InstitutionId, fixture.MakerId, fixture.OtherBranchId);
        }

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var transactionsResponse = await client.GetAsync("/api/transactions");
        var transactions = await transactionsResponse.Content.ReadFromJsonAsync<List<TransactionView>>();
        Assert.NotNull(transactions);
        Assert.Empty(transactions);

        var journalResponse = await client.GetAsync("/api/accounting/journal-lines");
        var journalLines = await journalResponse.Content.ReadFromJsonAsync<List<JournalLineView>>();
        Assert.NotNull(journalLines);
        Assert.Empty(journalLines);

        var reconciliationResponse = await client.GetAsync("/api/accounting/reconciliation");
        Assert.Equal(HttpStatusCode.Forbidden, reconciliationResponse.StatusCode);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var inScopeResponse = await client.GetAsync("/api/transactions");
        var inScope = await inScopeResponse.Content.ReadFromJsonAsync<List<TransactionView>>();
        Assert.NotNull(inScope);
        Assert.Contains(inScope, item => item.Id == created.Id);
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Branch_scoped_import_execution_cannot_cross_branch_boundary()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.View],
            uploaderPermissions:
            [
                TransactionPermissions.ImportCreate,
                TransactionPermissions.ImportExecute,
                TransactionPermissions.ImportView,
                TransactionPermissions.View
            ],
            branchScopedGrants: true);
        const string csv =
            "SourceReference,Type,Category,AmountMinorUnits,Currency,DebitLedgerCode,CreditLedgerCode,ValueDate,Reference,Narration,FeeMinorUnits,TaxMinorUnits\n" +
            "SCOPE-IMPORT-0001,Cash Deposit,Client Transaction,10000,TZS,1000,2000,2026-11-27,SCOPE-REF-1,Scoped synthetic row,0,0\n";

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.UploaderId.ToString());
        var batch = await UploadPreviewAsync(client, csv);

        using (var scope = fixture.App.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            await ReassignUserGrantsAsync(db, fixture.InstitutionId, fixture.UploaderId, fixture.OtherBranchId);
        }

        var executeResponse = await client.PostAsync($"/api/imports/transactions/{batch.Id}/execute", null);
        Assert.Equal(HttpStatusCode.NotFound, executeResponse.StatusCode);
        var detailResponse = await client.GetAsync($"/api/imports/transactions/{batch.Id}");
        Assert.Equal(HttpStatusCode.NotFound, detailResponse.StatusCode);

        using var verifyScope = fixture.App.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Equal(0, await verifyDb.FinancialTransactions.CountAsync());
        Assert.Equal(ImportStatus.Preview, (await verifyDb.ImportBatches.SingleAsync()).Status);
        Assert.True(await verifyDb.AuditEvents.AnyAsync(audit =>
            audit.Action == "transaction-import-executed" && audit.Outcome == "not-found"));
        await fixture.App.DisposeAsync();
    }

    private static async Task ReassignUserGrantsAsync(
        EnterpriseDbContext db, Guid institutionId, Guid userId, Guid branchId)
    {
        var roleIds = await db.UserRoles
            .Where(membership => membership.UserId == userId)
            .Select(membership => membership.RoleId)
            .ToListAsync();
        var grants = await db.RoleAccessGrants
            .Where(grant => grant.InstitutionId == institutionId && roleIds.Contains(grant.RoleId))
            .ToListAsync();
        foreach (var grant in grants)
        {
            grant.InstitutionWide = false;
            grant.BranchId = branchId;
        }
        await db.SaveChangesAsync();
    }

    private static async Task<ImportBatchView> UploadPreviewAsync(HttpClient client, string csv)
    {
        using var response = await PostImportPreviewAsync(client, csv);
        Assert.True(response.StatusCode == HttpStatusCode.Created, await response.Content.ReadAsStringAsync());
        var batch = await response.Content.ReadFromJsonAsync<ImportBatchView>();
        Assert.NotNull(batch);
        return batch;
    }

    private static async Task<HttpResponseMessage> PostImportPreviewAsync(HttpClient client, string csv)
    {
        var tokenResponse = await client.GetAsync("/api/antiforgery/token");
        tokenResponse.EnsureSuccessStatusCode();
        tokenResponse.Headers.TryGetValues("Set-Cookie", out var cookieValues);
        Assert.True(
            cookieValues?.Any(value => value.Contains(".AimscamsCsrf", StringComparison.Ordinal)) == true,
            $"CSRF cookie was not issued: {string.Join(" | ", cookieValues ?? [])}");
        var tokenBody = await tokenResponse.Content.ReadFromJsonAsync<Dictionary<string, string>>();
        var token = tokenBody?["token"] ?? throw new InvalidOperationException("CSRF token was not issued.");

        using var form = new MultipartFormDataContent();
        form.Add(new ByteArrayContent(System.Text.Encoding.UTF8.GetBytes(csv)), "file", "transactions.csv");
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/imports/transactions") { Content = form };
        request.Headers.Add("RequestVerificationToken", token);
        return await client.SendAsync(request);
    }

    private static Task<HttpResponseMessage> PatchImportRowAsync(
        HttpClient client, Guid batchId, Guid rowId, UpdateImportRowRequest request)
    {
        var message = new HttpRequestMessage(HttpMethod.Patch,
            $"/api/imports/transactions/{batchId}/rows/{rowId}")
        {
            Content = JsonContent.Create(request)
        };
        return client.SendAsync(message);
    }

    private static async Task<Fixture> NewFixtureAsync(
        string[] makerPermissions,
        string[] checkerPermissions,
        string[]? uploaderPermissions = null,
        bool branchScopedGrants = false,
        Guid? checkerGrantBranchId = null,
        Guid? makerGrantBranchId = null,
        Guid? uploaderGrantBranchId = null)
    {
        var database = Guid.NewGuid().ToString();
        var institution = Guid.NewGuid();
        var makerId = Guid.NewGuid();
        var checkerId = Guid.NewGuid();
        var uploaderId = Guid.NewGuid();
        var makerRole = Guid.NewGuid();
        var checkerRole = Guid.NewGuid();
        var uploaderRole = Guid.NewGuid();
        var debitLedger = Guid.NewGuid();
        var creditLedger = Guid.NewGuid();
        var incomeLedger = Guid.NewGuid();
        var group = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var otherBranchId = Guid.NewGuid();

        var app = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            builder.ConfigureServices(services =>
            {
                services.AddDataProtection().UseEphemeralDataProtectionProvider();
                services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
                services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(database));
                services.AddTransient<IStartupFilter, SyntheticIdentityFilter>();
            }));

        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.AddRange(
                new StaffUser { Id = makerId, InstitutionId = institution, NormalizedUserName = "MAKER" },
                new StaffUser { Id = checkerId, InstitutionId = institution, NormalizedUserName = "CHECKER" },
                new StaffUser { Id = uploaderId, InstitutionId = institution, NormalizedUserName = "UPLOADER" });
            db.UserRoles.AddRange(
                new IdentityUserRole<Guid> { UserId = makerId, RoleId = makerRole },
                new IdentityUserRole<Guid> { UserId = checkerId, RoleId = checkerRole },
                new IdentityUserRole<Guid> { UserId = uploaderId, RoleId = uploaderRole });
            db.Branches.AddRange(
                new Branch
                {
                    Id = branchId,
                    InstitutionId = institution,
                    Name = "Synthetic main branch",
                    Code = "MAIN",
                    Region = "Synthetic region",
                    IsDefault = true,
                    IsActive = true
                },
                new Branch
                {
                    Id = otherBranchId,
                    InstitutionId = institution,
                    Name = "Synthetic other branch",
                    Code = "OTHER",
                    Region = "Synthetic region",
                    IsActive = true
                });
            db.TellerInfos.AddRange(
                SyntheticTeller(makerId, institution, branchId),
                SyntheticTeller(checkerId, institution, branchId),
                SyntheticTeller(uploaderId, institution, branchId));

            RoleAccessGrant Grant(Guid roleId, string permission, Guid? grantBranchId) => new()
            {
                Id = Guid.NewGuid(),
                RoleId = roleId,
                InstitutionId = institution,
                InstitutionWide = !branchScopedGrants,
                BranchId = branchScopedGrants ? grantBranchId ?? branchId : null,
                Permission = permission
            };

            db.RoleAccessGrants.AddRange(
                makerPermissions.Select(permission => Grant(makerRole, permission, makerGrantBranchId))
                .Concat(checkerPermissions.Select(permission => Grant(checkerRole, permission, checkerGrantBranchId)))
                .Concat((uploaderPermissions ?? []).Select(permission => Grant(uploaderRole, permission, uploaderGrantBranchId))));
            db.CoaGroups.Add(new CoaGroup
            {
                Id = group,
                InstitutionId = institution,
                Name = "Test group",
                Code = "TG",
                GroupType = "Asset"
            });
            db.CoaLedgers.AddRange(
                new CoaLedger { Id = debitLedger, InstitutionId = institution, GroupId = group, Name = "Cash", Code = "1000" },
                new CoaLedger { Id = creditLedger, InstitutionId = institution, GroupId = group, Name = "Capital", Code = "2000" });
            await db.SaveChangesAsync();
        }

        return new Fixture(
            app, institution, makerId, checkerId, uploaderId,
            debitLedger, creditLedger, incomeLedger, group, branchId, otherBranchId);
    }

    private static TellerInfo SyntheticTeller(Guid userId, Guid institutionId, Guid branchId) => new()
    {
        Id = Guid.NewGuid(),
        UserId = userId,
        InstitutionId = institutionId,
        BranchId = branchId,
        TellerName = "Synthetic teller",
        GeneralLedgerId = Guid.Empty,
        OverageLedgerId = Guid.Empty,
        ShortageLedgerId = Guid.Empty
    };

    private sealed class Fixture(
        WebApplicationFactory<Program> app,
        Guid institution,
        Guid makerId,
        Guid checkerId,
        Guid uploaderId,
        Guid debitLedger,
        Guid creditLedger,
        Guid incomeLedger,
        Guid groupId,
        Guid branchId,
        Guid otherBranchId) : IAsyncDisposable
    {
        public WebApplicationFactory<Program> App { get; } = app;
        public Guid InstitutionId { get; } = institution;
        public Guid MakerId { get; } = makerId;
        public Guid CheckerId { get; } = checkerId;
        public Guid UploaderId { get; } = uploaderId;
        public Guid DebitLedger { get; } = debitLedger;
        public Guid CreditLedger { get; } = creditLedger;
        public Guid IncomeLedger { get; } = incomeLedger;
        public Guid GroupId { get; } = groupId;
        public Guid BranchId { get; } = branchId;
        public Guid OtherBranchId { get; } = otherBranchId;

        public CreateTransactionRequest Request(string sourceReference) => new(
            "Cash Deposit",
            "Client Transaction",
            10_000,
            "TZS",
            0,
            0,
            $"REF-{sourceReference}",
            "Controlled test transaction",
            "2026-11-27",
            sourceReference,
            $"idem-{sourceReference}",
            [
                new PostingLineInput(DebitLedger, 10_000, 0),
                new PostingLineInput(CreditLedger, 0, 10_000)
            ]);

        public ValueTask DisposeAsync() => App.DisposeAsync();
    }

    private sealed class SyntheticIdentityFilter : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.UseRouting();
            app.Use(async (context, nextMiddleware) =>
            {
                if (Guid.TryParse(context.Request.Headers["X-Test-User"], out var id))
                {
                    context.User = new System.Security.Claims.ClaimsPrincipal(
                        new System.Security.Claims.ClaimsIdentity(
                            [
                                new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.NameIdentifier, id.ToString()),
                                new System.Security.Claims.Claim("amr", "mfa")
                            ],
                            "synthetic"));
                }
                await nextMiddleware();
            });
            next(app);
        };
    }
}
