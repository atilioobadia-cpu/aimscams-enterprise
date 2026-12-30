using System.Text.Json;
using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Transactions;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class LoanChargeWorkflowTests
{
    private static WebApplicationFactory<Program> CreateApp(string database) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
            services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(database));
            services.AddTransient<IStartupFilter, SyntheticIdentityFilter>();
        }));

    private sealed class SyntheticIdentityFilter : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.UseRouting();
            app.Use(async (context, nextMiddleware) =>
            {
                if (Guid.TryParse(context.Request.Headers["X-Test-User"], out var id))
                    context.User = new ClaimsPrincipal(new ClaimsIdentity(
                        [new Claim(ClaimTypes.NameIdentifier, id.ToString()), new Claim("amr", "mfa")], "synthetic"));
                await nextMiddleware();
            });
            next(app);
        };
    }

    [Fact]
    public void Database_model_discovers_the_loan_charge_workflow_migration()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseNpgsql("Host=localhost;Database=synthetic;Username=synthetic;Password=synthetic").Options;
        using var db = new EnterpriseDbContext(options);

        Assert.Contains("20261227123000_AddLoanChargeWorkflow", db.Database.GetMigrations());
    }

    [Fact]
    public async Task Payment_requires_a_different_checker_and_posts_to_teller_cash_and_charge_income()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var seeded = SeedChargeTransaction(db, isReversal: false);
        var posting = new TransactionPostingService(db, TimeProvider.System,
            new LoanInterestRecalculationService(db), new CoaContractService(db));

        var makerResult = await posting.ApproveAsync(
            new BranchScope(seeded.InstitutionId, seeded.MakerId, false, [seeded.BranchId]),
            seeded.TransactionId, "maker attempt", CancellationToken.None);
        Assert.Equal(403, makerResult.StatusCode);
        Assert.Equal("PAYMENT_PENDING", (await db.LoanAccountCharges.SingleAsync()).Status);

        var checkerResult = await posting.ApproveAsync(
            new BranchScope(seeded.InstitutionId, seeded.CheckerId, false, [seeded.BranchId]),
            seeded.TransactionId, "approved", CancellationToken.None);

        Assert.NotNull(checkerResult.Transaction);
        var charge = await db.LoanAccountCharges.SingleAsync();
        Assert.Equal("PAID", charge.Status);
        Assert.Equal(50m, charge.AmountPaid);
        Assert.Equal(seeded.TransactionId, charge.PaymentTransactionId);
        var lines = await db.JournalLines.Where(item => item.InstitutionId == seeded.InstitutionId).ToListAsync();
        Assert.Equal(2, lines.Count);
        Assert.Equal(5_000, lines.Sum(item => item.DebitMinorUnits));
        Assert.Equal(5_000, lines.Sum(item => item.CreditMinorUnits));
        Assert.Equal(5_000, Assert.Single(lines, item => item.LedgerId == seeded.CashLedgerId).DebitMinorUnits);
        Assert.Equal(5_000, Assert.Single(lines, item => item.LedgerId == seeded.IncomeLedgerId).CreditMinorUnits);
    }

    [Fact]
    public async Task Paid_charge_reversal_refunds_cash_only_after_checker_approval()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        await using var db = new EnterpriseDbContext(options);
        var seeded = SeedChargeTransaction(db, isReversal: true);
        var posting = new TransactionPostingService(db, TimeProvider.System,
            new LoanInterestRecalculationService(db), new CoaContractService(db));

        var result = await posting.ApproveAsync(
            new BranchScope(seeded.InstitutionId, seeded.CheckerId, false, [seeded.BranchId]),
            seeded.TransactionId, "approved refund", CancellationToken.None);

        Assert.NotNull(result.Transaction);
        var charge = await db.LoanAccountCharges.SingleAsync();
        Assert.Equal("REVERSED", charge.Status);
        Assert.Equal(50m, charge.AmountPaid);
        Assert.Equal(seeded.TransactionId, charge.ReversalTransactionId);
        var lines = await db.JournalLines.Where(item => item.InstitutionId == seeded.InstitutionId).ToListAsync();
        Assert.Equal(5_000, Assert.Single(lines, item => item.LedgerId == seeded.IncomeLedgerId).DebitMinorUnits);
        Assert.Equal(5_000, Assert.Single(lines, item => item.LedgerId == seeded.CashLedgerId).CreditMinorUnits);
    }

    [Fact]
    public async Task Waiver_requires_a_different_loan_approver_and_creates_no_journal()
    {
        var database = Guid.NewGuid().ToString();
        await using var app = CreateApp(database);
        var institutionId = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var makerId = Guid.NewGuid();
        var checkerId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        var chargeId = Guid.NewGuid();
        var makerRoleId = Guid.NewGuid();
        var checkerRoleId = Guid.NewGuid();

        using (var serviceScope = app.Services.CreateScope())
        {
            var db = serviceScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Roles.AddRange(
                new IdentityRole<Guid> { Id = makerRoleId, Name = "Loan maker", NormalizedName = "LOAN MAKER" },
                new IdentityRole<Guid> { Id = checkerRoleId, Name = "Loan checker", NormalizedName = "LOAN CHECKER" });
            db.Users.AddRange(
                new StaffUser { Id = makerId, InstitutionId = institutionId, HasAccessToAllBranches = true, UserName = "maker", NormalizedUserName = "MAKER" },
                new StaffUser { Id = checkerId, InstitutionId = institutionId, HasAccessToAllBranches = true, UserName = "checker", NormalizedUserName = "CHECKER" });
            db.UserRoles.AddRange(
                new IdentityUserRole<Guid> { UserId = makerId, RoleId = makerRoleId },
                new IdentityUserRole<Guid> { UserId = checkerId, RoleId = checkerRoleId });
            foreach (var (roleId, permissions) in new[]
            {
                (makerRoleId, new[] { "loans.edit", "loans.approve" }),
                (checkerRoleId, new[] { "loans.approve" })
            })
            {
                foreach (var permission in permissions)
                    db.RoleAccessGrants.Add(new RoleAccessGrant
                    {
                        Id = Guid.NewGuid(),
                        RoleId = roleId,
                        InstitutionId = institutionId,
                        InstitutionWide = true,
                        Permission = permission
                    });
            }
            db.Branches.Add(new Branch
            {
                Id = branchId,
                InstitutionId = institutionId,
                Name = "Charge test branch",
                Code = "CHG",
                Region = "Test",
                IsActive = true
            });
            db.LoanAccounts.Add(new LoanAccount
            {
                Id = loanId,
                InstitutionId = institutionId,
                BranchId = branchId,
                AccountNumber = "LN-WAIVER-1",
                LoanAmount = 1_000m,
                Charges = [new LoanAccountCharge
                {
                    Id = chargeId, LoanAccountId = loanId, ChargeName = "Application fee",
                    ChargeFeeType = "Fixed", Value = 50m, Status = "ASSESSED"
                }]
            });
            await db.SaveChangesAsync();
        }

        using var makerClient = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        makerClient.DefaultRequestHeaders.Add("X-Test-User", makerId.ToString());
        var requested = await makerClient.PostAsJsonAsync(
            $"/api/access/loan-accounts/{loanId}/charges/{chargeId}/waive", new { reason = "Approved service goodwill" });
        Assert.Equal(HttpStatusCode.Accepted, requested.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await makerClient.PostAsJsonAsync(
            $"/api/access/loan-accounts/{loanId}/charges/{chargeId}/waiver-review",
            new { approve = true, reason = (string?)null })).StatusCode);

        using var checkerClient = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        checkerClient.DefaultRequestHeaders.Add("X-Test-User", checkerId.ToString());
        var reviewed = await checkerClient.PostAsJsonAsync(
            $"/api/access/loan-accounts/{loanId}/charges/{chargeId}/waiver-review",
            new { approve = true, reason = (string?)null });

        Assert.Equal(HttpStatusCode.OK, reviewed.StatusCode);
        using (var serviceScope = app.Services.CreateScope())
        {
            var db = serviceScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var charge = await db.LoanAccountCharges.SingleAsync();
            Assert.Equal("WAIVED", charge.Status);
            Assert.Equal(makerId, charge.WaiverMakerUserId);
            Assert.Equal(checkerId, charge.WaiverCheckerUserId);
            Assert.Empty(await db.JournalEntries.ToListAsync());
        }
    }

    private static SeededChargeTransaction SeedChargeTransaction(EnterpriseDbContext db, bool isReversal)
    {
        var institutionId = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var makerId = Guid.NewGuid();
        var checkerId = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        var chargeId = Guid.NewGuid();
        var transactionId = Guid.NewGuid();
        var cashLedgerId = Guid.NewGuid();
        var incomeLedgerId = Guid.NewGuid();
        var groupId = Guid.NewGuid();
        const long amountMinorUnits = 5_000;
        var charge = new LoanAccountCharge
        {
            Id = chargeId,
            LoanAccountId = loanId,
            ChargeName = "Application fee",
            ChargeFeeType = "Percentage",
            Component = "Loan Amount",
            Value = 5,
            IncomeLedgerId = incomeLedgerId,
            Status = isReversal ? "REVERSAL_PENDING" : "PAYMENT_PENDING",
            AmountPaid = isReversal ? 50m : 0m,
            PaymentTransactionId = isReversal ? null : transactionId,
            ReversalTransactionId = isReversal ? transactionId : null,
        };
        var cashLine = new PostingLineInput(cashLedgerId,
            isReversal ? 0 : amountMinorUnits, isReversal ? amountMinorUnits : 0, "Cash");
        var incomeLine = new PostingLineInput(incomeLedgerId,
            isReversal ? amountMinorUnits : 0, isReversal ? 0 : amountMinorUnits, "Charges");
        var transaction = new FinancialTransaction
        {
            Id = transactionId,
            InstitutionId = institutionId,
            BranchId = branchId,
            Number = "TX-CHARGE-1",
            Type = isReversal ? "Loan Charge Reversal" : "Loan Charge Payment",
            Category = "Loan charge",
            Status = TransactionStatus.PendingApproval,
            AmountMinorUnits = amountMinorUnits,
            Currency = "TZS",
            ValueDate = new DateOnly(2026, 12, 27),
            SourceReference = $"loan-charge-{(isReversal ? "reversal" : "payment")}:{loanId:D}:{chargeId:D}:test-key",
            IdempotencyKey = "test-key",
            RequestFingerprint = "fingerprint",
            LinesJson = JsonSerializer.Serialize(new[] { cashLine, incomeLine }.OrderBy(item => item.LedgerId)),
            MakerUserId = makerId,
            CreatedAt = DateTimeOffset.UtcNow,
            UpdatedAt = DateTimeOffset.UtcNow,
        };

        db.CoaGroups.Add(new CoaGroup { Id = groupId, InstitutionId = institutionId, Name = "Test accounts", Code = "1", GroupType = "Asset", IsActive = true });
        db.CoaLedgers.AddRange(
            new CoaLedger { Id = cashLedgerId, InstitutionId = institutionId, GroupId = groupId, Name = "Teller cash", Code = "1011", IsActive = true },
            new CoaLedger { Id = incomeLedgerId, InstitutionId = institutionId, GroupId = groupId, Name = "Loan charges", Code = "4101", IsActive = true });
        db.TellerInfos.Add(new TellerInfo
        {
            Id = Guid.NewGuid(),
            UserId = makerId,
            InstitutionId = institutionId,
            BranchId = branchId,
            TellerName = "Teller maker",
            GeneralLedgerId = cashLedgerId,
            OverageLedgerId = Guid.NewGuid(),
            ShortageLedgerId = Guid.NewGuid()
        });
        db.LoanAccounts.Add(new LoanAccount
        {
            Id = loanId,
            InstitutionId = institutionId,
            BranchId = branchId,
            AccountNumber = "LN-TEST-1",
            LoanAmount = 1_000m,
            Charges = [charge]
        });
        db.FinancialTransactions.Add(transaction);
        db.SaveChanges();
        return new SeededChargeTransaction(institutionId, branchId, makerId, checkerId, loanId,
            chargeId, transactionId, cashLedgerId, incomeLedgerId);
    }

    private sealed record SeededChargeTransaction(
        Guid InstitutionId, Guid BranchId, Guid MakerId, Guid CheckerId, Guid LoanId,
        Guid ChargeId, Guid TransactionId, Guid CashLedgerId, Guid IncomeLedgerId);
}
