using System.Net;
using System.Net.Http.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Transactions;
using Aimscams.Enterprise.Api.Settings;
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

public class LoanScheduleRepairTests
{
    [Fact]
    public async Task Repayment_quote_repairs_missing_schedule_for_disbursed_loan()
    {
        var database = Guid.NewGuid().ToString();
        var institution = Guid.NewGuid();
        var makerId = Guid.NewGuid();
        var makerRole = Guid.NewGuid();
        var branchId = Guid.NewGuid();
        var loanId = Guid.NewGuid();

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
            db.Users.Add(new StaffUser { Id = makerId, InstitutionId = institution, NormalizedUserName = "MAKER" });
            db.UserRoles.Add(new IdentityUserRole<Guid> { UserId = makerId, RoleId = makerRole });
            db.Branches.Add(new Branch { Id = branchId, InstitutionId = institution, Name = "Main", Code = "MAIN", Region = "R", IsDefault = true, IsActive = true });
            db.TellerInfos.Add(new TellerInfo { Id = Guid.NewGuid(), UserId = makerId, InstitutionId = institution, BranchId = branchId, TellerName = "Maker", GeneralLedgerId = Guid.Empty, OverageLedgerId = Guid.Empty, ShortageLedgerId = Guid.Empty });
            db.RoleAccessGrants.AddRange(
                new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = makerRole, InstitutionId = institution, InstitutionWide = true, Permission = TransactionPermissions.Create },
                new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = makerRole, InstitutionId = institution, InstitutionWide = true, Permission = TransactionPermissions.View },
                new RoleAccessGrant { Id = Guid.NewGuid(), RoleId = makerRole, InstitutionId = institution, InstitutionWide = true, Permission = "loans.view" });
            db.LoanAccounts.Add(new LoanAccount
            {
                Id = loanId,
                InstitutionId = institution,
                BranchId = branchId,
                AccountNumber = "LN-SYNTH-MISSING-SCHEDULE",
                ClientId = Guid.NewGuid(),
                MemberName = "Synthetic member",
                ProductId = Guid.NewGuid(),
                ProductName = "Synthetic loan",
                LoanOfficerId = makerId,
                LoanOfficerName = "Maker",
                Status = "ACTIVE",
                Tenure = 4,
                TenureUnit = "Weeks",
                LoanAmount = 100_000,
                Balance = 100_000,
                DisbursedPrincipalMinorUnits = 100_000,
                RepaidPrincipalMinorUnits = 0,
                InterestRate = 10m,
                InterestRateType = "Fixed",
                InterestRatePeriod = "Month",
                InterestRateCalculationMethod = "REDUCING_BALANCE_EQUAL_INSTALLMENT",
                RepaymentStrategy = "Principal, Interest, Charges, Penalties",
                InstallmentStartDate = new DateOnly(2026, 1, 8),
                CreatedAt = DateTimeOffset.UtcNow
            });
            db.LoanDisbursementDetails.Add(new LoanDisbursementDetail
            {
                Id = Guid.NewGuid(),
                InstitutionId = institution,
                LoanAccountId = loanId,
                ExpectedDisbursementDate = new DateOnly(2026, 1, 1),
                ActualDisbursementDate = new DateOnly(2026, 1, 1),
                PrincipalMinorUnits = 100_000,
                Status = "Disbursed"
            });
            await db.SaveChangesAsync();
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-User", makerId.ToString());

        var response = await client.GetAsync($"/api/transactions/loan-repayment-quote?loanAccountId={loanId}&amountMinorUnits=10000&valueDate=2026-01-08");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        using (var scope = app.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            Assert.Equal(4, await db.LoanScheduleInstallments.CountAsync(item => item.LoanAccountId == loanId));
        }

        await app.DisposeAsync();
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
