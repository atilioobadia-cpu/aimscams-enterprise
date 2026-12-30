using System.Net;
using System.Net.Http.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Settings;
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

public class TrackAReconciliationTests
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
                        [new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.NameIdentifier, id.ToString()), new System.Security.Claims.Claim("amr", "mfa")], "synthetic"));
                }
                await nextMiddleware();
            });
            next(app);
        };
    }

    private static async Task<(Guid userId, Guid institutionId, Guid branchId, Guid cashBankAccountId, Guid ledgerId)> SeedAsync(
        WebApplicationFactory<Program> app, string[] permissions)
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var branch = Guid.NewGuid();
        var role = Guid.NewGuid();
        var cashBankAccountId = Guid.NewGuid();
        var ledgerId = Guid.NewGuid();
        var group = Guid.NewGuid();
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "TEST" });
        db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = role });
        foreach (var p in permissions)
            db.RoleAccessGrants.Add(new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = role, InstitutionId = institution, InstitutionWide = true, Permission = p });
        db.Branches.Add(new Branch { Id = branch, InstitutionId = institution, Name = "Main", Code = "MAIN", Region = "R", IsDefault = true, IsActive = true });
        db.CoaGroups.Add(new CoaGroup { Id = group, InstitutionId = institution, Name = "G", Code = "G", GroupType = "Asset" });
        db.CoaLedgers.Add(new CoaLedger { Id = ledgerId, InstitutionId = institution, GroupId = group, Name = "Cash", Code = "1000", IsActive = true });
        db.CashBankAccounts.Add(new CashBankAccount { Id = cashBankAccountId, InstitutionId = institution, Name = "Main Bank", Type = "Bank", AccountNumber = "123", AccountCode = "1000" });
        await db.SaveChangesAsync();
        return (userId, institution, branch, cashBankAccountId, ledgerId);
    }

    [Fact]
    public async Task BankReconciliation_ImportAndStatus()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch, cashBankAccountId, ledgerId) = await SeedAsync(app, new[] { "accounting.view", "settings.accounting.edit" });
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var importPayload = new List<BankStatementLineInput>
        {
            new BankStatementLineInput(DateOnly.FromDateTime(DateTime.UtcNow), DateOnly.FromDateTime(DateTime.UtcNow), "REF1", "Deposit", 1000)
        };
        var importResp = await client.PostAsJsonAsync($"/api/accounting/bank-reconciliation/import?cashBankAccountId={cashBankAccountId}", importPayload);
        Assert.Equal(HttpStatusCode.OK, importResp.StatusCode);

        var statusResp = await client.GetAsync($"/api/accounting/bank-reconciliation/status?cashBankAccountId={cashBankAccountId}");
        Assert.Equal(HttpStatusCode.OK, statusResp.StatusCode);
        var status = await statusResp.Content.ReadFromJsonAsync<BankReconciliationStatusView>();
        Assert.NotNull(status);
        Assert.Equal(1, status.TotalLines);
        Assert.Equal(1, status.UnmatchedLines);
    }

    [Fact]
    public async Task BankReconciliation_LinesAndMatches_Endpoints()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch, cashBankAccountId, ledgerId) = await SeedAsync(app, new[] { "accounting.view", "settings.accounting.edit" });
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var linesResp = await client.GetAsync($"/api/accounting/bank-reconciliation/lines?cashBankAccountId={cashBankAccountId}");
        Assert.Equal(HttpStatusCode.OK, linesResp.StatusCode);

        var matchesResp = await client.GetAsync("/api/accounting/bank-reconciliation/matches");
        Assert.Equal(HttpStatusCode.OK, matchesResp.StatusCode);

        var autoResp = await client.PostAsync("/api/accounting/bank-reconciliation/auto-match", null);
        Assert.Equal(HttpStatusCode.OK, autoResp.StatusCode);
    }

    [Fact]
    public async Task BankReconciliation_AutoMatchSkipsAmbiguousLedgerCodes()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch, cashBankAccountId, ledgerId) = await SeedAsync(app, new[] { "accounting.view", "settings.accounting.edit" });
        using (var scope = app.Services.CreateScope())
        {
            var context = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            context.CoaLedgers.Add(new CoaLedger
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                GroupId = Guid.NewGuid(),
                Name = "Duplicate code ledger",
                Code = "1000",
                IsActive = true
            });
            await context.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.PostAsync("/api/accounting/bank-reconciliation/auto-match", null);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task BankReconciliation_Writes_DenyReadOnlyAccountingViewer()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, _, _, cashBankAccountId, _) = await SeedAsync(app, new[] { "accounting.view" });
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var importPayload = new List<BankStatementLineInput>
        {
            new BankStatementLineInput(DateOnly.FromDateTime(DateTime.UtcNow), DateOnly.FromDateTime(DateTime.UtcNow), "REF1", "Deposit", 1000)
        };
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsJsonAsync($"/api/accounting/bank-reconciliation/import?cashBankAccountId={cashBankAccountId}", importPayload)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsync("/api/accounting/bank-reconciliation/auto-match", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsync($"/api/accounting/bank-reconciliation/match?statementLineId={Guid.NewGuid()}&journalLineId={Guid.NewGuid()}", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsync($"/api/accounting/bank-reconciliation/unmatch?matchId={Guid.NewGuid()}", null)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.PostAsync($"/api/accounting/bank-reconciliation/exception?statementLineId={Guid.NewGuid()}&reason=test", null)).StatusCode);
    }

    [Fact]
    public async Task SavingsShareReconciliation_Endpoint()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch, cashBankAccountId, ledgerId) = await SeedAsync(app, new[] { "accounting.view" });
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var resp = await client.GetAsync("/api/accounting/savings-share-reconciliation");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
    }

    [Fact]
    public async Task SavingsShareReconciliation_EmptyDataDoesNotThrowOnDuplicateLedgerCodes()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch, cashBankAccountId, ledgerId) = await SeedAsync(app, new[] { "accounting.view" });
        using (var scope = app.Services.CreateScope())
        {
            var context = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            context.CoaLedgers.Add(new CoaLedger
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                GroupId = Guid.NewGuid(),
                Name = "Duplicate code ledger",
                Code = "1000",
                IsActive = true
            });
            await context.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.GetAsync("/api/accounting/savings-share-reconciliation");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<SavingsShareReconciliationView>();
        Assert.NotNull(result);
        Assert.False(result.HasSourceData);
        Assert.False(result.IsReconciled);
    }

    [Fact]
    public async Task SavingsShareReconciliation_AmbiguousLedgerMappingIsReportedWithoutChoosingLedger()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch, cashBankAccountId, ledgerId) = await SeedAsync(app, new[] { "accounting.view" });
        var productId = Guid.NewGuid();
        using (var scope = app.Services.CreateScope())
        {
            var context = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            context.CoaLedgers.Add(new CoaLedger
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                GroupId = Guid.NewGuid(),
                Name = "Duplicate code ledger",
                Code = "1000",
                IsActive = true
            });
            context.SavingsProducts.Add(new Aimscams.Enterprise.Api.Settings.SavingsProduct
            {
                Id = productId,
                InstitutionId = institution,
                Name = "Test savings",
                Type = "Savings",
                GeneralLedgerCode = "1000"
            });
            context.SavingsAccounts.Add(new SavingsAccount
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                ClientId = Guid.NewGuid(),
                ProductId = productId,
                AccountNumber = "TEST-SAV-1",
                BalanceMinorUnits = 250
            });
            await context.SaveChangesAsync();
        }
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var response = await client.GetAsync("/api/accounting/savings-share-reconciliation");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var result = await response.Content.ReadFromJsonAsync<SavingsShareReconciliationView>();
        Assert.NotNull(result);
        Assert.True(result.HasSourceData);
        Assert.False(result.IsReconciled);
        var item = Assert.Single(result.Items);
        Assert.Equal("Ambiguous", item.LedgerMappingStatus);
        Assert.False(item.IsReconciled);
        Assert.Equal(0, item.GlNetMinorUnits);
    }

    [Fact]
    public async Task BranchConsolidation_Endpoint()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch, cashBankAccountId, ledgerId) = await SeedAsync(app, new[] { "accounting.view" });
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var resp = await client.GetAsync("/api/accounting/branch-consolidation");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
    }

    [Fact]
    public async Task InterestAccrual_RunAndHistory()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch, cashBankAccountId, ledgerId) = await SeedAsync(app, new[] { "accounting.view", "transactions.create" });
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var runResp = await client.PostAsync($"/api/accounting/interest-accrual/run?asOfDate={today:yyyy-MM-dd}", null);
        Assert.Equal(HttpStatusCode.OK, runResp.StatusCode);

        var histResp = await client.GetAsync("/api/accounting/interest-accrual/history");
        Assert.Equal(HttpStatusCode.OK, histResp.StatusCode);
    }

    [Fact]
    public async Task BankReconciliation_ManualMatchAndUnmatch()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch, cashBankAccountId, ledgerId) = await SeedAsync(app, new[] { "accounting.view", "settings.accounting.edit" });
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        // import a line
        var importPayload = new List<BankStatementLineInput>
        {
            new BankStatementLineInput(DateOnly.FromDateTime(DateTime.UtcNow), DateOnly.FromDateTime(DateTime.UtcNow), "REF2", "Deposit", 500)
        };
        var importResp = await client.PostAsJsonAsync($"/api/accounting/bank-reconciliation/import?cashBankAccountId={cashBankAccountId}", importPayload);
        var lines = await importResp.Content.ReadFromJsonAsync<List<BankStatementLine>>();
        Assert.NotNull(lines);
        var lineId = lines![0].Id;

        // create a journal line by inserting directly
        Guid journalLineId;
        using (var scope = app.Services.CreateScope())
        {
            var dbctx = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var entry = new JournalEntry
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                TransactionId = Guid.NewGuid(),
                Number = "J1",
                PostingDate = DateOnly.FromDateTime(DateTime.UtcNow),
                ValueDate = DateOnly.FromDateTime(DateTime.UtcNow),
                Currency = "TZS",
                TotalDebitMinorUnits = 500,
                TotalCreditMinorUnits = 500,
                ActorUserId = userId,
                CreatedAt = DateTimeOffset.UtcNow
            };
            dbctx.JournalEntries.Add(entry);
            var jl = new JournalLine
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                JournalEntryId = entry.Id,
                LedgerId = ledgerId,
                LedgerCode = "1000",
                LedgerName = "Cash",
                LineNo = 1,
                DebitMinorUnits = 500,
                CreditMinorUnits = 0,
                Memo = "REF2"
            };
            dbctx.JournalLines.Add(jl);
            await dbctx.SaveChangesAsync();
            journalLineId = jl.Id;
        }

        var matchResp = await client.PostAsync($"/api/accounting/bank-reconciliation/match?statementLineId={lineId}&journalLineId={journalLineId}", null);
        Assert.Equal(HttpStatusCode.OK, matchResp.StatusCode);

        var matchesResp = await client.GetAsync("/api/accounting/bank-reconciliation/matches");
        var matches = await matchesResp.Content.ReadFromJsonAsync<List<BankReconciliationMatchView>>();
        Assert.NotNull(matches);
        Assert.True(matches!.Count >= 1);

        // unmatch
        var matchId = matches[0].Id;
        var unmatchResp = await client.PostAsync($"/api/accounting/bank-reconciliation/unmatch?matchId={matchId}", null);
        Assert.Equal(HttpStatusCode.OK, unmatchResp.StatusCode);
    }

    [Fact]
    public async Task BankReconciliation_PermissionDenied()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch, cashBankAccountId, ledgerId) = await SeedAsync(app, new[] { "loans.view" });
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var resp = await client.GetAsync("/api/accounting/bank-reconciliation/lines");
        Assert.Equal(HttpStatusCode.Forbidden, resp.StatusCode);
    }

    [Fact]
    public async Task InterestAccrual_DuplicateRun_Idempotent()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch, cashBankAccountId, ledgerId) = await SeedAsync(app, new[] { "accounting.view", "transactions.create" });
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var r1 = await client.PostAsync($"/api/accounting/interest-accrual/run?asOfDate={today:yyyy-MM-dd}", null);
        var r2 = await client.PostAsync($"/api/accounting/interest-accrual/run?asOfDate={today:yyyy-MM-dd}", null);
        Assert.Equal(HttpStatusCode.OK, r1.StatusCode);
        Assert.Equal(HttpStatusCode.OK, r2.StatusCode);
        // both runs recorded
        var hist = await client.GetAsync("/api/accounting/interest-accrual/history");
        var runs = await hist.Content.ReadFromJsonAsync<List<InterestAccrualJobRun>>();
        Assert.True(runs!.Count >= 2);
    }

    [Fact]
    public async Task BranchConsolidation_FilterByBranch()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        var (userId, institution, branch, cashBankAccountId, ledgerId) = await SeedAsync(app, new[] { "accounting.view" });
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());

        var resp = await client.GetAsync($"/api/accounting/branch-consolidation?branchId={branch}");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
    }

    [Fact]
    public async Task Unauthenticated_Rejected()
    {
        var db = Guid.NewGuid().ToString();
        await using var app = CreateApp(db);
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/accounting/bank-reconciliation/lines")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/accounting/savings-share-reconciliation")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/accounting/branch-consolidation")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/accounting/interest-accrual/history")).StatusCode);
    }
}
