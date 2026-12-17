using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class CoaContractValidationTests
{
    [Fact]
    public async Task Disbursement_accepts_debit_receivable_and_credit_cash()
    {
        await using var fixture = await CreateClientAsync(
            new LedgerSeed("1201", "Assets"), new LedgerSeed("1002", "Assets"));

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "LOAN_DISBURSEMENT",
            lines = new[]
            {
                Line(fixture, "1201", 100_000, 0, "Principal"),
                Line(fixture, "1002", 0, 100_000, "Cash")
            }
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Disbursement_rejects_reversed_debit_credit_direction()
    {
        await using var fixture = await CreateClientAsync(
            new LedgerSeed("1201", "Assets"), new LedgerSeed("1002", "Assets"));

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "LOAN_DISBURSEMENT",
            lines = new[]
            {
                Line(fixture, "1201", 0, 100_000, "Principal"),
                Line(fixture, "1002", 100_000, 0, "Cash")
            }
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Disbursement_rejects_loan_suspense_ledger_as_principal_receivable()
    {
        await using var fixture = await CreateClientAsync(
            new LedgerSeed("1206", "Assets"), new LedgerSeed("1002", "Assets"));

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "LOAN_DISBURSEMENT",
            lines = new[]
            {
                Line(fixture, "1206", 100_000, 0, "Principal"),
                Line(fixture, "1002", 0, 100_000, "Cash")
            }
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Disbursement_management_fee_must_use_the_fee_income_ledger()
    {
        await using var fixture = await CreateClientAsync(
            new LedgerSeed("1201", "Assets"),
            new LedgerSeed("1002", "Assets"),
            new LedgerSeed("4102", "Incomes"));

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "LOAN_DISBURSEMENT",
            lines = new[]
            {
                Line(fixture, "1201", 100_000, 0, "Principal"),
                Line(fixture, "1002", 0, 99_000, "Cash"),
                Line(fixture, "4102", 0, 1_000, "ManagementFee")
            }
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Repayment_requires_cash_debit_and_receivable_credit()
    {
        await using var fixture = await CreateClientAsync(
            new LedgerSeed("1002", "Assets"), new LedgerSeed("1201", "Assets"));

        var validResponse = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "REPAYMENT",
            lines = new[]
            {
                Line(fixture, "1002", 100_000, 0, "Cash"),
                Line(fixture, "1201", 0, 100_000, "Principal")
            }
        });
        Assert.Equal(HttpStatusCode.OK, validResponse.StatusCode);

        var wrongDirectionResponse = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "REPAYMENT",
            lines = new[]
            {
                Line(fixture, "1002", 0, 100_000, "Cash"),
                Line(fixture, "1201", 100_000, 0, "Principal")
            }
        });
        Assert.Equal(HttpStatusCode.BadRequest, wrongDirectionResponse.StatusCode);
    }

    [Fact]
    public async Task Repayment_rejects_income_ledger_as_principal()
    {
        await using var fixture = await CreateClientAsync(
            new LedgerSeed("1002", "Assets"), new LedgerSeed("4101", "Incomes"));

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "REPAYMENT",
            lines = new[]
            {
                Line(fixture, "1002", 100_000, 0, "Cash"),
                Line(fixture, "4101", 0, 100_000, "Principal")
            }
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Recovery_accepts_cash_debit_and_recovery_income_credit()
    {
        await using var fixture = await CreateClientAsync(
            new LedgerSeed("1002", "Assets"), new LedgerSeed("4001", "Incomes"));

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "RECOVERY",
            lines = new[]
            {
                Line(fixture, "1002", 100_000, 0, "Cash"),
                Line(fixture, "4001", 0, 100_000, "RecoveryIncome")
            }
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Recovery_rejects_reversed_debit_credit_direction()
    {
        await using var fixture = await CreateClientAsync(
            new LedgerSeed("1002", "Assets"), new LedgerSeed("4001", "Incomes"));

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "RECOVERY",
            lines = new[]
            {
                Line(fixture, "1002", 0, 100_000, "Cash"),
                Line(fixture, "4001", 100_000, 0, "RecoveryIncome")
            }
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Event_contract_rejects_unbalanced_journal()
    {
        await using var fixture = await CreateClientAsync(
            new LedgerSeed("1201", "Assets"), new LedgerSeed("1002", "Assets"));

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "LOAN_DISBURSEMENT",
            lines = new[]
            {
                Line(fixture, "1201", 100_000, 0, "Principal"),
                Line(fixture, "1002", 0, 99_999, "Cash")
            }
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Recovery_rejects_cash_or_income_on_wrong_account_type()
    {
        await using var fixture = await CreateClientAsync(
            new LedgerSeed("1002", "Assets"), new LedgerSeed("1201", "Assets"));

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "RECOVERY",
            lines = new[]
            {
                Line(fixture, "1002", 100_000, 0, "Cash"),
                Line(fixture, "1201", 0, 100_000, "RecoveryIncome")
            }
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Interest_accrual_requires_receivable_debit_and_income_credit()
    {
        await using var fixture = await CreateClientAsync(
            new LedgerSeed("1505", "Assets"), new LedgerSeed("4001", "Incomes"));

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "INTEREST_ACCRUAL",
            lines = new[]
            {
                Line(fixture, "1505", 1_250, 0, "InterestReceivable"),
                Line(fixture, "4001", 0, 1_250, "Interest")
            }
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Inactive_ledger_is_rejected()
    {
        await using var fixture = await CreateClientAsync(
            new LedgerSeed("1201", "Assets", IsActive: false), new LedgerSeed("1002", "Assets"));

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "LOAN_DISBURSEMENT",
            lines = new[]
            {
                Line(fixture, "1201", 1_000, 0, "Principal"),
                Line(fixture, "1002", 0, 1_000, "Cash")
            }
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Unknown_event_type_is_rejected()
    {
        await using var fixture = await CreateClientAsync(new LedgerSeed("1002", "Assets"));

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "UNMAPPED_EVENT",
            lines = new[] { Line(fixture, "1002", 100, 0, "Cash") }
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Eligible_ledger_lookup_uses_the_approved_event_component_mapping()
    {
        await using var fixture = await CreateClientAsync(
            new LedgerSeed("1201", "Assets"),
            new LedgerSeed("1206", "Assets"),
            new LedgerSeed("4101", "Incomes"),
            new LedgerSeed("4102", "Incomes"),
            new LedgerSeed("4103", "Assets"));
        using (var scope = fixture.App.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var grant = await db.RoleAccessGrants.SingleAsync();
            grant.Permission = "loans.edit";
            await db.SaveChangesAsync();
        }

        var principalResponse = await fixture.Client.GetAsync(
            "/api/accounting/coa-contract/eligible-ledgers?eventType=REPAYMENT&component=Principal");
        var principalRows = await principalResponse.Content.ReadFromJsonAsync<CoaEligibleLedger[]>();
        var chargeResponse = await fixture.Client.GetAsync(
            "/api/accounting/coa-contract/eligible-ledgers?eventType=REPAYMENT&component=Charges");
        var chargeRows = await chargeResponse.Content.ReadFromJsonAsync<CoaEligibleLedger[]>();

        Assert.Equal(HttpStatusCode.OK, principalResponse.StatusCode);
        Assert.Equal(HttpStatusCode.OK, chargeResponse.StatusCode);
        Assert.Equal(["1201"], principalRows!.Select(item => item.Code));
        Assert.Equal(["4101", "4102"], chargeRows!.Select(item => item.Code));
    }

    [Fact]
    public void Coa_group_aliases_resolve_to_accounting_classes_without_rewriting_chart_labels()
    {
        Assert.True(CoaGroupTypes.Matches("Assets", CoaAccountClass.Asset));
        Assert.True(CoaGroupTypes.Matches("Liabilities and Owners Equity", CoaAccountClass.Liability));
        Assert.True(CoaGroupTypes.Matches("Capital Account", CoaAccountClass.Equity));
        Assert.True(CoaGroupTypes.Matches("Incomes", CoaAccountClass.Income));
        Assert.True(CoaGroupTypes.Matches("Expenses", CoaAccountClass.Expense));
        Assert.False(CoaGroupTypes.IsSupported("Suspended Income"));
    }

    [Fact]
    public async Task Disbursement_rejects_a_balanced_journal_missing_cash_component()
    {
        await using var fixture = await CreateClientAsync(
            new LedgerSeed("1201", "Assets"), new LedgerSeed("4101", "Incomes"));

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/coa-contract/validate", new
        {
            eventType = "LOAN_DISBURSEMENT",
            lines = new[]
            {
                Line(fixture, "1201", 100_000, 0, "Principal"),
                Line(fixture, "4101", 0, 100_000, "ManagementFee")
            }
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Tax_rate_creation_requires_accounting_edit_permission()
    {
        await using var fixture = await CreateClientAsync();

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/tax-rates", new
        {
            name = "Test tax",
            code = "TEST",
            components = Array.Empty<object>()
        });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Tax_rate_creation_succeeds_with_accounting_edit_permission()
    {
        await using var fixture = await CreateClientAsync(new LedgerSeed("2101", "Liabilities"));
        using (var scope = fixture.App.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            var grant = await db.RoleAccessGrants.SingleAsync();
            grant.Permission = "settings.accounting.edit";
            await db.SaveChangesAsync();
        }

        var response = await fixture.Client.PostAsJsonAsync("/api/accounting/tax-rates", new
        {
            name = "Test tax",
            code = "TEST",
            components = new[] { new { name = "Tax component", code = "TAX", rate = 1.5m, ledgerCode = "2101" } }
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Fact]
    public async Task Cash_bank_account_update_requires_accounting_edit_permission()
    {
        await using var fixture = await CreateClientAsync();

        var response = await fixture.Client.PutAsJsonAsync(
            $"/api/accounting/cash-bank-accounts/{Guid.NewGuid()}",
            new { name = "Bank", type = "bank", accountCode = "1003", accountNumber = "TEST" });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Inter_branch_ledger_update_requires_accounting_edit_permission()
    {
        await using var fixture = await CreateClientAsync();

        var response = await fixture.Client.PutAsJsonAsync("/api/accounting/settings/inter-branch-ledger", new
        {
            ledgerId = (Guid?)null
        });

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    private static object Line(TestFixture fixture, string code, long debit, long credit, string component) => new
    {
        ledgerId = fixture.LedgerIds[code],
        debitMinorUnits = debit,
        creditMinorUnits = credit,
        component
    };

    private static async Task<TestFixture> CreateClientAsync(params LedgerSeed[] ledgerSeeds)
    {
        var userId = Guid.NewGuid();
        var institution = Guid.NewGuid();
        var roleId = Guid.NewGuid();
        var app = CreateApp(Guid.NewGuid().ToString());
        var ids = new Dictionary<string, Guid>(StringComparer.OrdinalIgnoreCase);
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Users.Add(new StaffUser { Id = userId, InstitutionId = institution, NormalizedUserName = "TEST" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = userId, RoleId = roleId });
            db.RoleAccessGrants.Add(new RoleAccessGrant
            {
                Id = Guid.NewGuid(),
                RoleId = roleId,
                InstitutionId = institution,
                InstitutionWide = true,
                Permission = "settings.accounting.view"
            });

            var groupsByType = new Dictionary<string, Guid>(StringComparer.OrdinalIgnoreCase);
            foreach (var seed in ledgerSeeds)
            {
                if (!groupsByType.TryGetValue(seed.GroupType, out var groupId))
                {
                    groupId = Guid.NewGuid();
                    groupsByType.Add(seed.GroupType, groupId);
                    db.CoaGroups.Add(new CoaGroup
                    {
                        Id = groupId,
                        InstitutionId = institution,
                        Name = $"{seed.GroupType} test group",
                        Code = $"G{groupsByType.Count}",
                        GroupType = seed.GroupType,
                        IsActive = true
                    });
                }
                var ledgerId = Guid.NewGuid();
                ids.Add(seed.Code, ledgerId);
                db.CoaLedgers.Add(new CoaLedger
                {
                    Id = ledgerId,
                    InstitutionId = institution,
                    GroupId = groupId,
                    Code = seed.Code,
                    Name = $"Test ledger {seed.Code}",
                    IsActive = seed.IsActive
                });
            }
            await db.SaveChangesAsync();
        }

        var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", userId.ToString());
        return new TestFixture(app, client, ids);
    }

    private static WebApplicationFactory<Program> CreateApp(string database) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder => builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
            services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(database));
            services.AddTransient<IStartupFilter, SyntheticIdentityFilter>();
        }));

    private sealed record LedgerSeed(string Code, string GroupType, bool IsActive = true);

    private sealed class TestFixture : IAsyncDisposable
    {
        private readonly WebApplicationFactory<Program> app;

        public TestFixture(
            WebApplicationFactory<Program> app,
            HttpClient client,
            IReadOnlyDictionary<string, Guid> ledgerIds)
        {
            this.app = app;
            App = app;
            Client = client;
            LedgerIds = ledgerIds;
        }

        public WebApplicationFactory<Program> App { get; }
        public HttpClient Client { get; }
        public IReadOnlyDictionary<string, Guid> LedgerIds { get; }

        public async ValueTask DisposeAsync()
        {
            Client.Dispose();
            await app.DisposeAsync();
        }
    }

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
}
