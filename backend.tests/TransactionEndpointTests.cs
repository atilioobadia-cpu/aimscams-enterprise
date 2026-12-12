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
    [Theory]
    [InlineData(100L, 0L)]
    [InlineData(0L, 100L)]
    public async Task Generic_transaction_rejects_fee_or_tax_without_a_journal_component_mapping(
        long feeMinorUnits,
        long taxMinorUnits)
    {
        await using var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.Approve, TransactionPermissions.View]);
        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());

        var request = fixture.Request("TXN-UNMAPPED-AMOUNT") with
        {
            FeeMinorUnits = feeMinorUnits,
            TaxMinorUnits = taxMinorUnits
        };
        var response = await client.PostAsJsonAsync("/api/transactions", request);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("mapping", await response.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
        using var scope = fixture.App.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Equal(0, await db.FinancialTransactions.CountAsync());
    }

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
    public async Task Latest_loan_repayment_reversal_restores_the_subledger_and_posts_a_linked_journal()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.View, TransactionPermissions.Reverse, "loans.view", "loans.edit"],
            checkerPermissions: [TransactionPermissions.Approve, TransactionPermissions.View, "accounting.view"]);
        var applicationId = Guid.NewGuid();
        var productId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        var incomeGroupId = Guid.NewGuid();
        var loan = new LoanAccount
        {
            Id = loanId,
            InstitutionId = fixture.InstitutionId,
            LoanApplicationId = applicationId,
            BranchId = fixture.BranchId,
            AccountNumber = "LN-REVERSAL-001",
            ClientId = Guid.NewGuid(),
            MemberName = "Reversal test member",
            ProductId = productId,
            ProductName = "Reversal test product",
            LoanOfficerId = fixture.MakerId,
            LoanOfficerName = "Maker",
            Status = "NEW",
            Tenure = 2,
            TenureUnit = "Weeks",
            LoanAmount = 100m,
            ManagementFeeRatePercent = 0m,
            ManagementFeeLedgerId = fixture.IncomeLedger,
            InterestRate = 0m,
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
            RepaymentStrategy = "Charges, Interest and Principal",
            RecalculateInterestOnRepayment = false
        };
        using (var setup = fixture.App.Services.CreateScope())
        {
            var db = setup.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.CoaGroups.Add(new CoaGroup
            {
                Id = incomeGroupId,
                InstitutionId = fixture.InstitutionId,
                Name = "Income",
                Code = "IN",
                GroupType = "Income"
            });
            db.CoaLedgers.Add(new CoaLedger
            {
                Id = fixture.IncomeLedger,
                InstitutionId = fixture.InstitutionId,
                GroupId = incomeGroupId,
                Name = "Interest income",
                Code = "4001"
            });
            db.LoanApplications.Add(new LoanApplication
            {
                Id = applicationId,
                InstitutionId = fixture.InstitutionId,
                ClientId = loan.ClientId,
                MemberName = loan.MemberName,
                ProductId = productId,
                ProductName = loan.ProductName,
                LoanOfficerId = fixture.MakerId,
                LoanOfficerName = "Maker",
                PrincipalAmount = 100m,
                Tenure = 2,
                TenurePeriod = "Weeks",
                InterestRate = 0m,
                InterestRatePeriod = "Month",
                InterestCalculationMethod = "REDUCING_BALANCE_EQUAL_INSTALLMENT",
                Status = "Approved"
            });
            db.LoanAccounts.Add(loan);
            await db.SaveChangesAsync();
        }

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var disbursement = new CreateTransactionRequest(
            "Disburse Loan", "Client Transaction", 10_000, "TZS", 0, 0,
            "REVERSAL-DISB-001", "Controlled disbursement", "2026-12-01",
            "REVERSAL-DISB-001", "idem-reversal-disb-001",
            [
                new PostingLineInput(fixture.LoanReceivableLedger, 10_000, 0, "Principal"),
                new PostingLineInput(fixture.DebitLedger, 0, 10_000, "Cash")
            ],
            new LoanPostingInput(loan.Id, "DISBURSEMENT", 10_000, 0, 0, 0, 0));
        var disbursementResponse = await client.PostAsJsonAsync("/api/transactions", disbursement);
        Assert.Equal(HttpStatusCode.Created, disbursementResponse.StatusCode);
        var disbursementView = await disbursementResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(disbursementView);
        Assert.Equal(HttpStatusCode.OK,
            (await client.PostAsync($"/api/transactions/{disbursementView.Id}/submit", null)).StatusCode);
        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        Assert.Equal(HttpStatusCode.OK,
            (await client.PostAsJsonAsync($"/api/transactions/{disbursementView.Id}/approve", new { reason = "Approve test disbursement." })).StatusCode);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var schedule = await client.GetFromJsonAsync<List<LoanScheduleInstallment>>($"/api/access/loan-accounts/{loan.Id}/schedule");
        Assert.NotNull(schedule);
        var firstInstallment = schedule.OrderBy(item => item.Sequence).First();
        const long suspendedInterest = 500;
        var repaymentAmount = firstInstallment.PrincipalDueMinorUnits + suspendedInterest;
        using (var nonAccrualScope = fixture.App.Services.CreateScope())
        {
            var db = nonAccrualScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var loanForNonAccrual = await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
            loanForNonAccrual.NonAccrualSince = firstInstallment.DueDate.AddDays(-1);
            loanForNonAccrual.SuspendedInterestMinorUnits = suspendedInterest;
            var storedInstallment = await db.LoanScheduleInstallments.SingleAsync(item => item.Id == firstInstallment.Id);
            storedInstallment.InterestDueMinorUnits = suspendedInterest;
            await db.SaveChangesAsync();
        }
        firstInstallment.InterestDueMinorUnits = suspendedInterest;
        var repayment = new CreateTransactionRequest(
            "Loan Repayment", "Client Transaction", repaymentAmount, "TZS", 0, 0,
            "REVERSAL-REPAY-001", "Controlled repayment", firstInstallment.DueDate.ToString("yyyy-MM-dd"),
            "REVERSAL-REPAY-001", "idem-reversal-repay-001",
            [
                new PostingLineInput(fixture.DebitLedger, repaymentAmount, 0, "Cash"),
                new PostingLineInput(fixture.LoanReceivableLedger, 0, firstInstallment.PrincipalDueMinorUnits, "Principal"),
                new PostingLineInput(fixture.IncomeLedger, 0, suspendedInterest, "Interest")
            ],
            new LoanPostingInput(loan.Id, "REPAYMENT", firstInstallment.PrincipalDueMinorUnits, suspendedInterest, 0, 0, 0));
        var repaymentResponse = await client.PostAsJsonAsync("/api/transactions", repayment);
        Assert.Equal(HttpStatusCode.Created, repaymentResponse.StatusCode);
        var repaymentView = await repaymentResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(repaymentView);
        Assert.Equal(suspendedInterest, repaymentView.LoanSuspendedInterestMinorUnits);
        Assert.Equal(HttpStatusCode.OK,
            (await client.PostAsync($"/api/transactions/{repaymentView.Id}/submit", null)).StatusCode);
        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        Assert.Equal(HttpStatusCode.OK,
            (await client.PostAsJsonAsync($"/api/transactions/{repaymentView.Id}/approve", new { reason = "Approve test repayment." })).StatusCode);
        using (var repaymentVerifyScope = fixture.App.Services.CreateScope())
        {
            var db = repaymentVerifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            Assert.Equal(0, (await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id)).SuspendedInterestMinorUnits);
            var storedRepayment = await db.FinancialTransactions.SingleAsync(item => item.Id == repaymentView.Id);
            storedRepayment.LoanSuspendedInterestMinorUnits = null;
            await db.SaveChangesAsync();
        }

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var legacyReversalResponse = await client.PostAsJsonAsync($"/api/transactions/{repaymentView.Id}/reverse",
            new { reason = "Legacy repayment without an allocation breakdown.", idempotencyKey = "idem-reversal-legacy-001" });
        Assert.Equal(HttpStatusCode.Conflict, legacyReversalResponse.StatusCode);
        Assert.Contains("no saved suspended-interest allocation", await legacyReversalResponse.Content.ReadAsStringAsync(),
            StringComparison.OrdinalIgnoreCase);
        using (var restoreAllocationScope = fixture.App.Services.CreateScope())
        {
            var db = restoreAllocationScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var storedRepayment = await db.FinancialTransactions.SingleAsync(item => item.Id == repaymentView.Id);
            storedRepayment.LoanSuspendedInterestMinorUnits = suspendedInterest;
            await db.SaveChangesAsync();
        }

        var reversalResponse = await client.PostAsJsonAsync($"/api/transactions/{repaymentView.Id}/reverse",
            new { reason = "Correct the latest test repayment.", idempotencyKey = "idem-reversal-linked-001" });
        Assert.Equal(HttpStatusCode.OK, reversalResponse.StatusCode);
        var reversalView = await reversalResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(reversalView);
        Assert.Equal(loan.Id, reversalView.LoanAccountId);
        Assert.Equal("REPAYMENT_REVERSAL", reversalView.LoanOperation);
        Assert.Equal(repaymentView.Id, reversalView.ReversalOfId);
        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var reversalApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{reversalView.Id}/approve", new { reason = "Approve linked repayment reversal." });
        Assert.Equal(HttpStatusCode.OK, reversalApproval.StatusCode);

        using var verify = fixture.App.Services.CreateScope();
        var verifyDb = verify.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var storedLoan = await verifyDb.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
        var storedInstallments = await verifyDb.LoanScheduleInstallments
            .Where(item => item.LoanAccountId == loan.Id).OrderBy(item => item.Sequence).ToListAsync();
        var postedReversal = await verifyDb.FinancialTransactions.SingleAsync(item => item.Id == reversalView.Id);
        var reversedRepayment = await verifyDb.FinancialTransactions.SingleAsync(item => item.Id == repaymentView.Id);
        var reversalJournal = await verifyDb.JournalEntries.SingleAsync(item => item.TransactionId == reversalView.Id);
        Assert.Equal(TransactionStatus.Posted, postedReversal.Status);
        Assert.Equal(TransactionStatus.Reversed, reversedRepayment.Status);
        Assert.Equal(0, storedLoan.RepaidPrincipalMinorUnits);
        Assert.Equal(10_000, storedLoan.DisbursedPrincipalMinorUnits);
        Assert.Equal(100m, storedLoan.Balance);
        Assert.Equal(suspendedInterest, storedLoan.SuspendedInterestMinorUnits);
        Assert.NotNull(storedLoan.NonAccrualSince);
        Assert.Equal(0, storedInstallments[0].PrincipalPaidMinorUnits);
        Assert.Equal(0, storedInstallments[0].InterestPaidMinorUnits);
        Assert.Equal(3, await verifyDb.JournalEntries.CountAsync(item => item.TransactionId != Guid.Empty));
        Assert.NotNull(reversalJournal.ReversalOfId);
        Assert.Equal(0, reversalJournal.TotalDebitMinorUnits - reversalJournal.TotalCreditMinorUnits);
        Assert.True(await verifyDb.AuditEvents.AnyAsync(item => item.Action == "loan-repayment-reversed"));
    }

    [Fact]
    public async Task Checker_cannot_post_to_a_ledger_whose_parent_group_was_deactivated()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.View],
            checkerPermissions: [TransactionPermissions.Approve, TransactionPermissions.View, "accounting.view"]);

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var createResponse = await client.PostAsJsonAsync("/api/transactions", fixture.Request("TXN-INACTIVE-GROUP-0001"));
        Assert.Equal(HttpStatusCode.Created, createResponse.StatusCode);
        var created = await createResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(created);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/transactions/{created.Id}/submit", null)).StatusCode);

        using (var scope = fixture.App.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var group = await db.CoaGroups.SingleAsync(item => item.Id == fixture.GroupId);
            group.IsActive = false;
            await db.SaveChangesAsync();
        }

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var optionsResponse = await client.GetAsync("/api/transactions/posting-options");
        Assert.Equal(HttpStatusCode.OK, optionsResponse.StatusCode);
        var options = await optionsResponse.Content.ReadFromJsonAsync<PostingOptionsView>();
        Assert.NotNull(options);
        Assert.DoesNotContain(options.Ledgers, ledger => ledger.Id == fixture.DebitLedger || ledger.Id == fixture.LoanReceivableLedger);

        var approveResponse = await client.PostAsJsonAsync(
            $"/api/transactions/{created.Id}/approve", new { reason = "Parent COA group is inactive." });
        Assert.Equal(HttpStatusCode.Conflict, approveResponse.StatusCode);
        Assert.Contains("no longer available", await approveResponse.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);

        using var verifyScope = fixture.App.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.False(await verifyDb.JournalEntries.AnyAsync(item => item.TransactionId == created.Id));
        Assert.Equal(TransactionStatus.PendingApproval,
            (await verifyDb.FinancialTransactions.SingleAsync(item => item.Id == created.Id)).Status);
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Loan_repayment_reversal_is_rejected_when_a_later_loan_event_is_posted()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.View, TransactionPermissions.Reverse],
            checkerPermissions: []);
        var loanId = Guid.NewGuid();
        var repaymentId = Guid.NewGuid();
        var now = DateTimeOffset.UtcNow;
        using (var setup = fixture.App.Services.CreateScope())
        {
            var db = setup.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.FinancialTransactions.AddRange(
                new FinancialTransaction
                {
                    Id = repaymentId,
                    InstitutionId = fixture.InstitutionId,
                    BranchId = fixture.BranchId,
                    Number = "TXN-LOAN-OLD-001",
                    Type = "Loan Repayment",
                    Category = "Client Transaction",
                    Status = TransactionStatus.Posted,
                    AmountMinorUnits = 100,
                    LoanAccountId = loanId,
                    LoanOperation = "REPAYMENT",
                    LoanPrincipalMinorUnits = 100,
                    Currency = "TZS",
                    Reference = "OLD-REPAYMENT",
                    Narration = "Earlier posted repayment",
                    ValueDate = new DateOnly(2026, 12, 1),
                    SourceReference = "OLD-REPAYMENT",
                    IdempotencyKey = "idem-old-repayment",
                    RequestFingerprint = "old-repayment-fingerprint",
                    LinesJson = "[]",
                    MakerUserId = fixture.MakerId,
                    PostedAt = now,
                    CreatedAt = now,
                    UpdatedAt = now
                },
                new FinancialTransaction
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = fixture.InstitutionId,
                    BranchId = fixture.BranchId,
                    Number = "TXN-LOAN-LATER-001",
                    Type = "Loan Interest Accrual",
                    Category = "Client Transaction",
                    Status = TransactionStatus.Posted,
                    AmountMinorUnits = 100,
                    LoanAccountId = loanId,
                    LoanOperation = "ACCRUE_INTEREST",
                    LoanInterestMinorUnits = 100,
                    Currency = "TZS",
                    Reference = "LATER-ACCRUAL",
                    Narration = "Later posted loan event",
                    ValueDate = new DateOnly(2026, 12, 2),
                    SourceReference = "LATER-ACCRUAL",
                    IdempotencyKey = "idem-later-accrual",
                    RequestFingerprint = "later-accrual-fingerprint",
                    LinesJson = "[]",
                    MakerUserId = fixture.MakerId,
                    PostedAt = now.AddSeconds(1),
                    CreatedAt = now,
                    UpdatedAt = now
                });
            await db.SaveChangesAsync();
        }

        using var client = fixture.App.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var response = await client.PostAsJsonAsync($"/api/transactions/{repaymentId}/reverse",
            new { reason = "Attempt to reverse an earlier repayment.", idempotencyKey = "idem-old-reversal" });
        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Contains("latest posted loan event", await response.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
        await fixture.App.DisposeAsync();
    }

    [Fact]
    public async Task Synthetic_weekly_loan_can_be_disbursed_quoted_and_repaid_end_to_end()
    {
        var fixture = await NewFixtureAsync(
            makerPermissions: [TransactionPermissions.Create, TransactionPermissions.View, TransactionPermissions.Reverse, "loans.view", "loans.edit"],
            checkerPermissions: [TransactionPermissions.Approve, TransactionPermissions.View, "accounting.view"]);
        var clientId = Guid.NewGuid();
        var productId = Guid.NewGuid();
        var applicationId = Guid.NewGuid();
        var incomeGroupId = Guid.NewGuid();
        var otherIncomeLedgerId = Guid.NewGuid();
        var interestIncomeLedgerId = Guid.NewGuid();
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
            InterestRateType = "Fixed",
            InterestRatePeriod = "Month",
            InterestRateCalculationMethod = "Reducing Balance With Equal Installment",
            RepaymentStrategy = "Charges, Interest and Principal",
            RecalculateInterestOnRepayment = true,
            GracePeriodBeforeArrear = 0,
            DaysBeforeNPA = 30,
            CreatedAt = DateTimeOffset.UtcNow.AddDays(-30),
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
                Name = "Synthetic management fee income",
                Code = "4101"
            });
            db.CoaLedgers.Add(new CoaLedger
            {
                Id = otherIncomeLedgerId,
                InstitutionId = fixture.InstitutionId,
                GroupId = incomeGroupId,
                Name = "Other synthetic income",
                Code = "4102"
            });
            db.CoaLedgers.Add(new CoaLedger
            {
                Id = interestIncomeLedgerId,
                InstitutionId = fixture.InstitutionId,
                GroupId = incomeGroupId,
                Name = "Synthetic interest income",
                Code = "4001"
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
                InterestCalculationMethod = "REDUCING_BALANCE_EQUAL_INSTALLMENT",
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
                new PostingLineInput(fixture.LoanReceivableLedger, 100_007, 0, "Principal"),
                new PostingLineInput(fixture.DebitLedger, 0, 92_006, "Cash"),
                new PostingLineInput(fixture.IncomeLedger, 0, 8_001, "ManagementFee")
            ],
            new LoanPostingInput(loan.Id, "DISBURSEMENT", 100_007, 0, 0, 0, 8_001));
        using (var chargeScope = fixture.App.Services.CreateScope())
        {
            var db = chargeScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.LoanAccountCharges.Add(new LoanAccountCharge
            {
                Id = Guid.NewGuid(),
                LoanAccountId = loan.Id,
                ChargeName = "Invalid synthetic charge",
                Value = -1m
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
        Assert.Contains("must match", await unconfigured.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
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
                new PostingLineInput(fixture.LoanReceivableLedger, 100_007, 0, "Principal"),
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
                new PostingLineInput(fixture.LoanReceivableLedger, 100_007, 0, "Principal"),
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
                Id = Guid.NewGuid(),
                LoanAccountId = loan.Id,
                ChargeName = "Invalid synthetic charge",
                Value = -1m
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
        var scheduleResponse = await client.GetAsync($"/api/access/loan-accounts/{loan.Id}/schedule");
        Assert.Equal(HttpStatusCode.OK, scheduleResponse.StatusCode);
        var visibleSchedule = await scheduleResponse.Content.ReadFromJsonAsync<List<LoanScheduleInstallment>>();
        Assert.NotNull(visibleSchedule);
        Assert.Equal(4, visibleSchedule.Count);
        Assert.Equal([1, 2, 3, 4], visibleSchedule.Select(item => item.Sequence));
        Assert.Equal(new DateOnly(2026, 12, 8), visibleSchedule[0].DueDate);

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

        var expectedRecalculatedSchedule = await scheduleDb.LoanScheduleInstallments
            .AsNoTracking()
            .Where(item => item.LoanAccountId == loan.Id)
            .OrderBy(item => item.Sequence)
            .Select(item => new LoanScheduleInstallment
            {
                Sequence = item.Sequence,
                DueDate = item.DueDate,
                PrincipalDueMinorUnits = item.PrincipalDueMinorUnits,
                PrincipalPaidMinorUnits = item.PrincipalPaidMinorUnits,
                InterestDueMinorUnits = item.InterestDueMinorUnits,
                InterestPaidMinorUnits = item.InterestPaidMinorUnits
            })
            .ToListAsync();
        expectedRecalculatedSchedule[0].PrincipalPaidMinorUnits += quote.PrincipalMinorUnits;
        expectedRecalculatedSchedule[0].InterestPaidMinorUnits += quote.InterestMinorUnits;
        var expectedRemainingInterest = LoanScheduleCalculator.RecalculateFutureInterest(
            loan, expectedRecalculatedSchedule, firstInstallment.DueDate);

        var repayment = new CreateTransactionRequest(
            "Loan Repayment", "Client Transaction", repaymentAmount, "TZS", 0, 0,
            "SYNTH-REPAY-001", "Synthetic first weekly repayment", firstInstallment.DueDate.ToString("yyyy-MM-dd"),
            "SYNTH-REPAY-001", "idem-synth-repay-001",
            [
                new PostingLineInput(fixture.DebitLedger, repaymentAmount, 0, "Cash"),
                new PostingLineInput(fixture.LoanReceivableLedger, 0, quote.PrincipalMinorUnits, "Principal"),
                new PostingLineInput(interestIncomeLedgerId, 0, quote.InterestMinorUnits, "Interest")
            ],
            new LoanPostingInput(loan.Id, "REPAYMENT", quote.PrincipalMinorUnits,
                quote.InterestMinorUnits, quote.ChargesMinorUnits, quote.PenaltiesMinorUnits, 0));
        var wrongPrincipalLedger = await client.PostAsJsonAsync("/api/transactions", repayment with
        {
            Reference = "SYNTH-REPAY-WRONG-LEDGER",
            SourceReference = "SYNTH-REPAY-WRONG-LEDGER",
            IdempotencyKey = "idem-synth-repay-wrong-ledger",
            Lines =
            [
                new PostingLineInput(fixture.DebitLedger, repaymentAmount, 0, "Cash"),
                new PostingLineInput(fixture.CreditLedger, 0, quote.PrincipalMinorUnits, "Principal"),
                new PostingLineInput(interestIncomeLedgerId, 0, quote.InterestMinorUnits, "Interest")
            ]
        });
        Assert.Equal(HttpStatusCode.BadRequest, wrongPrincipalLedger.StatusCode);
        Assert.Contains("12 COA mapping", await wrongPrincipalLedger.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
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
        var recalculatedSchedule = await finalDb.LoanScheduleInstallments
            .Where(item => item.LoanAccountId == loan.Id)
            .OrderBy(item => item.Sequence)
            .ToListAsync();
        Assert.Equal((100_007 - quote.PrincipalMinorUnits) / 100m, finalLoan.Balance);
        Assert.Equal(quote.PrincipalMinorUnits, finalLoan.RepaidPrincipalMinorUnits);
        Assert.Equal(quote.PrincipalMinorUnits, paidInstallment.PrincipalPaidMinorUnits);
        Assert.Equal(quote.InterestMinorUnits, paidInstallment.InterestPaidMinorUnits);
        Assert.Equal(expectedRecalculatedSchedule.Select(item => item.InterestDueMinorUnits),
            recalculatedSchedule.Select(item => item.InterestDueMinorUnits));
        Assert.Equal(expectedRemainingInterest,
            (await finalDb.LoanInterestRecalculationDetails.SingleAsync(item => item.LoanAccountId == loan.Id))
                .RecalculatedInterestMinorUnits);
        Assert.Equal(2, await finalDb.JournalEntries.CountAsync());
        Assert.Equal(6, await finalDb.JournalLines.CountAsync());
        Assert.Contains(await finalDb.JournalLines.ToListAsync(), line => line.Component == "ManagementFee");
        Assert.Contains(await finalDb.JournalLines.ToListAsync(), line => line.Component == "Interest");

        var secondInstallment = await finalDb.LoanScheduleInstallments
            .Where(item => item.LoanAccountId == loan.Id).OrderBy(item => item.Sequence).Skip(1).FirstAsync();
        var lateValueDate = secondInstallment.DueDate.AddDays(5);
        var secondInstallmentTotal = secondInstallment.PrincipalDueMinorUnits + secondInstallment.InterestDueMinorUnits;
        var latePaymentAmount = secondInstallmentTotal / 2;
        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var backdatedValueDate = lateValueDate.AddDays(-1);
        var backdatedQuoteResponseBeforeLaterPosting = await client.GetAsync(
            $"/api/transactions/loan-repayment-quote?loanAccountId={loan.Id}&amountMinorUnits={latePaymentAmount}&valueDate={backdatedValueDate:yyyy-MM-dd}");
        Assert.Equal(HttpStatusCode.OK, backdatedQuoteResponseBeforeLaterPosting.StatusCode);
        var backdatedQuote = await backdatedQuoteResponseBeforeLaterPosting.Content.ReadFromJsonAsync<LoanRepaymentQuote>();
        Assert.NotNull(backdatedQuote);
        var backdatedPending = new CreateTransactionRequest(
            "Loan Repayment", "Client Transaction", latePaymentAmount, "TZS", 0, 0,
            "SYNTH-REPAY-BACKDATED-PENDING-001", "Pending earlier repayment", backdatedValueDate.ToString("yyyy-MM-dd"),
            "SYNTH-REPAY-BACKDATED-PENDING-001", "idem-synth-repay-backdated-pending-001",
            [
                new PostingLineInput(fixture.DebitLedger, latePaymentAmount, 0, "Cash"),
                new PostingLineInput(fixture.LoanReceivableLedger, 0, backdatedQuote.PrincipalMinorUnits, "Principal"),
                new PostingLineInput(interestIncomeLedgerId, 0, backdatedQuote.InterestMinorUnits, "Interest")
            ],
            new LoanPostingInput(loan.Id, "REPAYMENT", backdatedQuote.PrincipalMinorUnits,
                backdatedQuote.InterestMinorUnits, backdatedQuote.ChargesMinorUnits, backdatedQuote.PenaltiesMinorUnits, 0));
        var backdatedPendingResponse = await client.PostAsJsonAsync("/api/transactions", backdatedPending);
        Assert.Equal(HttpStatusCode.Created, backdatedPendingResponse.StatusCode);
        var backdatedPendingTransaction = await backdatedPendingResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(backdatedPendingTransaction);
        Assert.Equal(HttpStatusCode.OK,
            (await client.PostAsync($"/api/transactions/{backdatedPendingTransaction.Id}/submit", null)).StatusCode);

        var lateQuoteResponse = await client.GetAsync(
            $"/api/transactions/loan-repayment-quote?loanAccountId={loan.Id}&amountMinorUnits={latePaymentAmount}&valueDate={lateValueDate:yyyy-MM-dd}");
        Assert.Equal(HttpStatusCode.OK, lateQuoteResponse.StatusCode);
        var lateQuote = await lateQuoteResponse.Content.ReadFromJsonAsync<LoanRepaymentQuote>();
        Assert.NotNull(lateQuote);
        var lateRepayment = new CreateTransactionRequest(
            "Loan Repayment", "Client Transaction", latePaymentAmount, "TZS", 0, 0,
            "SYNTH-REPAY-LATE-001", "Synthetic late partial repayment", lateValueDate.ToString("yyyy-MM-dd"),
            "SYNTH-REPAY-LATE-001", "idem-synth-repay-late-001",
            [
                new PostingLineInput(fixture.DebitLedger, latePaymentAmount, 0, "Cash"),
                new PostingLineInput(fixture.LoanReceivableLedger, 0, lateQuote.PrincipalMinorUnits, "Principal"),
                new PostingLineInput(interestIncomeLedgerId, 0, lateQuote.InterestMinorUnits, "Interest")
            ],
            new LoanPostingInput(loan.Id, "REPAYMENT", lateQuote.PrincipalMinorUnits,
                lateQuote.InterestMinorUnits, lateQuote.ChargesMinorUnits, lateQuote.PenaltiesMinorUnits, 0));
        var lateRepaymentResponse = await client.PostAsJsonAsync("/api/transactions", lateRepayment);
        Assert.True(lateRepaymentResponse.StatusCode == HttpStatusCode.Created,
            await lateRepaymentResponse.Content.ReadAsStringAsync());
        var lateRepaymentTransaction = await lateRepaymentResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(lateRepaymentTransaction);
        Assert.Equal(HttpStatusCode.OK,
            (await client.PostAsync($"/api/transactions/{lateRepaymentTransaction.Id}/submit", null)).StatusCode);
        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var lateApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{lateRepaymentTransaction.Id}/approve", new { reason = "Synthetic late repayment." });
        Assert.Equal(HttpStatusCode.OK, lateApproval.StatusCode);
        var staleBackdatedApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{backdatedPendingTransaction.Id}/approve", new { reason = "Earlier repayment created before a later posting." });
        Assert.Equal(HttpStatusCode.Conflict, staleBackdatedApproval.StatusCode);
        Assert.Contains("later posted repayment", await staleBackdatedApproval.Content.ReadAsStringAsync(),
            StringComparison.OrdinalIgnoreCase);
        using (var staleApprovalVerifyScope = fixture.App.Services.CreateScope())
        {
            var db = staleApprovalVerifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            Assert.False(await db.JournalEntries.AnyAsync(item => item.TransactionId == backdatedPendingTransaction.Id));
            Assert.Equal(TransactionStatus.PendingApproval,
                (await db.FinancialTransactions.SingleAsync(item => item.Id == backdatedPendingTransaction.Id)).Status);
        }
        using (var delinquencyScope = fixture.App.Services.CreateScope())
        {
            var db = delinquencyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var delinquentLoan = await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
            Assert.Equal("DELINQUENT", delinquentLoan.Status);
            Assert.Equal(5, delinquentLoan.OverdueDays);
            var schedules = await db.LoanScheduleInstallments.Where(item => item.LoanAccountId == loan.Id).ToListAsync();
            var arrears = LoanDelinquencyService.Calculate(delinquentLoan, schedules, lateValueDate);
            Assert.True(arrears.ScheduledPrincipalAndInterestMinorUnits > 0);
            Assert.Equal(5, arrears.DaysPastDue);
        }

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var backdatedQuoteResponse = await client.GetAsync(
            $"/api/transactions/loan-repayment-quote?loanAccountId={loan.Id}&amountMinorUnits={latePaymentAmount}&valueDate={backdatedValueDate:yyyy-MM-dd}");
        Assert.Equal(HttpStatusCode.BadRequest, backdatedQuoteResponse.StatusCode);
        Assert.Contains("later posted repayment", await backdatedQuoteResponse.Content.ReadAsStringAsync(),
            StringComparison.OrdinalIgnoreCase);

        var backdatedRepaymentResponse = await client.PostAsJsonAsync("/api/transactions", lateRepayment with
        {
            Reference = "SYNTH-REPAY-BACKDATED-001",
            ValueDate = backdatedValueDate.ToString("yyyy-MM-dd"),
            SourceReference = "SYNTH-REPAY-BACKDATED-001",
            IdempotencyKey = "idem-synth-repay-backdated-001"
        });
        Assert.Equal(HttpStatusCode.BadRequest, backdatedRepaymentResponse.StatusCode);
        Assert.Contains("later posted repayment", await backdatedRepaymentResponse.Content.ReadAsStringAsync(),
            StringComparison.OrdinalIgnoreCase);
        using (var backdateVerifyScope = fixture.App.Services.CreateScope())
        {
            var db = backdateVerifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            Assert.False(await db.FinancialTransactions.AnyAsync(item =>
                item.SourceReference == "SYNTH-REPAY-BACKDATED-001"));
        }

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        using var cureScope = fixture.App.Services.CreateScope();
        var cureDb = cureScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var unpaidSecond = await cureDb.LoanScheduleInstallments.SingleAsync(item => item.Id == secondInstallment.Id);
        var cureAmount = unpaidSecond.PrincipalDueMinorUnits - unpaidSecond.PrincipalPaidMinorUnits +
            unpaidSecond.InterestDueMinorUnits - unpaidSecond.InterestPaidMinorUnits;
        var cureDate = lateValueDate.AddDays(1);
        var cureQuoteResponse = await client.GetAsync(
            $"/api/transactions/loan-repayment-quote?loanAccountId={loan.Id}&amountMinorUnits={cureAmount}&valueDate={cureDate:yyyy-MM-dd}");
        Assert.Equal(HttpStatusCode.OK, cureQuoteResponse.StatusCode);
        var cureQuote = await cureQuoteResponse.Content.ReadFromJsonAsync<LoanRepaymentQuote>();
        Assert.NotNull(cureQuote);
        var cureLines = new List<PostingLineInput>
        {
            new(fixture.DebitLedger, cureAmount, 0, "Cash")
        };
        if (cureQuote.PrincipalMinorUnits > 0)
            cureLines.Add(new PostingLineInput(fixture.LoanReceivableLedger, 0, cureQuote.PrincipalMinorUnits, "Principal"));
        if (cureQuote.InterestMinorUnits > 0)
            cureLines.Add(new PostingLineInput(interestIncomeLedgerId, 0, cureQuote.InterestMinorUnits, "Interest"));
        var cureRepayment = new CreateTransactionRequest(
            "Loan Repayment", "Client Transaction", cureAmount, "TZS", 0, 0,
            "SYNTH-REPAY-CURE-001", "Synthetic cure repayment", cureDate.ToString("yyyy-MM-dd"),
            "SYNTH-REPAY-CURE-001", "idem-synth-repay-cure-001",
            cureLines,
            new LoanPostingInput(loan.Id, "REPAYMENT", cureQuote.PrincipalMinorUnits,
                cureQuote.InterestMinorUnits, cureQuote.ChargesMinorUnits, cureQuote.PenaltiesMinorUnits, 0));
        var cureResponse = await client.PostAsJsonAsync("/api/transactions", cureRepayment);
        Assert.True(cureResponse.StatusCode == HttpStatusCode.Created,
            await cureResponse.Content.ReadAsStringAsync());
        var cureTransaction = await cureResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(cureTransaction);
        Assert.Equal(HttpStatusCode.OK,
            (await client.PostAsync($"/api/transactions/{cureTransaction.Id}/submit", null)).StatusCode);
        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var cureApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{cureTransaction.Id}/approve", new { reason = "Synthetic arrears cure." });
        Assert.Equal(HttpStatusCode.OK, cureApproval.StatusCode);
        using (var cureVerifyScope = fixture.App.Services.CreateScope())
        {
            var db = cureVerifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var curedLoan = await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
            Assert.Equal("ACTIVE", curedLoan.Status);
            Assert.Equal(0, curedLoan.OverdueDays);
            var journaledRepayments = await db.JournalEntries.CountAsync(item =>
                item.TransactionId == lateRepaymentTransaction.Id || item.TransactionId == cureTransaction.Id);
            Assert.Equal(2, journaledRepayments);
            Assert.Equal(2, await db.TransactionApprovals.CountAsync(item =>
                item.TransactionId == lateRepaymentTransaction.Id || item.TransactionId == cureTransaction.Id));
        }

        var provisionExpenseLedgerId = Guid.NewGuid();
        var provisionLiabilityLedgerId = Guid.NewGuid();
        var ruleId = Guid.NewGuid();
        long provisionAmount;
        using (var provisionSetup = fixture.App.Services.CreateScope())
        {
            var db = provisionSetup.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var expenseGroupId = Guid.NewGuid();
            var liabilityGroupId = Guid.NewGuid();
            db.CoaGroups.AddRange(
                new CoaGroup { Id = expenseGroupId, InstitutionId = fixture.InstitutionId, Name = "Synthetic provision expense", Code = "PE", GroupType = "Expense" },
                new CoaGroup { Id = liabilityGroupId, InstitutionId = fixture.InstitutionId, Name = "Synthetic provision liability", Code = "PL", GroupType = "Liability" });
            db.CoaLedgers.AddRange(
                new CoaLedger { Id = provisionExpenseLedgerId, InstitutionId = fixture.InstitutionId, GroupId = expenseGroupId, Name = "Synthetic provision expense", Code = "5100" },
                new CoaLedger { Id = provisionLiabilityLedgerId, InstitutionId = fixture.InstitutionId, GroupId = liabilityGroupId, Name = "Synthetic provision liability", Code = "2200" });
            db.LoanProvisioningRules.Add(new LoanProvisioningRule
            {
                Id = ruleId,
                InstitutionId = fixture.InstitutionId,
                Code = "SYNTH-PROVISION",
                Name = "Synthetic test provisioning rule",
                MeasurementBasis = "SCHEDULED_PRINCIPAL_OUTSTANDING",
                Criteria = [new LoanProvisioningCriterion
                {
                    Id = Guid.NewGuid(), InstitutionId = fixture.InstitutionId, Category = "Current",
                    DaysFrom = 0, DaysTo = 30, RateBasisPoints = 1000,
                    ExpenseLedgerId = provisionExpenseLedgerId, LiabilityLedgerId = provisionLiabilityLedgerId,
                    IncomeLedgerId = fixture.IncomeLedger
                }]
            });
            var configuredLoan = await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
            configuredLoan.LoanProvisioning = "SYNTH-PROVISION";
            await db.SaveChangesAsync();
            var outstanding = await db.LoanScheduleInstallments.Where(item => item.LoanAccountId == loan.Id)
                .SumAsync(item => item.PrincipalDueMinorUnits - item.PrincipalPaidMinorUnits);
            provisionAmount = LoanProvisioningRuleService.CalculateTargetMinorUnits(
                "SCHEDULED_PRINCIPAL_OUTSTANDING", outstanding, 1000);
        }
        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var provisionRequest = new CreateTransactionRequest(
            "Loan Provision", "Loan Provision", provisionAmount, "TZS", 0, 0,
            "SYNTH-PROVISION-001", "Synthetic configured provision", cureDate.ToString("yyyy-MM-dd"),
            "SYNTH-PROVISION-001", "idem-synth-provision-001",
            [
                new PostingLineInput(provisionExpenseLedgerId, provisionAmount, 0, "ProvisionExpense"),
                new PostingLineInput(provisionLiabilityLedgerId, 0, provisionAmount, "ProvisionLiability")
            ],
            new LoanPostingInput(loan.Id, "PROVISION", provisionAmount, 0, 0, 0, 0));
        var provisionResponse = await client.PostAsJsonAsync("/api/transactions", provisionRequest);
        Assert.True(provisionResponse.StatusCode == HttpStatusCode.Created, await provisionResponse.Content.ReadAsStringAsync());
        var provisionTransaction = await provisionResponse.Content.ReadFromJsonAsync<TransactionView>();
        Assert.NotNull(provisionTransaction);
        Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/transactions/{provisionTransaction.Id}/submit", null)).StatusCode);
        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
        var provisionApproval = await client.PostAsJsonAsync(
            $"/api/transactions/{provisionTransaction.Id}/approve", new { reason = "Synthetic maker-checker provision posting." });
        Assert.True(provisionApproval.StatusCode == HttpStatusCode.OK, await provisionApproval.Content.ReadAsStringAsync());
        using (var provisionVerify = fixture.App.Services.CreateScope())
        {
            var db = provisionVerify.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            Assert.Equal(provisionAmount, (await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id)).ProvisionedMinorUnits);
            var provisionJournal = await db.JournalEntries.SingleAsync(entry => entry.TransactionId == provisionTransaction.Id);
            var liabilityJournal = await db.JournalLines.SingleAsync(line =>
                line.JournalEntryId == provisionJournal.Id && line.Component == "ProvisionLiability");
            Assert.Equal(provisionLiabilityLedgerId, liabilityJournal.LedgerId);
            Assert.Equal(provisionAmount, liabilityJournal.CreditMinorUnits);
        }
        var loanReconciliation = await client.GetFromJsonAsync<LoanLedgerReconciliationView>("/api/accounting/loan-reconciliation");
        Assert.NotNull(loanReconciliation);
        Assert.True(loanReconciliation.IsReconciled);
        Assert.Equal(0, loanReconciliation.PrincipalVarianceMinorUnits);
        Assert.Equal(0, loanReconciliation.ProvisionVarianceMinorUnits);

        var asOfDate = LoanDelinquencyService.EastAfricaToday(DateTimeOffset.UtcNow);
        long accruedInterest;
        long writtenOffPrincipal;
        long provisionToUse;
        using (var exceptionSetup = fixture.App.Services.CreateScope())
        {
            var db = exceptionSetup.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var configuredLoan = await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
            configuredLoan.CreatedAt = DateTimeOffset.UtcNow.AddDays(-30);
            configuredLoan.Status = "DELINQUENT";
            configuredLoan.OverdueDays = 400;
            var schedules = await db.LoanScheduleInstallments.Where(item => item.LoanAccountId == loan.Id).ToListAsync();
            Assert.Contains(schedules, item => item.InterestDueMinorUnits > item.InterestPaidMinorUnits);
            foreach (var schedule in schedules) schedule.DueDate = asOfDate.AddDays(-400);
            accruedInterest = schedules.Sum(item => item.InterestDueMinorUnits - item.InterestPaidMinorUnits);
            writtenOffPrincipal = configuredLoan.DisbursedPrincipalMinorUnits - configuredLoan.RepaidPrincipalMinorUnits;
            provisionToUse = Math.Min(configuredLoan.ProvisionedMinorUnits, writtenOffPrincipal);
            var rule = await db.LoanProvisioningRules.Include(item => item.Criteria)
                .SingleAsync(item => item.InstitutionId == fixture.InstitutionId && item.Code == "SYNTH-PROVISION");
            db.LoanProvisioningCriteria.Add(new LoanProvisioningCriterion
            {
                Id = Guid.NewGuid(),
                InstitutionId = fixture.InstitutionId,
                RuleId = rule.Id,
                Category = "Loss",
                DaysFrom = 366,
                RateBasisPoints = 10_000,
                ExpenseLedgerId = provisionExpenseLedgerId,
                LiabilityLedgerId = provisionLiabilityLedgerId,
                IncomeLedgerId = fixture.IncomeLedger
            });
            foreach (var (code, value) in new[]
                     {
                         (InstitutionRegulatoryAttribute.Jurisdiction, "Mainland Tanzania"),
                         (InstitutionRegulatoryAttribute.LegalForm, "SACCOS"),
                         (InstitutionRegulatoryAttribute.RegulatoryTier, "Tier 3")
                     })
            {
                db.InstitutionRegulatoryFacts.Add(new InstitutionRegulatoryFact
                {
                    Id = Guid.NewGuid(),
                    InstitutionId = fixture.InstitutionId,
                    AttributeCode = code,
                    Value = value,
                    EvidenceTitle = "Test verified evidence",
                    EvidenceReference = $"TEST-{code}",
                    Status = InstitutionRegulatoryFactStatus.Verified,
                    SubmittedByUserId = fixture.MakerId,
                    VerifiedByUserId = fixture.CheckerId,
                    SubmittedAt = DateTimeOffset.UtcNow,
                    VerifiedAt = DateTimeOffset.UtcNow
                });
            }
            await db.SaveChangesAsync();
        }

        async Task<TransactionView> PostApprovedLoanEvent(CreateTransactionRequest request, string reason)
        {
            client.DefaultRequestHeaders.Remove("X-Test-User");
            client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
            var response = await client.PostAsJsonAsync("/api/transactions", request);
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            var created = await response.Content.ReadFromJsonAsync<TransactionView>();
            Assert.NotNull(created);
            Assert.Equal(HttpStatusCode.OK, (await client.PostAsync($"/api/transactions/{created.Id}/submit", null)).StatusCode);
            client.DefaultRequestHeaders.Remove("X-Test-User");
            client.DefaultRequestHeaders.Add("X-Test-User", fixture.CheckerId.ToString());
            var approval = await client.PostAsJsonAsync($"/api/transactions/{created.Id}/approve", new { reason });
            Assert.True(approval.StatusCode == HttpStatusCode.OK, await approval.Content.ReadAsStringAsync());
            var posted = await approval.Content.ReadFromJsonAsync<TransactionView>();
            Assert.NotNull(posted);
            return posted;
        }

        var accrualLines = new[]
        {
            new PostingLineInput(fixture.InterestReceivableLedger, accruedInterest, 0, "InterestReceivable"),
            new PostingLineInput(interestIncomeLedgerId, 0, accruedInterest, "Interest")
        };
        await PostApprovedLoanEvent(new CreateTransactionRequest(
            "Loan Interest Accrual", "Client Transaction", accruedInterest, "TZS", 0, 0,
            "SYNTH-ACCRUAL-001", "Scheduled interest accrual", asOfDate.ToString("yyyy-MM-dd"),
            "SYNTH-ACCRUAL-001", "idem-synth-accrual-001", accrualLines,
            new LoanPostingInput(loan.Id, "ACCRUE_INTEREST", 0, accruedInterest, 0, 0, 0)),
            "Verify scheduled interest accrual.");

        await PostApprovedLoanEvent(new CreateTransactionRequest(
            "Loan Interest Suspense", "Client Transaction", accruedInterest, "TZS", 0, 0,
            "SYNTH-SUSPENSE-001", "Suspend recognized interest at non-accrual threshold", asOfDate.ToString("yyyy-MM-dd"),
            "SYNTH-SUSPENSE-001", "idem-synth-suspense-001",
            [
                new PostingLineInput(interestIncomeLedgerId, accruedInterest, 0, "Interest"),
                new PostingLineInput(fixture.InterestReceivableLedger, 0, accruedInterest, "InterestReceivable")
            ], new LoanPostingInput(loan.Id, "NON_ACCRUAL", 0, accruedInterest, 0, 0, 0)),
            "Verify GN 675 non-accrual journal.");

        var uncoveredLoss = writtenOffPrincipal - provisionToUse;
        var writeOffLines = new List<PostingLineInput>();
        if (provisionToUse > 0) writeOffLines.Add(new PostingLineInput(provisionLiabilityLedgerId, provisionToUse, 0, "ProvisionLiability"));
        if (uncoveredLoss > 0) writeOffLines.Add(new PostingLineInput(provisionExpenseLedgerId, uncoveredLoss, 0, "ProvisionExpense"));
        writeOffLines.Add(new PostingLineInput(fixture.LoanReceivableLedger, 0, writtenOffPrincipal, "WriteOffPrincipal"));
        await PostApprovedLoanEvent(new CreateTransactionRequest(
            "Loan Write Off", "Client Transaction", writtenOffPrincipal, "TZS", 0, 0,
            "SYNTH-WRITEOFF-001", "Write off after age condition", asOfDate.ToString("yyyy-MM-dd"),
            "SYNTH-WRITEOFF-001", "idem-synth-writeoff-001", writeOffLines,
            new LoanPostingInput(loan.Id, "WRITE_OFF", writtenOffPrincipal, 0, 0, 0, 0)),
            "Verify approved loan write-off posting.");

        using (var writtenOffScope = fixture.App.Services.CreateScope())
        {
            var db = writtenOffScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var writtenOff = await db.LoanAccounts.SingleAsync(item => item.Id == loan.Id);
            Assert.Equal("WRITTEN_OFF", writtenOff.Status);
            Assert.Equal(0, writtenOff.Balance);
            Assert.Equal(writtenOffPrincipal, writtenOff.WrittenOffPrincipalMinorUnits);
            Assert.Equal(accruedInterest, writtenOff.SuspendedInterestMinorUnits);
            Assert.Equal(0, writtenOff.AccruedInterestMinorUnits);
        }

        var noticeDate = asOfDate.AddDays(-15);
        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var noticeResponse = await client.PostAsJsonAsync($"/api/access/loan-accounts/{loan.Id}/recovery-notices", new
        {
            IssuedOn = noticeDate,
            DeliveryMethod = "LETTER",
            EvidenceReference = "TEST-DELIVERY-EVIDENCE-001"
        });
        Assert.Equal(HttpStatusCode.Created, noticeResponse.StatusCode);
        var notice = await noticeResponse.Content.ReadFromJsonAsync<LoanRecoveryNotice>();
        Assert.NotNull(notice);
        Assert.Equal(noticeDate.AddDays(14), notice.EarliestRecoveryOn);

        var recoveryAmount = Math.Min(5_000, writtenOffPrincipal);
        await PostApprovedLoanEvent(new CreateTransactionRequest(
            "Loan Recovery", "Client Transaction", recoveryAmount, "TZS", 0, 0,
            "SYNTH-RECOVERY-001", "Post recovery after notice period", asOfDate.ToString("yyyy-MM-dd"),
            "SYNTH-RECOVERY-001", "idem-synth-recovery-001",
            [
                new PostingLineInput(fixture.DebitLedger, recoveryAmount, 0, "Cash"),
                new PostingLineInput(fixture.IncomeLedger, 0, recoveryAmount, "RecoveryIncome")
            ], new LoanPostingInput(loan.Id, "RECOVERY", recoveryAmount, 0, 0, 0, 0, notice.Id)),
            "Verify post-notice loan recovery.");

        var exceptionReconciliation = await client.GetFromJsonAsync<LoanLedgerReconciliationView>("/api/accounting/loan-reconciliation");
        Assert.NotNull(exceptionReconciliation);
        Assert.True(exceptionReconciliation.IsReconciled,
            $"Principal={exceptionReconciliation.PrincipalVarianceMinorUnits}; Provision={exceptionReconciliation.ProvisionVarianceMinorUnits}; Interest={exceptionReconciliation.AccruedInterestVarianceMinorUnits}; WriteOff={exceptionReconciliation.WrittenOffPrincipalVarianceMinorUnits}; Recovery={exceptionReconciliation.RecoveredAfterWriteOffVarianceMinorUnits}");
        Assert.Equal(0, exceptionReconciliation.AccruedInterestVarianceMinorUnits);
        Assert.Equal(0, exceptionReconciliation.WrittenOffPrincipalVarianceMinorUnits);
        Assert.Equal(0, exceptionReconciliation.RecoveredAfterWriteOffVarianceMinorUnits);

        client.DefaultRequestHeaders.Remove("X-Test-User");
        client.DefaultRequestHeaders.Add("X-Test-User", fixture.MakerId.ToString());
        var reversal = await client.PostAsJsonAsync($"/api/transactions/{repaymentTransaction.Id}/reverse",
            new { reason = "Synthetic loan reversal guard test.", idempotencyKey = "idem-synth-reversal-001" });
        Assert.Equal(HttpStatusCode.Conflict, reversal.StatusCode);

        using (var branchScope = fixture.App.Services.CreateScope())
        {
            var db = branchScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            await ReassignUserGrantsAsync(db, fixture.InstitutionId, fixture.MakerId, fixture.OtherBranchId);
        }
        Assert.Equal(HttpStatusCode.NotFound,
            (await client.GetAsync($"/api/access/loan-accounts/{loan.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound,
            (await client.GetAsync($"/api/access/loan-accounts/{loan.Id}/schedule")).StatusCode);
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
        var loanReceivableLedger = Guid.NewGuid();
        var interestReceivableLedger = Guid.NewGuid();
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
                new CoaLedger { Id = creditLedger, InstitutionId = institution, GroupId = group, Name = "Capital", Code = "2000" },
                new CoaLedger { Id = loanReceivableLedger, InstitutionId = institution, GroupId = group, Name = "Loan Receivable", Code = "1201" },
                new CoaLedger { Id = interestReceivableLedger, InstitutionId = institution, GroupId = group, Name = "Interest Receivable", Code = "1505" });
            await db.SaveChangesAsync();
        }

        return new Fixture(
            app, institution, makerId, checkerId, uploaderId,
            debitLedger, creditLedger, loanReceivableLedger, interestReceivableLedger, incomeLedger, group, branchId, otherBranchId);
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
        Guid loanReceivableLedger,
        Guid interestReceivableLedger,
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
        public Guid LoanReceivableLedger { get; } = loanReceivableLedger;
        public Guid InterestReceivableLedger { get; } = interestReceivableLedger;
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
