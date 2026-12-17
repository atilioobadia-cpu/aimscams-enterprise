using System.Net;
using System.Net.Http.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Transactions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Aimscams.Enterprise.Api.Tests;

public class AccrualWorkflowTests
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
                {
                    context.User = new System.Security.Claims.ClaimsPrincipal(new System.Security.Claims.ClaimsIdentity(
                        [new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.NameIdentifier, id.ToString()),
                         new System.Security.Claims.Claim("amr", "mfa")], "synthetic"));
                }
                await nextMiddleware();
            });
            next(app);
        };
    }

    private sealed record Seeded(
        Guid UserId, Guid InstitutionId, Guid AssetLedgerId, Guid IncomeLedgerId, Guid AlternativeIncomeLedgerId, Guid LiabilityLedgerId);

    private static async Task<Seeded> SeedAsync(
        WebApplicationFactory<Program> app, Guid? userId, IEnumerable<string> permissions)
    {
        var actorId = userId ?? Guid.NewGuid();
        var institution = Guid.NewGuid();
        var role = Guid.NewGuid();
        var asset = Guid.NewGuid();
        var income = Guid.NewGuid();
        var alternativeIncome = Guid.NewGuid();
        var liability = Guid.NewGuid();
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        db.Users.Add(new StaffUser { Id = actorId, InstitutionId = institution, NormalizedUserName = actorId.ToString("N") });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = actorId, RoleId = role });
        foreach (var permission in permissions)
            db.RoleAccessGrants.Add(new RoleAccessGrant
            {
                Id = Guid.NewGuid(),
                RoleId = role,
                InstitutionId = institution,
                InstitutionWide = true,
                Permission = permission
            });
        var assetGroup = Guid.NewGuid();
        var incomeGroup = Guid.NewGuid();
        var liabilityGroup = Guid.NewGuid();
        db.CoaGroups.AddRange(
            new CoaGroup { Id = assetGroup, InstitutionId = institution, Name = "Assets", Code = "A", GroupType = "Asset" },
            new CoaGroup { Id = incomeGroup, InstitutionId = institution, Name = "Income", Code = "I", GroupType = "Income" },
            new CoaGroup { Id = liabilityGroup, InstitutionId = institution, Name = "Liabilities", Code = "L", GroupType = "Liability" });
        db.CoaLedgers.AddRange(
            new CoaLedger { Id = asset, InstitutionId = institution, GroupId = assetGroup, Code = "1505", Name = "Interest Receivable", IsActive = true },
            new CoaLedger { Id = income, InstitutionId = institution, GroupId = incomeGroup, Code = "4001", Name = "Interest Income on Asset Loan", IsActive = true },
            new CoaLedger { Id = alternativeIncome, InstitutionId = institution, GroupId = incomeGroup, Code = "4002", Name = "Interest Income on Emergency Loan", IsActive = true },
            new CoaLedger { Id = liability, InstitutionId = institution, GroupId = liabilityGroup, Code = "2000", Name = "Member Deposits", IsActive = true });
        await db.SaveChangesAsync();
        return new Seeded(actorId, institution, asset, income, alternativeIncome, liability);
    }

    [Fact]
    public async Task Automated_run_requires_posting_permission()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var seeded = await SeedAsync(app, null, ["accounting.view"]);
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", seeded.UserId.ToString());
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var forbidden = await client.PostAsync($"/api/accounting/interest-accrual/run?asOfDate={today:yyyy-MM-dd}", null);
        Assert.Equal(HttpStatusCode.Forbidden, forbidden.StatusCode);
    }

    [Fact]
    public async Task Automated_run_without_configuration_is_blocked_and_changes_nothing()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var seeded = await SeedAsync(app, null, ["accounting.view", "transactions.create"]);
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", seeded.UserId.ToString());
        var today = DateOnly.FromDateTime(DateTime.UtcNow);

        var response = await client.PostAsync($"/api/accounting/interest-accrual/run?asOfDate={today:yyyy-MM-dd}", null);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<InterestAccrualRunResult>();
        Assert.NotNull(result);
        Assert.Equal("BlockedConfiguration", result!.Status);
        Assert.Equal(0, result.AccruedMinorUnits);

        using var scope = app.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Empty(context.FinancialTransactions);
        Assert.Empty(context.JournalEntries);
        Assert.Empty(context.LedgerBalances);
    }

    [Fact]
    public async Task Configured_accrual_posts_balanced_journal_once_and_records_history()
    {
        var database = Guid.NewGuid().ToString();
        await using var app = CreateApp(database);
        var seeded = await SeedAsync(app, null, ["transactions.create", "accounting.view"]);
        var loanId = await SeedScheduledLoanAsync(app, seeded, new DateOnly(2026, 12, 12));
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", seeded.UserId.ToString());

        var first = await client.PostAsync("/api/accounting/interest-accrual/run?asOfDate=2026-12-12", null);
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        var firstRun = await first.Content.ReadFromJsonAsync<InterestAccrualRunResult>();
        Assert.NotNull(firstRun);
        Assert.Equal("Completed", firstRun!.Status);
        Assert.Equal(1, firstRun.LoansProcessed);
        Assert.Equal(1, firstRun.LoansAccrued);
        Assert.Equal(1_250, firstRun.AccruedMinorUnits);

        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var loan = await db.LoanAccounts.SingleAsync(item => item.Id == loanId);
            Assert.Equal(1_250, loan.AccruedInterestMinorUnits);

            var transaction = await db.FinancialTransactions.SingleAsync(item => item.LoanAccountId == loanId);
            Assert.Equal(TransactionStatus.Posted, transaction.Status);
            Assert.Equal("ACCRUE_INTEREST", transaction.LoanOperation);
            Assert.Equal("AUTO-ACCRUAL-" + loanId.ToString("N") + "-20261212", transaction.SourceReference);

            var journal = await db.JournalEntries.SingleAsync(item => item.TransactionId == transaction.Id);
            Assert.Equal(1_250, journal.TotalDebitMinorUnits);
            Assert.Equal(1_250, journal.TotalCreditMinorUnits);
            var lines = await db.JournalLines.Where(item => item.JournalEntryId == journal.Id).ToListAsync();
            Assert.Collection(lines.OrderBy(item => item.LineNo),
                debit => { Assert.Equal(seeded.AssetLedgerId, debit.LedgerId); Assert.Equal(1_250, debit.DebitMinorUnits); Assert.Equal("InterestReceivable", debit.Component); },
                credit => { Assert.Equal(seeded.AlternativeIncomeLedgerId, credit.LedgerId); Assert.Equal(1_250, credit.CreditMinorUnits); Assert.Equal("Interest", credit.Component); });
            Assert.True(await db.AuditEvents.AnyAsync(item => item.Action == "interest-accrual-posted" && item.EntityId == firstRun.RunId.ToString()));
        }

        var repeated = await client.PostAsync("/api/accounting/interest-accrual/run?asOfDate=2026-12-12", null);
        Assert.Equal(HttpStatusCode.OK, repeated.StatusCode);
        var repeatedRun = await repeated.Content.ReadFromJsonAsync<InterestAccrualRunResult>();
        Assert.NotNull(repeatedRun);
        Assert.Equal("Completed", repeatedRun!.Status);
        Assert.Equal(0, repeatedRun.LoansAccrued);
        Assert.Equal(1, repeatedRun.LoansSkipped);
        Assert.Equal(0, repeatedRun.AccruedMinorUnits);

        var history = await client.GetFromJsonAsync<List<InterestAccrualJobRun>>("/api/accounting/interest-accrual/history");
        Assert.NotNull(history);
        Assert.Equal(2, history!.Count);
        using var verifyScope = app.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Single(await verifyDb.FinancialTransactions.Where(item => item.LoanAccountId == loanId).ToListAsync());
        Assert.Single(await verifyDb.JournalEntries.ToListAsync());
        Assert.Equal(1_250, (await verifyDb.LedgerBalances.SingleAsync(item => item.LedgerId == seeded.AssetLedgerId)).DebitMinorUnits);
        Assert.Equal(1_250, (await verifyDb.LedgerBalances.SingleAsync(item => item.LedgerId == seeded.AlternativeIncomeLedgerId)).CreditMinorUnits);
    }

    [Fact]
    public async Task Accrual_before_posting_configuration_effective_date_is_blocked()
    {
        var database = Guid.NewGuid().ToString();
        await using var app = CreateApp(database);
        var seeded = await SeedAsync(app, null, ["transactions.create"]);
        var asOfDate = new DateOnly(2026, 12, 12);
        var loanId = await SeedScheduledLoanAsync(app, seeded, asOfDate);
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var settings = await db.AccrualPostingSettings.SingleAsync(item => item.InstitutionId == seeded.InstitutionId);
            settings.EffectiveFrom = asOfDate.AddDays(1);
            await db.SaveChangesAsync();
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", seeded.UserId.ToString());
        var response = await client.PostAsync($"/api/accounting/interest-accrual/run?asOfDate={asOfDate:yyyy-MM-dd}", null);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<InterestAccrualRunResult>();
        Assert.NotNull(result);
        Assert.Equal("BlockedConfiguration", result!.Status);
        Assert.Equal(0, result.AccruedMinorUnits);

        using var verifyScope = app.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Equal(0, (await verifyDb.LoanAccounts.SingleAsync(item => item.Id == loanId)).AccruedInterestMinorUnits);
        Assert.Empty(await verifyDb.FinancialTransactions.ToListAsync());
        Assert.Empty(await verifyDb.JournalEntries.ToListAsync());
        Assert.Empty(await verifyDb.LedgerBalances.ToListAsync());
    }

    [Fact]
    public async Task Automated_run_skips_loan_without_a_product_income_ledger_mapping()
    {
        var database = Guid.NewGuid().ToString();
        await using var app = CreateApp(database);
        var seeded = await SeedAsync(app, null, ["transactions.create"]);
        var asOfDate = new DateOnly(2026, 12, 12);
        var loanId = await SeedScheduledLoanAsync(app, seeded, asOfDate);
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var loan = await db.LoanAccounts.SingleAsync(item => item.Id == loanId);
            loan.InterestIncomeLedgerId = null;
            await db.SaveChangesAsync();
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", seeded.UserId.ToString());
        var response = await client.PostAsync($"/api/accounting/interest-accrual/run?asOfDate={asOfDate:yyyy-MM-dd}", null);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<InterestAccrualRunResult>();
        Assert.NotNull(result);
        Assert.Equal("Completed", result!.Status);
        Assert.Equal(1, result.LoansSkipped);
        Assert.Equal(0, result.AccruedMinorUnits);

        using var verifyScope = app.Services.CreateScope();
        var verifyDb = verifyScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Equal(0, (await verifyDb.LoanAccounts.SingleAsync(item => item.Id == loanId)).AccruedInterestMinorUnits);
        Assert.Empty(await verifyDb.FinancialTransactions.ToListAsync());
        Assert.Empty(await verifyDb.JournalEntries.ToListAsync());
    }

    private static async Task<Guid> SeedScheduledLoanAsync(
        WebApplicationFactory<Program> app, Seeded seeded, DateOnly dueDate)
    {
        var loanId = Guid.NewGuid();
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        db.AccrualPostingSettings.Add(new AccrualPostingSettings
        {
            InstitutionId = seeded.InstitutionId,
            DebitLedgerId = seeded.AssetLedgerId,
            CreditLedgerId = seeded.IncomeLedgerId, // Legacy global mapping must not override the loan snapshot.
            SystemActorUserId = seeded.UserId,
            Currency = "TZS",
            Enabled = true,
            EffectiveFrom = dueDate
        });
        db.LoanAccounts.Add(new LoanAccount
        {
            Id = loanId,
            InstitutionId = seeded.InstitutionId,
            AccountNumber = "LN-ACCRUAL-" + loanId.ToString("N")[..8],
            ClientId = Guid.NewGuid(),
            MemberName = "Isolated accrual fixture",
            ProductId = Guid.NewGuid(),
            ProductName = "Isolated accrual fixture",
            LoanOfficerId = seeded.UserId,
            LoanOfficerName = "Test actor",
            Status = "ACTIVE",
            AccrualInterestCalculationTerm = "On Due Date",
            InterestRatePeriod = "Month",
            InterestIncomeLedgerId = seeded.AlternativeIncomeLedgerId
        });
        db.LoanScheduleInstallments.Add(new LoanScheduleInstallment
        {
            Id = Guid.NewGuid(),
            InstitutionId = seeded.InstitutionId,
            LoanAccountId = loanId,
            Sequence = 1,
            DueDate = dueDate,
            PrincipalDueMinorUnits = 10_000,
            InterestDueMinorUnits = 1_250
        });
        await db.SaveChangesAsync();
        return loanId;
    }

    [Fact]
    public async Task Settings_reject_wrong_ledger_types_and_incomplete_enable()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var seeded = await SeedAsync(app, null, ["settings.accounting.view", "settings.accounting.edit"]);
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", seeded.UserId.ToString());

        var incomplete = await client.PutAsJsonAsync("/api/accounting/interest-accrual/settings",
            new AccrualPostingSettingsInput(seeded.AssetLedgerId, null, "TZS", true, null));
        Assert.Equal(HttpStatusCode.BadRequest, incomplete.StatusCode);

        var wrongDebit = await client.PutAsJsonAsync("/api/accounting/interest-accrual/settings",
            new AccrualPostingSettingsInput(seeded.LiabilityLedgerId, seeded.UserId, "TZS", true, null));
        Assert.Equal(HttpStatusCode.BadRequest, wrongDebit.StatusCode);

        var unknownActor = await client.PutAsJsonAsync("/api/accounting/interest-accrual/settings",
            new AccrualPostingSettingsInput(seeded.AssetLedgerId, Guid.NewGuid(), "TZS", true, null));
        Assert.Equal(HttpStatusCode.BadRequest, unknownActor.StatusCode);
    }

    [Fact]
    public async Task Settings_round_trip_validates_against_chart_of_accounts()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var seeded = await SeedAsync(app, null, ["settings.accounting.view", "settings.accounting.edit"]);
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", seeded.UserId.ToString());

        var saved = await client.PutAsJsonAsync("/api/accounting/interest-accrual/settings",
            new AccrualPostingSettingsInput(seeded.AssetLedgerId, seeded.UserId, "TZS", true, null));
        Assert.Equal(HttpStatusCode.OK, saved.StatusCode);
        var view = await saved.Content.ReadFromJsonAsync<AccrualPostingSettingsView>();
        Assert.NotNull(view);
        Assert.True(view!.Configured);
        Assert.Equal("1505", view.DebitLedgerCode);

        var read = await client.GetFromJsonAsync<AccrualPostingSettingsView>("/api/accounting/interest-accrual/settings");
        Assert.NotNull(read);
        Assert.True(read!.Configured);
        Assert.Equal("TZS", read.Currency);
    }

    [Fact]
    public async Task Settings_require_edit_permission()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var seeded = await SeedAsync(app, null, ["settings.accounting.view"]);
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", seeded.UserId.ToString());

        var response = await client.PutAsJsonAsync("/api/accounting/interest-accrual/settings",
            new AccrualPostingSettingsInput(seeded.AssetLedgerId, seeded.UserId, "TZS", true, null));
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public void Scheduler_next_run_moves_to_next_day_after_run_time()
    {
        var options = new InterestAccrualSchedulerOptions
        {
            Enabled = true,
            TimeZoneId = "Africa/Dar_es_Salaam",
            RunAtLocalTime = "23:30"
        };
        var now = new DateTimeOffset(2026, 12, 5, 21, 0, 0, TimeSpan.Zero); // 00:00 local next day
        var next = InterestAccrualScheduler.NextRunUtc(now, options);
        Assert.Equal(new DateTimeOffset(2026, 12, 6, 20, 30, 0, TimeSpan.Zero), next);
    }

    [Fact]
    public void Scheduler_next_run_is_same_day_before_run_time()
    {
        var options = new InterestAccrualSchedulerOptions
        {
            Enabled = true,
            TimeZoneId = "Africa/Dar_es_Salaam",
            RunAtLocalTime = "23:30"
        };
        var now = new DateTimeOffset(2026, 12, 5, 9, 0, 0, TimeSpan.Zero); // 12:00 local
        var next = InterestAccrualScheduler.NextRunUtc(now, options);
        Assert.Equal(new DateTimeOffset(2026, 12, 5, 20, 30, 0, TimeSpan.Zero), next);
    }

    [Theory]
    [InlineData("", "23:30", "TimeZoneId")]
    [InlineData("Africa/Dar_es_Salaam", "25:00", "RunAtLocalTime")]
    [InlineData("Africa/Dar_es_Salaam", "23:30", null)]
    public void Scheduler_validation_rejects_unsafe_configuration(string zone, string runAt, string? expectedFragment)
    {
        var options = new InterestAccrualSchedulerOptions
        {
            Enabled = true,
            TimeZoneId = zone,
            RunAtLocalTime = runAt
        };
        var error = InterestAccrualScheduler.Validate(options);
        if (expectedFragment is null)
            Assert.Null(error);
        else
            Assert.Contains(expectedFragment, error);
    }

    [Fact]
    public void Scheduler_disabled_never_validates_timezone()
    {
        var options = new InterestAccrualSchedulerOptions
        {
            Enabled = false,
            TimeZoneId = "Not/AZone",
            RunAtLocalTime = "not-a-time"
        };
        Assert.Null(InterestAccrualScheduler.Validate(options));
    }
}
