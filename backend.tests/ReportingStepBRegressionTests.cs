using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Reporting;
using Aimscams.Enterprise.Api.Security;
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

public sealed class ReportingStepBRegressionTests
{
    private static WebApplicationFactory<Program> CreateApp(string database) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseSetting("EmailChallenge:VerifierKey", Convert.ToBase64String(Enumerable.Repeat((byte)7, 32).ToArray()));
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
                services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(database));
                services.AddTransient<IStartupFilter, SyntheticIdentityFilter>();
            });
        });

    private sealed class SyntheticIdentityFilter : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.UseRouting();
            app.Use(async (context, nextMiddleware) =>
            {
                if (Guid.TryParse(context.Request.Headers["X-Test-User"], out var id))
                {
                    context.User = new ClaimsPrincipal(new ClaimsIdentity(
                        [new Claim(ClaimTypes.NameIdentifier, id.ToString()), new Claim("amr", "mfa")], "synthetic"));
                }
                await nextMiddleware();
            });
            next(app);
        };
    }

    [Fact]
    public async Task Notes_of_account_assigns_numeric_note_numbers_for_group_2200_and_unmapped_groups()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();
        var savingsGroupId = Guid.NewGuid();
        var customGroupId = Guid.NewGuid();

        db.CoaGroups.AddRange(
            new CoaGroup { Id = savingsGroupId, InstitutionId = institution, Code = "2200", Name = "MEMBERS SAVINGS AND DEPOSITS", GroupType = "Liabilities and Owners Equity" },
            new CoaGroup { Id = customGroupId, InstitutionId = institution, Code = "9900", Name = "CUSTOM GROUP", GroupType = "Assets" });
        db.CoaLedgers.AddRange(
            new CoaLedger { Id = Guid.NewGuid(), InstitutionId = institution, GroupId = savingsGroupId, Code = "2201", Name = "Member Savings", IsActive = true, OpeningBalanceMinorUnits = 500_000, OpeningBalanceDc = "Credit" },
            new CoaLedger { Id = Guid.NewGuid(), InstitutionId = institution, GroupId = customGroupId, Code = "9901", Name = "Custom Asset", IsActive = true, OpeningBalanceMinorUnits = 100_000, OpeningBalanceDc = "Debit" });
        await db.SaveChangesAsync();

        var view = await new NotesOfAccountService(db).GetAsync(institution, DateOnly.FromDateTime(DateTime.UtcNow), CancellationToken.None);

        var savingsNote = Assert.Single(view.Notes, n => n.GroupCode == "2200");
        var customNote = Assert.Single(view.Notes, n => n.GroupCode == "9900");
        Assert.Equal("13", savingsNote.NoteNumber);
        Assert.NotEqual("-", customNote.NoteNumber);
        Assert.True(int.TryParse(customNote.NoteNumber, out _));
    }

    [Fact]
    public async Task Loan_officer_income_resolves_branch_name_officer_fallback_and_minor_unit_fees()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var productId = Guid.NewGuid();

        db.Branches.Add(new Branch { Id = branchId, InstitutionId = institution, Name = "Central Branch", Code = "CTR", Region = "Dar es Salaam", IsActive = true });
        db.LoanAccounts.Add(new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            BranchId = branchId,
            ProductId = productId,
            ProductName = "Business Loan",
            AccountNumber = "LN-1001",
            LoanOfficerId = Guid.NewGuid(),
            LoanOfficerName = "",
            DisbursedPrincipalMinorUnits = 1_000_000,
            AccruedInterestMinorUnits = 50_000,
            ManagementFeeChargedMinorUnits = 8_001,
        });
        await db.SaveChangesAsync();

        var view = await new LoanOfficerIncomeReportService(db).GetAsync(institution, CancellationToken.None);
        var row = Assert.Single(view.Lines);

        Assert.Equal("Unassigned", row.LoanOfficer);
        Assert.Equal("Central Branch", row.Branch);
        Assert.Equal("Dar es Salaam", row.Region);
        Assert.Equal(branchId.ToString(), row.BranchId);
        Assert.Equal(productId.ToString(), row.ProductId);
        Assert.Equal(8_001, row.TotalFeesMinorUnits);
        Assert.Equal(1_058_001, row.TotalIncomeMinorUnits);
    }

    [Fact]
    public async Task Fee_status_report_uses_management_fee_minor_units_without_multiplying_by_100()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();

        db.LoanAccounts.Add(new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            AccountNumber = "LN-FEE-1",
            MemberName = "Synthetic Member",
            ManagementFeeChargedMinorUnits = 8_001,
        });
        await db.SaveChangesAsync();

        var view = await new FeeStatusReportService(db).GetAsync(institution, CancellationToken.None);
        var row = Assert.Single(view.Lines);

        Assert.Equal(8_001, row.FeeAmountMinorUnits);
        Assert.Equal(0, row.PaidAmountMinorUnits);
        Assert.Equal(8_001, row.OutstandingAmountMinorUnits);
    }

    [Fact]
    public async Task Deferred_interest_report_resolves_names_principal_and_filter_ids()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var groupId = Guid.NewGuid();
        var policyId = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        var officerId = Guid.NewGuid();
        var productId = Guid.NewGuid();

        db.Branches.Add(new Branch { Id = branchId, InstitutionId = institution, Name = "Mwanza Branch", Code = "MWZ", Region = "Mwanza", IsActive = true });
        db.MemberGroups.Add(new MemberGroup { Id = groupId, InstitutionId = institution, BranchId = branchId, Name = "Umoja Group" });
        db.MembershipPolicies.Add(new MembershipPolicy { Id = policyId, InstitutionId = institution, Name = "Standard Policy", MemberType = "Individual", Status = "Active" });
        db.Clients.Add(new Client { Id = clientId, InstitutionId = institution, BranchId = branchId, GroupId = groupId, MembershipPolicyId = policyId, FullName = "Juma Ally", ClientType = "GROUP" });
        db.LoanAccounts.Add(new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            BranchId = branchId,
            ClientId = clientId,
            ProductId = productId,
            ProductName = "Business Loan",
            LoanOfficerId = officerId,
            LoanOfficerName = "Officer A",
            AccountNumber = "LN-DEF-1",
            MemberName = "Juma Ally",
            LoanAmount = 2500m,
            DisbursedPrincipalMinorUnits = 0,
            SuspendedInterestMinorUnits = 15_000,
        });
        await db.SaveChangesAsync();

        var view = await new DeferredInterestReportService(db).GetAsync(institution, CancellationToken.None);
        var row = Assert.Single(view.Lines);

        Assert.Equal("Mwanza Branch", row.Branch);
        Assert.Equal("Umoja Group", row.Group);
        Assert.Equal("GROUP", row.MemberType);
        Assert.Equal("Standard Policy", row.MembershipPolicy);
        Assert.Equal(250_000, row.PrincipalAmountMinorUnits);
        Assert.Equal(15_000, row.DeferredInterestMinorUnits);
        Assert.Equal(officerId.ToString(), row.LoanOfficerId);
        Assert.Equal(productId.ToString(), row.ProductId);
        Assert.Equal(branchId.ToString(), row.BranchId);
        Assert.Equal(groupId.ToString(), row.GroupId);
        Assert.Equal("Mwanza", row.Region);
    }

    [Fact]
    public async Task Issued_loans_and_arrears_report_resolves_branch_name_amounts_and_filter_ids()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var productId = Guid.NewGuid();

        db.Branches.Add(new Branch { Id = branchId, InstitutionId = institution, Name = "Arusha Main", Code = "ARU", Region = "Arusha", IsActive = true });
        db.LoanAccounts.Add(new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            BranchId = branchId,
            ProductId = productId,
            ProductName = "Housing Loan",
            AccountNumber = "LN-ISS-1",
            MemberName = "Amina Said",
            LoanAmount = 1000m,
            Balance = 750m,
            DisbursedPrincipalMinorUnits = 0,
            OverdueDays = 10,
            Status = "APPROVED",
        });
        await db.SaveChangesAsync();

        var view = await new IssuedLoansAndArrearsReportService(db).GetAsync(institution, CancellationToken.None);
        var row = Assert.Single(view.Lines);

        Assert.Equal("Arusha Main", row.Branch);
        Assert.Equal(100_000, row.LoanAmountMinorUnits);
        Assert.Equal(75_000, row.OutstandingBalanceMinorUnits);
        Assert.Equal(branchId.ToString(), row.BranchId);
        Assert.Equal(productId.ToString(), row.ProductId);
    }

    [Fact]
    public async Task Loan_insurance_report_resolves_branch_name_loan_amount_and_filter_ids()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var groupId = Guid.NewGuid();
        var clientId = Guid.NewGuid();
        var officerId = Guid.NewGuid();
        var productId = Guid.NewGuid();

        db.Branches.Add(new Branch { Id = branchId, InstitutionId = institution, Name = "Dodoma HQ", Code = "DOD", Region = "Dodoma", IsActive = true });
        db.Clients.Add(new Client { Id = clientId, InstitutionId = institution, BranchId = branchId, GroupId = groupId, FullName = "Grace Mushi" });
        db.LoanAccounts.Add(new LoanAccount
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            BranchId = branchId,
            ClientId = clientId,
            ProductId = productId,
            ProductName = "Emergency Loan",
            LoanOfficerId = officerId,
            AccountNumber = "LN-INS-1",
            MemberName = "Grace Mushi",
            LoanAmount = 500m,
            DisbursedPrincipalMinorUnits = 0,
            Status = "ACTIVE",
        });
        await db.SaveChangesAsync();

        var view = await new LoanInsuranceReportService(db).GetAsync(institution, CancellationToken.None);
        var row = Assert.Single(view.Lines);

        Assert.Equal("Dodoma HQ", row.Branch);
        Assert.Equal(50_000, row.LoanAmountMinorUnits);
        Assert.Equal(0, row.InsuranceAmountMinorUnits);
        Assert.Equal(branchId.ToString(), row.BranchId);
        Assert.Equal(groupId.ToString(), row.GroupId);
        Assert.Equal("Dodoma", row.Region);
        Assert.Equal(officerId.ToString(), row.LoanOfficerId);
        Assert.Equal(productId.ToString(), row.ProductId);
    }

    [Fact]
    public async Task Guarantors_report_populates_national_id_relationship_and_status()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();
        var loanId = Guid.NewGuid();
        var guarantorClientId = Guid.NewGuid();

        db.LoanAccounts.Add(new LoanAccount
        {
            Id = loanId,
            InstitutionId = institution,
            AccountNumber = "LN-GUA-1",
            MemberName = "Borrower One",
            Status = "ACTIVE",
        });
        db.Clients.Add(new Client
        {
            Id = guarantorClientId,
            InstitutionId = institution,
            FullName = "Guarantor One",
            Phone = "+255700000001",
            NationalId = "19920101-12345-00001-01",
            Status = "ACTIVE",
        });
        db.LoanGuarantors.Add(new LoanGuarantor
        {
            Id = Guid.NewGuid(),
            InstitutionId = institution,
            LoanAccountId = loanId,
            GuarantorClientId = guarantorClientId,
            GuaranteedAmountMinorUnits = 200_000,
        });
        await db.SaveChangesAsync();

        var view = await new GuarantorsReportService(db).GetAsync(institution, CancellationToken.None);
        var row = Assert.Single(view.Lines);

        Assert.Equal("19920101-12345-00001-01", row.GuarantorNationalId);
        Assert.Equal("Member guarantor", row.Relationship);
        Assert.Equal("ACTIVE", row.Status);
    }

    [Fact]
    public async Task Risk_classification_excludes_zero_exposure_loans()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        await using var db = new EnterpriseDbContext(options);
        var institution = Guid.NewGuid();

        db.LoanAccounts.AddRange(
            new LoanAccount { Id = Guid.NewGuid(), InstitutionId = institution, AccountNumber = "LN-ZERO", Status = "NEW", DisbursedPrincipalMinorUnits = 0, Balance = 0m, OverdueDays = 0 },
            new LoanAccount { Id = Guid.NewGuid(), InstitutionId = institution, AccountNumber = "LN-LIVE", Status = "ACTIVE", DisbursedPrincipalMinorUnits = 100_000, RepaidPrincipalMinorUnits = 20_000, OverdueDays = 10 });
        await db.SaveChangesAsync();

        var view = await new RiskClassificationOfAssetsReportService(db).GetAsync(institution, CancellationToken.None);
        var normal = Assert.Single(view.Lines, l => l.Category.StartsWith("Normal", StringComparison.Ordinal));

        Assert.Equal(1, normal.LoanCount);
        Assert.Equal(80_000, normal.TotalAmountMinorUnits);
        Assert.Equal(0, normal.ProvisionAmountMinorUnits);
    }

    [Fact]
    public async Task Report_filter_options_endpoints_are_branch_scoped_and_enforce_authorization()
    {
        var dbName = Guid.NewGuid().ToString();
        await using var app = CreateApp(dbName);
        var institution = Guid.NewGuid();
        var allowedBranch = Guid.NewGuid();
        var foreignBranch = Guid.NewGuid();
        var authorizedUser = Guid.NewGuid();
        var unauthorizedUser = Guid.NewGuid();
        var authorizedRole = Guid.NewGuid();
        var unauthorizedRole = Guid.NewGuid();

        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            db.Branches.AddRange(
                new Branch { Id = allowedBranch, InstitutionId = institution, Name = "Allowed Branch", Code = "AB", Region = "North", IsActive = true },
                new Branch { Id = foreignBranch, InstitutionId = institution, Name = "Foreign Branch", Code = "FB", Region = "South", IsActive = true });
            db.Users.AddRange(
                new StaffUser { Id = authorizedUser, InstitutionId = institution, HasAccessToAllBranches = false, FullName = "Teller Alice", NormalizedUserName = "ALICE" },
                new StaffUser { Id = unauthorizedUser, InstitutionId = institution, HasAccessToAllBranches = false, FullName = "No Access", NormalizedUserName = "NOACCESS" });
            db.UserRoles.AddRange(
                new IdentityUserRole<Guid> { UserId = authorizedUser, RoleId = authorizedRole },
                new IdentityUserRole<Guid> { UserId = unauthorizedUser, RoleId = unauthorizedRole });
            db.UserBranchAccesses.Add(new UserBranchAccess { Id = Guid.NewGuid(), InstitutionId = institution, UserId = authorizedUser, BranchId = allowedBranch });
            db.RoleAccessGrants.Add(new RoleAccessGrant
            {
                Id = Guid.NewGuid(),
                RoleId = authorizedRole,
                InstitutionId = institution,
                BranchId = allowedBranch,
                InstitutionWide = false,
                Permission = "accounting.view",
            });
            db.SavingsProducts.Add(new SavingsProduct { Id = Guid.NewGuid(), InstitutionId = institution, Name = "Compulsory Savings", Type = "Savings" });
            db.Clients.Add(new Client { Id = Guid.NewGuid(), InstitutionId = institution, BranchId = allowedBranch, FullName = "Member One", ReferenceNo = "REF-100", Status = "ACTIVE" });
            await db.SaveChangesAsync();
        }

        using var client = app.CreateClient();

        using (var deniedTx = new HttpRequestMessage(HttpMethod.Get, "/api/reports/transaction-filter-options"))
        {
            deniedTx.Headers.Add("X-Test-User", unauthorizedUser.ToString());
            Assert.Equal(HttpStatusCode.Forbidden, (await client.SendAsync(deniedTx)).StatusCode);
        }
        using (var deniedSav = new HttpRequestMessage(HttpMethod.Get, "/api/reports/savings-filter-options"))
        {
            deniedSav.Headers.Add("X-Test-User", unauthorizedUser.ToString());
            Assert.Equal(HttpStatusCode.Forbidden, (await client.SendAsync(deniedSav)).StatusCode);
        }

        using (var okTx = new HttpRequestMessage(HttpMethod.Get, "/api/reports/transaction-filter-options"))
        {
            okTx.Headers.Add("X-Test-User", authorizedUser.ToString());
            var response = await client.SendAsync(okTx);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var json = await response.Content.ReadFromJsonAsync<JsonElement>();
            var branchLabels = json.GetProperty("branch").EnumerateArray().Select(x => x.GetProperty("label").GetString()).ToList();
            Assert.Equal(["Allowed Branch"], branchLabels);
            var memberIds = json.GetProperty("memberId").EnumerateArray().Select(x => x.GetProperty("value").GetString()).ToList();
            Assert.Equal(["REF-100"], memberIds);
        }

        using (var okSav = new HttpRequestMessage(HttpMethod.Get, "/api/reports/savings-filter-options"))
        {
            okSav.Headers.Add("X-Test-User", authorizedUser.ToString());
            var response = await client.SendAsync(okSav);
            Assert.Equal(HttpStatusCode.OK, response.StatusCode);
            var json = await response.Content.ReadFromJsonAsync<JsonElement>();
            var branchLabels = json.GetProperty("branch").EnumerateArray().Select(x => x.GetProperty("label").GetString()).ToList();
            Assert.Equal(["Allowed Branch"], branchLabels);
            var productLabels = json.GetProperty("productName").EnumerateArray().Select(x => x.GetProperty("label").GetString()).ToList();
            Assert.Equal(["Compulsory Savings"], productLabels);
        }
    }
}
