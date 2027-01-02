using Aimscams.Enterprise.Api;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Security;
using Aimscams.Enterprise.Api.Monitoring;
using Aimscams.Enterprise.Api.Backup;
using Aimscams.Enterprise.Api.Messaging;
using Aimscams.Enterprise.Api.Reporting;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Seeding;
using Aimscams.Enterprise.Api.Settings;
using Aimscams.Enterprise.Api.Transactions;
using Aimscams.Enterprise.Api.MobileMoney;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using Microsoft.Extensions.Options;
using System.Net;
using System.Security.Claims;
using System.Text;
using System.Text.Json;

if (args.Contains("--provision-first-administrator") &&
    (args.Length != 2 || args[0] != "--provision-first-administrator"))
{
    throw new ArgumentException(
        "The provisioning command requires the configured institution GUID.");
}

if (args.Contains("--confirm-bootstrap-administrator-email") &&
    (args.Length != 1 || args[0] != "--confirm-bootstrap-administrator-email"))
{
    throw new ArgumentException("The bootstrap email confirmation command accepts no arguments.");
}

if (args.Contains("--seed-configuration") &&
    (args.Length != 2 || args[0] != "--seed-configuration"))
{
    throw new ArgumentException(
        "The configuration seed command requires exactly one institution ID argument.");
}

if (args.Contains("--seed-policy-reference-drafts") &&
    (args.Length != 2 || args[0] != "--seed-policy-reference-drafts"))
{
    throw new ArgumentException(
        "The policy reference draft command requires exactly one institution ID argument.");
}

var builder = WebApplication.CreateBuilder(args);
if (!builder.Environment.IsDevelopment() &&
    builder.Configuration.GetValue("Authentication:SkipSignInOtp", false))
{
    throw new InvalidOperationException(
        "Authentication:SkipSignInOtp must not be enabled outside Development.");
}
var skipSignInOtp = builder.Environment.IsDevelopment() &&
    builder.Configuration.GetValue("Authentication:SkipSignInOtp", false);

Aimscams.Enterprise.Api.Security.DataProtectionConfiguration.Configure(
    builder.Services,
    builder.Configuration,
    builder.Environment);

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.HttpOnly = true;
        options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
            ? CookieSecurePolicy.SameAsRequest
            : CookieSecurePolicy.Always;
        options.Cookie.SameSite = SameSiteMode.Strict;
        options.ExpireTimeSpan = StaffSession.InactivityLimit;
        options.SlidingExpiration = true;
        options.Events.OnRedirectToLogin = context =>
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };
        options.Events.OnRedirectToAccessDenied = context =>
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });
builder.Services.AddAuthorization(options =>
{
    var authenticatedWithMfa = new AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .RequireAssertion(context => HasRequiredAssurance(context.User, skipSignInOtp))
        .Build();
    options.DefaultPolicy = authenticatedWithMfa;
    options.FallbackPolicy = authenticatedWithMfa;
    options.AddPolicy("ClientAccessPending", policy => policy
        .RequireAuthenticatedUser()
        .RequireAssertion(_ => false));
});
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("auth", httpContext =>
        System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
            $"auth:{ClientIpResolver.Resolve(httpContext, builder.Configuration, "RateLimiting:TrustedProxies")}",
            _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions
            {
                PermitLimit = 20,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = System.Threading.RateLimiting.QueueProcessingOrder.OldestFirst,
                QueueLimit = 0,
            }));
    options.AddPolicy("financial", httpContext =>
    {
        var userKey = httpContext.User.FindFirst(ClaimTypes.NameIdentifier)?.Value
            ?? ClientIpResolver.Resolve(httpContext, builder.Configuration, "RateLimiting:TrustedProxies");
        return System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
            $"fin:{userKey}",
            _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions
            {
                PermitLimit = 120,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = System.Threading.RateLimiting.QueueProcessingOrder.OldestFirst,
                QueueLimit = 0,
            });
    });
    options.AddPolicy("webhook", httpContext =>
        System.Threading.RateLimiting.RateLimitPartition.GetFixedWindowLimiter(
            $"webhook:{ClientIpResolver.Resolve(httpContext, builder.Configuration, "RateLimiting:TrustedProxies")}",
            _ => new System.Threading.RateLimiting.FixedWindowRateLimiterOptions
            {
                PermitLimit = 60,
                Window = TimeSpan.FromMinutes(1),
                QueueProcessingOrder = System.Threading.RateLimiting.QueueProcessingOrder.OldestFirst,
                QueueLimit = 0,
            }));
});
builder.Services.AddSingleton(new SignInPolicy(skipSignInOtp));

var oidcSsoSection = builder.Configuration.GetSection(OidcSsoOptions.SectionName);
var oidcSsoStartupOptions = oidcSsoSection.Get<OidcSsoOptions>() ?? new OidcSsoOptions();
if (oidcSsoStartupOptions.Enabled)
{
    var oidcValidation = oidcSsoStartupOptions.Validate(builder.Environment.IsDevelopment());
    if (!oidcValidation.IsValid)
    {
        throw new InvalidOperationException(oidcValidation.Error ?? "Invalid Authentication:Oidc configuration.");
    }
}
builder.Services.Configure<OidcSsoOptions>(oidcSsoSection);
builder.Services.AddHttpClient("OidcSso", client =>
{
    client.Timeout = TimeSpan.FromSeconds(15);
})
.ConfigurePrimaryHttpMessageHandler(() => new HttpClientHandler
{
    AllowAutoRedirect = false
});
builder.Services.AddSingleton<IOidcDiscoveryProvider, OidcDiscoveryProvider>();
builder.Services.AddSingleton<IOidcTokenExchanger, HttpOidcTokenExchanger>();
builder.Services.AddScoped<OidcSsoService>();

// Trust only X-Forwarded-Proto from loopback / configured trusted proxies so
// Nginx TLS termination sets Request.Scheme without bypassing ClientIpResolver.
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedProto;
    options.ForwardLimit = 1;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
    options.KnownProxies.Add(IPAddress.Loopback);
    options.KnownProxies.Add(IPAddress.IPv6Loopback);
    var trusted = builder.Configuration.GetSection("Security:TrustedProxies").Get<string[]>() ?? [];
    foreach (var entry in trusted)
    {
        if (IPAddress.TryParse(entry?.Trim(), out var ip) && !options.KnownProxies.Contains(ip))
        {
            options.KnownProxies.Add(ip);
        }
    }
});

builder.Services.AddDbContext<EnterpriseDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("Enterprise"))
        .ConfigureWarnings(warnings => warnings.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.RelationalEventId.PendingModelChangesWarning)));
builder.Services.AddIdentityCore<StaffUser>(options =>
    {
        options.Password.RequiredLength = 12;
        options.Password.RequireDigit = true;
        options.Password.RequireLowercase = true;
        options.Password.RequireUppercase = true;
        options.Password.RequireNonAlphanumeric = true;
        options.Password.RequiredUniqueChars = 4;
        options.User.RequireUniqueEmail = true;
        options.Lockout.MaxFailedAccessAttempts = 5;
        options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
    })
    .AddRoles<IdentityRole<Guid>>()
    .AddEntityFrameworkStores<EnterpriseDbContext>()
    .AddDefaultTokenProviders();
builder.Services.AddSingleton(new PasswordResetTimingOptions());
builder.Services.AddScoped<FirstAdministrator>();
builder.Services.AddScoped<EmailChallengeVerifier>();
builder.Services.AddScoped<LoginService>();
builder.Services.AddScoped<OtpVerificationService>();
builder.Services.AddScoped<AuthenticationSessionService>();
builder.Services.AddScoped<ProfileAvatarService>();
builder.Services.AddScoped<AccountSecurityService>();
builder.Services.AddScoped<PasswordResetService>();
builder.Services.AddScoped<UserManagementService>();
builder.Services.AddScoped<DataRetentionService>();
builder.Services.AddScoped<ConsentService>();
builder.Services.AddScoped<UserInvitationService>();
builder.Services.AddScoped<EmailChallengeIssuer>();
builder.Services.AddScoped<NumberSequenceService>();
builder.Services.AddScoped<ClientService>();
builder.Services.AddScoped<ClientPrivacyService>();
builder.Services.AddScoped<MemberGroupService>();
builder.Services.AddScoped<GroupLoanService>();
builder.Services.AddScoped<ShareAccountService>();
builder.Services.AddScoped<ClientBranchScopeService>();
builder.Services.AddScoped<BranchService>();
builder.Services.AddScoped<OrganisationSettingsService>();
builder.Services.AddScoped<InstitutionRegulatoryApplicabilityGate>();
builder.Services.AddScoped<CoaService>();
builder.Services.AddScoped<CoaContractService>();
builder.Services.AddScoped<FinancialYearService>();
builder.Services.AddScoped<AccountingCategoryService>();
builder.Services.AddScoped<CashBankAccountService>();
builder.Services.AddScoped<BankReconciliationService>();
builder.Services.AddScoped<SavingsShareReconciliationService>();
builder.Services.AddScoped<BranchConsolidationService>();
builder.Services.AddScoped<FixedAssetService>();
builder.Services.AddScoped<TellerReconciliationService>();
builder.Services.AddScoped<TellerCashCloseService>();
builder.Services.AddScoped<InterBranchReconciliationService>();
builder.Services.AddScoped<AutomatedInterestAccrualService>();
builder.Services.AddScoped<DistributedRateLimitService>();
builder.Services.AddScoped<OperationalMonitoringService>();
builder.Services.AddScoped<BackupService>();
builder.Services.AddScoped<AccrualPostingSettingsService>();
builder.Services.AddScoped<PenaltyPostingSettingsService>();
builder.Services.AddScoped<PenaltyAccrualService>();
builder.Services.AddScoped<OverpaymentService>();
builder.Services.AddScoped<OverpaymentRefundWorkflowService>();
builder.Services.AddScoped<SavingsInterestService>();
builder.Services.AddScoped<SavingsDormancyService>();
builder.Services.AddScoped<AccountTransferService>();
builder.Services.AddScoped<CloseOfBusinessService>();
builder.Services.AddScoped<CollectionSheetService>();
builder.Services.AddScoped<RestructuringService>();
builder.Services.AddScoped<ArrearsClassificationService>(serviceProvider =>
{
    var configuration = serviceProvider.GetRequiredService<IConfiguration>();
    var thresholds = new ArrearsClassificationThresholds
    {
        WatchDays = configuration.GetValue("ArrearsClassification:WatchDays", 30),
        SubstandardDays = configuration.GetValue("ArrearsClassification:SubstandardDays", 90),
        DoubtfulDays = configuration.GetValue("ArrearsClassification:DoubtfulDays", 180)
    };
    var db = serviceProvider.GetRequiredService<EnterpriseDbContext>();
    var clock = serviceProvider.GetRequiredService<TimeProvider>();
    return new ArrearsClassificationService(db, clock, thresholds);
});
builder.Services.AddScoped<AlertDispatcher>();
builder.Services.AddSingleton<LogAlertProvider>();
builder.Services.AddSingleton<IAlertProvider>(sp => sp.GetRequiredService<LogAlertProvider>());
builder.Services.AddHostedService<InterestAccrualSchedulerHostedService>();
builder.Services.AddHostedService<BackupSchedulerHostedService>();
builder.Services.AddHostedService<ArrearsClassificationSchedulerHostedService>();
builder.Services.AddHostedService<StandingInstructionSchedulerHostedService>();
builder.Services.AddHostedService<RegulatoryReportSchedulerHostedService>();
builder.Services.AddHostedService<DataRetentionSchedulerHostedService>();
builder.Services.AddScoped<TaxRateService>();
builder.Services.AddScoped<TrialBalanceService>();
builder.Services.AddScoped<IncomeStatementService>();
builder.Services.AddScoped<OwnerEquityService>();
builder.Services.AddScoped<AccruedInstallmentsReportService>();
builder.Services.AddScoped<DeferredInterestReportService>();
builder.Services.AddScoped<CorporateTaxStatementService>();
builder.Services.AddScoped<GeneralLedgerBookService>();
builder.Services.AddScoped<CashFlowStatementService>();
builder.Services.AddScoped<CashBookService>();
builder.Services.AddScoped<FinancialPositionService>();
builder.Services.AddScoped<MonthlyTrialBalanceService>();
builder.Services.AddScoped<NotesOfAccountService>();
builder.Services.AddScoped<AccountingSettingsService>();
builder.Services.AddScoped<LoanService>();
builder.Services.AddScoped<RoleGrantReader>();
builder.Services.AddScoped<FieldPermissionService>();
builder.Services.AddScoped<AmlKycService>();
builder.Services.AddScoped<RoleManagementService>();
builder.Services.AddScoped<ChargeService>();
builder.Services.AddScoped<LoanProductService>();
builder.Services.AddScoped<ConfigurationSeeder>();
builder.Services.AddScoped<SavingsProductService>();
builder.Services.AddScoped<InterestRateService>();
builder.Services.AddScoped<SavingsAccountService>();
builder.Services.AddScoped<GuarantorExposureService>();
builder.Services.AddScoped<MemberChurnService>();
builder.Services.AddScoped<ExpectedLoanRepaymentsReportService>();
builder.Services.AddScoped<ExpectedPaymentByDateReportService>();
builder.Services.AddScoped<ExpectedRepaymentReportService>();
builder.Services.AddScoped<LoanRepaymentScheduleReportService>();
builder.Services.AddScoped<LoanOfficerIncomeReportService>();
builder.Services.AddScoped<LoanInsuranceReportService>();
builder.Services.AddScoped<FeeStatusReportService>();
builder.Services.AddScoped<GuarantorsReportService>();
builder.Services.AddScoped<IssuedLoansAndArrearsReportService>();
builder.Services.AddScoped<LoanDisbursementReportService>();
builder.Services.AddScoped<LoanRepaymentReportService>();
builder.Services.AddScoped<PortfolioRiskReportService>();
builder.Services.AddScoped<RiskClassificationOfAssetsReportService>();
builder.Services.AddScoped<SummarizedPortfolioAtRiskReportService>();
builder.Services.AddScoped<TransactionReportService>();
builder.Services.AddScoped<PaidOffLoansReportService>();
builder.Services.AddScoped<WrittenOffLoanReportService>();
builder.Services.AddScoped<Msp01ReportService>();
builder.Services.AddScoped<RegulatoryReportGenerationService>();
builder.Services.AddScoped<Msp02ReportService>();
builder.Services.AddScoped<Msp03MfiReportService>();
builder.Services.AddScoped<Msp03Type1ReportService>();
builder.Services.AddScoped<Msp03Type2ReportService>();
builder.Services.AddScoped<Msp04MfiReportService>();
builder.Services.AddScoped<Msp04ReportService>();
builder.Services.AddScoped<Msp05ReportService>();
builder.Services.AddScoped<Msp06ReportService>();
builder.Services.AddScoped<Msp07ReportService>();
builder.Services.AddScoped<Msp08ReportService>();
builder.Services.AddScoped<Msp09MfiReportService>();
builder.Services.AddScoped<Msp10MfiReportService>();
builder.Services.AddScoped<Msp09ReportService>();
builder.Services.AddScoped<Msp10ReportService>();
builder.Services.AddScoped<Msp05MfiReportService>();
builder.Services.AddScoped<LoanAccountService>();
builder.Services.AddScoped<LoanProvisioningRuleService>();
builder.Services.AddScoped<DashboardMembers>();
builder.Services.AddScoped<DashboardReports>();
builder.Services.AddScoped<TransactionPostingService>();
builder.Services.AddScoped<TransactionChannelResolver>();
builder.Services.AddHttpClient("MobileMoney", client =>
{
    client.Timeout = TimeSpan.FromSeconds(15);
}).ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler
{
    AllowAutoRedirect = false,
    ConnectTimeout = TimeSpan.FromSeconds(10),
});
builder.Services.AddScoped<TermDepositService>();
builder.Services.AddScoped<OutboxService>();
builder.Services.AddHostedService<OutboxDispatcherHostedService>();
builder.Services.AddScoped<MobileMoneyOrchestrationService>();
builder.Services.AddHostedService<MobileMoneyReconciliationHostedService>();
builder.Services.AddScoped<ClientDocumentService>();
builder.Services.AddScoped<CrbExportService>();
builder.Services.AddScoped<CollectionsService>();
builder.Services.AddScoped<ServiceProviderService>();
builder.Services.AddSingleton<IMobileMoneyProvider>(serviceProvider =>
{
    var configuration = serviceProvider.GetRequiredService<IConfiguration>();
    var providerName = (configuration["MobileMoney:Provider"] ?? "").Trim().ToUpperInvariant();
    if (providerName is "MPESA_TZ" or "TIGOPESA_TZ" or "AIRTELMONEY_TZ")
    {
        var httpClientFactory = serviceProvider.GetRequiredService<IHttpClientFactory>();
        return new TzMobileMoneyProvider(new TzMobileMoneyOptions(
            Provider: providerName,
            Sandbox: configuration.GetValue("MobileMoney:Sandbox", false),
            BaseUrl: configuration["MobileMoney:BaseUrl"],
            ApiKey: configuration["MobileMoney:ApiKey"],
            WebhookSecret: configuration["MobileMoney:WebhookSecret"],
            BusinessShortCode: configuration["MobileMoney:BusinessShortCode"]),
            httpClientFactory);
    }

    return new StubMobileMoneyProvider();
});
builder.Services.AddScoped<LoanInterestRecalculationService>();
builder.Services.AddScoped<StandingInstructionExecutionService>();
builder.Services.AddScoped<TransactionImportService>();
builder.Services.AddHttpContextAccessor();
builder.Services.AddSingleton(serviceProvider =>
{
    var encodedKey = serviceProvider.GetRequiredService<IConfiguration>()["EmailChallenge:VerifierKey"];
    var valid = !string.IsNullOrWhiteSpace(encodedKey) &&
        EmailRuntimeConfiguration.Inspect(serviceProvider.GetRequiredService<IConfiguration>())
            .Settings.Single(item => item.Key == "EmailChallenge:VerifierKey").Valid;
    if (valid)
    {
        return new EmailChallengeKey(Convert.FromBase64String(encodedKey!));
    }

    if (builder.Environment.IsDevelopment() &&
        builder.Configuration.GetValue("EmailChallenge:AllowDevelopmentFallback", false))
    {
        serviceProvider.GetRequiredService<ILoggerFactory>()
            .CreateLogger("EmailChallenge")
            .LogWarning("EmailChallenge:VerifierKey is missing or invalid; using an ephemeral development key. OTP challenges will not survive restart.");
        return new EmailChallengeKey(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32));
    }

    throw new InvalidOperationException("Email challenge verifier key configuration is invalid.");
});
if (builder.Environment.IsDevelopment() &&
    string.IsNullOrWhiteSpace(builder.Configuration["Email:Password"]))
{
    builder.Services.AddTransient<IEmailSender, DevelopmentEmailSender>();
}
else
{
    builder.Services.AddTransient<IEmailSender, SmtpEmailSender>();
}
builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "RequestVerificationToken";
    options.Cookie.Name = ".AimscamsCsrf";
    options.Cookie.HttpOnly = true;
    options.Cookie.SameSite = SameSiteMode.Strict;
    options.Cookie.SecurePolicy = builder.Environment.IsDevelopment()
        ? CookieSecurePolicy.SameAsRequest
        : CookieSecurePolicy.Always;
});
builder.Services.AddHealthChecks()
    .AddCheck<DatabaseHealthCheck>("database", tags: ["ready"])
    .AddCheck("email-configuration", () =>
    {
        var report = EmailRuntimeConfiguration.Inspect(builder.Configuration);
        return report.Ready
            ? HealthCheckResult.Healthy()
            : HealthCheckResult.Unhealthy("Required email or OTP verifier configuration is missing or invalid.");
    }, tags: ["ready"]);
var app = builder.Build();
if (args.Length == 1 && args[0] == "--migrate")
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>().Database.MigrateAsync();
    Console.WriteLine("Enterprise database migrations applied.");
    return;
}
if (args.Length == 2 && args[0] == "--seed-configuration")
{
    if (app.Environment.IsProduction())
    {
        throw new InvalidOperationException("Configuration seeding is not permitted in production.");
    }
    if (!Guid.TryParse(args[1], out var seedInstitutionId) || seedInstitutionId == Guid.Empty)
    {
        throw new ArgumentException("A valid institution ID is required.");
    }

    await using var scope = app.Services.CreateAsyncScope();
    var result = await scope.ServiceProvider.GetRequiredService<ConfigurationSeeder>()
        .SeedAsync(seedInstitutionId);
    Console.WriteLine(
        $"Configuration seed complete. Created {result.CreatedRows} rows; already present {result.ExistingRows} rows.");
    if (result.RolesDeferred)
    {
        Console.WriteLine("Role names were deferred because the user store is empty.");
    }
    return;
}
if (args.Length == 2 && args[0] == "--seed-policy-reference-drafts")
{
    if (!Guid.TryParse(args[1], out var policyInstitutionId) || policyInstitutionId == Guid.Empty)
    {
        throw new ArgumentException("A valid institution ID is required.");
    }

    await using var scope = app.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
    if (!app.Environment.IsDevelopment() ||
        !string.Equals(db.Database.GetDbConnection().Database,
            "aimscams_enterprise_dev", StringComparison.Ordinal))
    {
        throw new InvalidOperationException(
            "Policy reference drafts can only be imported into the local Development database.");
    }
    var result = await PolicyReferenceDraftSeeder.PrepareAsync(
        db, policyInstitutionId, CancellationToken.None);
    await db.SaveChangesAsync();
    Console.WriteLine(
        $"Policy reference drafts ready. Created {result.Created.Count}; enriched {result.Enriched.Count}; unchanged {result.AlreadyConfigured.Count}.");
    return;
}
if (args.Length == 1 && args[0] == "--confirm-bootstrap-administrator-email")
{
    await using var scope = app.Services.CreateAsyncScope();
    var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
    if (!app.Environment.IsDevelopment() ||
        !string.Equals(db.Database.GetDbConnection().Database,
            "aimscams_enterprise_dev", StringComparison.Ordinal))
    {
        throw new InvalidOperationException(
            "Bootstrap administrator email confirmation is limited to the local Development database.");
    }
    await scope.ServiceProvider.GetRequiredService<FirstAdministrator>()
        .ConfirmExistingBootstrapAdministratorEmailAsync();
    Console.WriteLine("The single local bootstrap administrator is confirmed and may sign in.");
    return;
}
if (args.Length == 2 && args[0] == "--provision-first-administrator")
{
    string? email = null;
    string? password = null;
    string? confirmation = null;
    if (!Guid.TryParse(args[1], out var institutionId) || institutionId == Guid.Empty)
    {
        throw new ArgumentException("The configured institution ID must be a valid GUID.");
    }

    if (Console.IsInputRedirected || Console.IsOutputRedirected)
    {
        if (!app.Environment.IsDevelopment())
        {
            throw new InvalidOperationException("Non-interactive provisioning is restricted to Development.");
        }
        // Development-only non-interactive provisioning for local rehearsal.
        // Credentials are supplied through the process environment and are never
        // stored in source control or command history.
        email = Environment.GetEnvironmentVariable("AIMSCAMS_PROVISION_EMAIL");
        password = Environment.GetEnvironmentVariable("AIMSCAMS_PROVISION_PASSWORD");
        confirmation = password;
    }
    else
    {
        Console.Write("Administrator email: ");
        email = Console.ReadLine() ?? "";
        Console.Write("Password: ");
        password = ReadPassword();
        Console.Write("\nConfirm password: ");
        confirmation = ReadPassword();
        Console.WriteLine();
    }

    if (string.IsNullOrWhiteSpace(email))
    {
        throw new ArgumentException("Administrator email is required.");
    }
    if (string.IsNullOrEmpty(password) || password != confirmation)
    {
        throw new InvalidOperationException("Passwords do not match.");
    }

    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<FirstAdministrator>()
        .CreateAsync(institutionId, email, password);
    Console.WriteLine("Initial administrator provisioned. MFA enrollment is required before sign-in.");
    return;
}
if (args.Length >= 1 && args[0] == "--reset-password")
{
    if (!app.Environment.IsDevelopment())
    {
        throw new InvalidOperationException("Password reset is restricted to development.");
    }
    var email = Environment.GetEnvironmentVariable("AIMSCAMS_RESET_EMAIL") ?? "";
    var newPassword = Environment.GetEnvironmentVariable("AIMSCAMS_RESET_PASSWORD") ?? "";
    if (string.IsNullOrWhiteSpace(email) || string.IsNullOrWhiteSpace(newPassword))
    {
        throw new ArgumentException("Set AIMSCAMS_RESET_EMAIL and AIMSCAMS_RESET_PASSWORD environment variables.");
    }
    await using var scope = app.Services.CreateAsyncScope();
    var users = scope.ServiceProvider.GetRequiredService<UserManager<StaffUser>>();
    var user = await users.FindByEmailAsync(email.Trim());
    if (user is null)
    {
        throw new ArgumentException($"No user found with email {email}.");
    }
    var token = await users.GeneratePasswordResetTokenAsync(user);
    var result = await users.ResetPasswordAsync(user, token, newPassword);
    if (!result.Succeeded)
    {
        throw new InvalidOperationException("Password reset failed: " + string.Join(", ", result.Errors.Select(e => e.Description)));
    }
    // Clear any lockout from previous failed attempts.
    var security = scope.ServiceProvider.GetRequiredService<AccountSecurityService>();
    await security.ClearFailureCountersAsync(user.Id, DateTimeOffset.UtcNow, CancellationToken.None);
    Console.WriteLine($"Password reset succeeded for {email}.");
    return;
}
if (!builder.Environment.IsDevelopment())
{
    app.UseHsts();
}
app.Use(async (context, next) =>
{
    context.Response.Headers.TryAdd("X-Content-Type-Options", "nosniff");
    context.Response.Headers.TryAdd("X-Frame-Options", "DENY");
    context.Response.Headers.TryAdd("Referrer-Policy", "strict-origin-when-cross-origin");
    context.Response.Headers.TryAdd("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
    // Content-Security-Policy: prevent XSS, injection, and unauthorized resource loading
    var csp = builder.Environment.IsDevelopment()
        ? "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' ws: wss: http://localhost:* http://127.0.0.1:*; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
        : "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'";
    context.Response.Headers.TryAdd("Content-Security-Policy", csp);
    context.Response.Headers.TryAdd("Cache-Control", "no-store, no-cache, must-revalidate, private");
    context.Response.Headers.TryAdd("Pragma", "no-cache");
    await next();
});
app.UseForwardedHeaders();
app.UseAuthentication();
app.UseRateLimiter();
app.UseMiddleware<DistributedRateLimitMiddleware>();
app.Use(async (context, next) =>
{
    if (context.User.Identity?.IsAuthenticated != true)
    {
        await next();
        return;
    }

    var path = context.Request.Path.Value ?? "";

    var sidText = context.User.FindFirst("sid")?.Value;
    if (string.IsNullOrWhiteSpace(sidText))
    {
        // Fail closed for cookie-authenticated sessions missing a server-side session id.
        if (string.Equals(
                context.User.Identity?.AuthenticationType,
                CookieAuthenticationDefaults.AuthenticationScheme,
                StringComparison.Ordinal))
        {
            await SignOutAndRejectAsync(context, "session-expired");
            return;
        }
        await next();
        return;
    }

    if (!Guid.TryParse(sidText, out var sessionId) || sessionId == Guid.Empty)
    {
        await SignOutAndRejectAsync(context, "session-expired");
        return;
    }

    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    bool proceed;
    try
    {
        var session = await db.StaffSessions.FindAsync([sessionId], context.RequestAborted);
        if (session is null || session.Revoked)
        {
            await SignOutAndRejectAsync(context, "session-expired");
            return;
        }

        var clock = context.RequestServices.GetRequiredService<TimeProvider>();
        var now = clock.GetUtcNow();
        var state = session.Evaluate(now);
        if (state == SessionState.Expired)
        {
            session.Revoke();
            await db.SaveChangesAsync(context.RequestAborted);
            await SignOutAndRejectAsync(context, "session-expired");
            return;
        }

        if (state == SessionState.Active &&
            !path.StartsWith("/api/auth/session", StringComparison.Ordinal) &&
            now - session.LastSeenAt >= TimeSpan.FromSeconds(20))
        {
            session.Touch(now);
            try
            {
                await db.SaveChangesAsync(context.RequestAborted);
            }
            catch (DbUpdateConcurrencyException)
            {
                db.Entry(session).State = EntityState.Detached;
            }
        }

        proceed = true;
    }
    catch (Exception exception)
    {
        app.Logger.LogError(exception, "Request failed while checking the staff session.");
        if (!context.Response.HasStarted)
        {
            context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
            await context.Response.WriteAsJsonAsync(
                new { code = "database-unavailable" }, context.RequestAborted);
        }
        return;
    }

    if (proceed)
    {
        await next();
    }
});
app.UseAuthorization();
app.UseMiddleware<AdminIpBindingMiddleware>();
app.Use(async (context, next) =>
{
    var isAnonymousEndpoint = context.GetEndpoint()?.Metadata.GetMetadata<IAllowAnonymous>() is not null;
    if (!isAnonymousEndpoint && context.User.Identities.Any(identity => identity.IsAuthenticated) &&
        !HasRequiredAssurance(context.User, skipSignInOtp))
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return;
    }
    await next();
});
app.MapGet("/api/antiforgery/token", (IAntiforgery antiforgery, HttpContext context) =>
{
    var tokens = antiforgery.GetAndStoreTokens(context);
    context.Response.Headers.CacheControl = "no-store";
    return Results.Json(new { token = tokens.RequestToken });
}).AllowAnonymous();
app.Use(async (context, next) =>
{
    var isApi = context.Request.Path.StartsWithSegments("/api");
    var isUnsafe = !HttpMethods.IsGet(context.Request.Method) &&
        !HttpMethods.IsHead(context.Request.Method) &&
        !HttpMethods.IsOptions(context.Request.Method) &&
        !HttpMethods.IsTrace(context.Request.Method);
    var isAnonymousEndpoint = context.GetEndpoint()?.Metadata.GetMetadata<IAllowAnonymous>() is not null;
    var authCookieName = CookieAuthenticationDefaults.CookiePrefix + CookieAuthenticationDefaults.AuthenticationScheme;
    var hasAuthCookie = context.Request.Cookies.ContainsKey(authCookieName);

    if (!(isApi && isUnsafe && !isAnonymousEndpoint && hasAuthCookie))
    {
        await next();
        return;
    }

    try
    {
        await context.RequestServices.GetRequiredService<IAntiforgery>().ValidateRequestAsync(context);
    }
    catch (AntiforgeryValidationException)
    {
        context.Response.StatusCode = StatusCodes.Status400BadRequest;
        await context.Response.WriteAsJsonAsync(new { code = "csrf-token-invalid" }, context.RequestAborted);
        return;
    }

    await next();
});
// Minimal API form endpoints carry antiforgery metadata. The middleware above
// preserves the project's JSON error contract; the built-in middleware satisfies
// that metadata and validates POST/PUT/PATCH requests before endpoints run.
app.UseAntiforgery();
app.MapPost("/api/auth/login", async (
    LoginRequest request,
    LoginService login,
    AuthenticationSessionService sessions,
    UserManager<StaffUser> users,
    SignInPolicy signInPolicy,
    CancellationToken cancellationToken) =>
{
    var result = await login.StartAsync(request.Email, request.Password, cancellationToken);
    if (result.Accepted && signInPolicy.SkipSignInOtp)
    {
        var user = await users.FindByIdAsync(result.UserId.ToString());
        if (user is null)
        {
            return Results.Unauthorized();
        }

        await sessions.IssueAsync(user, mfaAssured: false, cancellationToken);
        return Results.Ok(new { signedIn = true });
    }

    return result.Status switch
    {
        LoginStatus.Accepted => Results.Ok(new { challengeId = result.ChallengeId }),
        LoginStatus.LockedOut => Results.Json(
            new { code = "locked", message = "Account locked.", lockedUntil = result.LockedUntil, retryAfterSeconds = result.RetryAfterSeconds },
            statusCode: StatusCodes.Status423Locked),
        LoginStatus.Throttled => Results.StatusCode(StatusCodes.Status429TooManyRequests),
        LoginStatus.DeliveryFailed => Results.StatusCode(StatusCodes.Status503ServiceUnavailable),
        _ => Results.Unauthorized()
    };
}).AllowAnonymous().RequireRateLimiting("auth").AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapPost("/api/auth/verify-otp", async (VerifyOtpRequest request, OtpVerificationService verification, UserManager<StaffUser> users, AuthenticationSessionService sessions, CancellationToken cancellationToken) =>
{
    var result = await verification.VerifyAsync(request.ChallengeId, request.Code, cancellationToken);
    if (result.Status == OtpStatus.LockedOut)
    {
        return Results.Json(
            new { code = "locked", message = "Account locked.", lockedUntil = result.LockedUntil, retryAfterSeconds = result.RetryAfterSeconds },
            statusCode: StatusCodes.Status423Locked);
    }

    if (!result.Accepted)
    {
        return Results.Unauthorized();
    }

    var user = await users.FindByIdAsync(result.UserId.ToString());
    if (user is null)
    {
        return Results.Unauthorized();
    }

    await sessions.IssueAsync(user, mfaAssured: true, cancellationToken);
    return Results.Ok(new { userId = user.Id, purpose = result.Purpose });
}).AllowAnonymous().RequireRateLimiting("auth").AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapGet("/api/auth/sso/config", (HttpContext context, IOptions<OidcSsoOptions> options) =>
{
    context.Response.Headers.CacheControl = "no-store";
    var value = options.Value;
    return Results.Ok(new
    {
        enabled = value.Enabled,
        providerLabel = string.IsNullOrWhiteSpace(value.ProviderLabel) ? "Single Sign-On" : value.ProviderLabel.Trim(),
        allowedDomains = value.GetNormalizedAllowedDomains(),
        allowLocalPasswordFallback = value.AllowLocalPasswordFallback,
        requireLocalOtp = value.RequireLocalOtp
    });
}).AllowAnonymous().RequireRateLimiting("auth");

app.MapGet("/api/auth/sso/start", async (
    string? returnUrl,
    HttpContext context,
    IOptions<OidcSsoOptions> options,
    OidcSsoService oidc,
    ILogger<OidcSsoService> logger,
    CancellationToken cancellationToken) =>
{
    context.Response.Headers.CacheControl = "no-store";
    if (!options.Value.Enabled)
    {
        return Results.NotFound(new { code = "sso-disabled", message = "Single Sign-On is not enabled." });
    }

    try
    {
        var authorizeUrl = await oidc.StartChallengeAsync(context, returnUrl, cancellationToken);
        return Results.Redirect(authorizeUrl);
    }
    catch (Exception ex) when (ex is not OperationCanceledException)
    {
        logger.LogWarning(ex, "OIDC sign-in challenge could not be started.");
        return Results.Redirect("/access?ssoError=sso_unavailable");
    }
}).AllowAnonymous().RequireRateLimiting("auth");

app.MapGet("/api/auth/sso/callback", async (
    string? code,
    string? state,
    string? error,
    HttpContext context,
    IOptions<OidcSsoOptions> options,
    OidcSsoService oidc,
    CancellationToken cancellationToken) =>
{
    context.Response.Headers.CacheControl = "no-store";
    if (!options.Value.Enabled)
    {
        return Results.Redirect("/access?ssoError=sso_disabled");
    }

    var outcome = await oidc.CompleteCallbackAsync(context, code, state, error, cancellationToken);
    return outcome.Status switch
    {
        OidcCallbackStatus.SignedIn =>
            Results.Redirect($"/access?sso=complete&returnUrl={Uri.EscapeDataString(outcome.ReturnUrl)}"),
        OidcCallbackStatus.OtpRequired =>
            Results.Redirect($"/access?ssoChallenge={outcome.ChallengeId}&returnUrl={Uri.EscapeDataString(outcome.ReturnUrl)}"),
        _ =>
            Results.Redirect($"/access?ssoError={Uri.EscapeDataString(outcome.ErrorCode ?? "sso_unavailable")}")
    };
}).AllowAnonymous().RequireRateLimiting("auth");

// Consent management endpoints
app.MapGet("/api/consent", async (HttpContext context, ConsentService consents, UserManager<StaffUser> users, CancellationToken cancellationToken) =>
{
    var identity = context.User.Identity as ClaimsIdentity;
    if (identity is null || !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
        return Results.Forbid();
    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null) return Results.Forbid();
    var records = await consents.GetConsentsAsync(userId, cancellationToken);
    return Results.Ok(records);
}).RequireAuthorization();

app.MapPost("/api/consent/grant", async (HttpContext context, ConsentGrantRequest request, ConsentService consents, UserManager<StaffUser> users, CancellationToken cancellationToken) =>
{
    var identity = context.User.Identity as ClaimsIdentity;
    if (identity is null || !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
        return Results.Forbid();
    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null) return Results.Forbid();
    try
    {
        var record = await consents.GrantAsync(userId, user.InstitutionId, request.ConsentType, request.Version ?? "1.0",
            context.Connection.RemoteIpAddress?.ToString(), context.Request.Headers.UserAgent.ToString(), cancellationToken);
        return Results.Ok(record);
    }
    catch (ArgumentException ex)
    {
        return Results.BadRequest(new { message = ex.Message });
    }
}).RequireAuthorization().AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapPost("/api/consent/revoke", async (HttpContext context, ConsentRevokeRequest request, ConsentService consents, UserManager<StaffUser> users, CancellationToken cancellationToken) =>
{
    var identity = context.User.Identity as ClaimsIdentity;
    if (identity is null || !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
        return Results.Forbid();
    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null) return Results.Forbid();
    var revoked = await consents.RevokeAsync(userId, request.ConsentId, cancellationToken);
    return revoked ? Results.Ok(new { revoked = true }) : Results.BadRequest(new { message = "Consent not found or already revoked." });
}).RequireAuthorization().AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapPost("/api/auth/logout", async (AuthenticationSessionService sessions, CancellationToken cancellationToken) =>
{
    await sessions.LogoutAsync(cancellationToken);
    return Results.Ok();
})
// Logout only revokes the current cookie/session. It must remain reachable
// when the cookie has expired or the session no longer satisfies sign-in MFA.
.AllowAnonymous().DisableAntiforgery();
app.MapGet("/api/auth/me", async (HttpContext context, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    context.Response.Headers.CacheControl = "no-store";
    var identity = context.User.Identity as ClaimsIdentity;
    var userIdText = identity?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    Guid.TryParse(userIdText, out var userId);
    var permissions = userId == Guid.Empty
        ? (IReadOnlyList<string>)[]
        : await grants.GetPermissionCodesAsync(userId, cancellationToken);
    var staff = userId == Guid.Empty
        ? null
        : await db.Users.AsNoTracking()
            .Where(user => user.Id == userId)
            .Select(user => new { user.InstitutionId, user.HasAccessToAllBranches, user.PhoneNumberDisplay, user.FullName })
            .FirstOrDefaultAsync(cancellationToken);
    var branchNames = staff is null
        ? []
        : await (from access in db.UserBranchAccesses.AsNoTracking()
                 join branch in db.Branches.AsNoTracking() on access.BranchId equals branch.Id
                 where access.UserId == userId && access.InstitutionId == staff.InstitutionId &&
                       branch.InstitutionId == staff.InstitutionId && branch.IsActive
                 orderby branch.Name
                 select branch.Name).ToListAsync(cancellationToken);
    var org = staff is null
        ? null
        : await db.OrganisationSettings.AsNoTracking()
            .Where(item => item.InstitutionId == staff.InstitutionId)
            .Select(item => new { item.Name, item.LicenceNumber, item.RegistrationNumber })
            .FirstOrDefaultAsync(cancellationToken);
    var avatarUpdatedAt = staff is null
        ? null
        : await db.StaffUserAvatars.AsNoTracking()
            .Where(a => a.UserId == userId && a.InstitutionId == staff.InstitutionId)
            .Select(a => (DateTimeOffset?)a.UpdatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);
    return Results.Ok(new
    {
        userId = userIdText,
        institutionId = staff?.InstitutionId,
        organisationName = org?.Name,
        licenceNumber = org?.LicenceNumber,
        registrationNumber = org?.RegistrationNumber,
        authenticated = identity?.IsAuthenticated ?? false,
        name = identity?.FindFirst(ClaimTypes.Name)?.Value,
        fullName = staff?.FullName,
        email = identity?.FindFirst(ClaimTypes.Email)?.Value,
        phoneNumber = staff?.PhoneNumberDisplay,
        avatarUrl = avatarUpdatedAt is { } ts ? $"/api/auth/me/avatar?v={ts.ToUnixTimeMilliseconds()}" : null,
        branchNames,
        hasAccessToAllBranches = staff?.HasAccessToAllBranches ?? false,
        permissions
    });
}).RequireAuthorization();

app.MapGet("/api/auth/me/avatar", async (
    HttpContext context,
    UserManager<StaffUser> users,
    ProfileAvatarService avatars,
    CancellationToken cancellationToken) =>
{
    var userIdText = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    if (!Guid.TryParse(userIdText, out var userId)) return Results.Unauthorized();
    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null) return Results.Unauthorized();

    var avatar = await avatars.GetAsync(user.Id, user.InstitutionId, cancellationToken);
    if (avatar is null) return Results.NotFound();

    context.Response.Headers.CacheControl = "private, max-age=300";
    context.Response.Headers.TryAdd("X-Content-Type-Options", "nosniff");
    return Results.File(avatar.Bytes, avatar.ContentType);
}).RequireAuthorization();

app.MapPost("/api/auth/me/avatar", async (
    HttpContext context,
    IFormFile file,
    UserManager<StaffUser> users,
    ProfileAvatarService avatars,
    CancellationToken cancellationToken) =>
{
    var userIdText = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    if (!Guid.TryParse(userIdText, out var userId)) return Results.Unauthorized();
    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null) return Results.Unauthorized();

    var outcome = await avatars.UploadAsync(user.Id, user.InstitutionId, user.Id, file, "/api/auth/me/avatar", cancellationToken);
    return outcome.Ok
        ? Results.Ok(new { avatarUrl = outcome.AvatarUrl })
        : Results.Json(new { error = outcome.Error }, statusCode: outcome.StatusCode);
}).RequireAuthorization();

app.MapDelete("/api/auth/me/avatar", async (
    HttpContext context,
    UserManager<StaffUser> users,
    ProfileAvatarService avatars,
    CancellationToken cancellationToken) =>
{
    var userIdText = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    if (!Guid.TryParse(userIdText, out var userId)) return Results.Unauthorized();
    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null) return Results.Unauthorized();

    await avatars.DeleteAsync(user.Id, user.InstitutionId, user.Id, cancellationToken);
    return Results.NoContent();
}).RequireAuthorization();

app.MapGet("/api/dashboard/members", async (HttpContext context, DashboardMembers dashboard, CancellationToken cancellationToken) =>
{
    context.Response.Headers.CacheControl = "no-store";
    var user = context.User;
    if (user.Identity is not ClaimsIdentity { IsAuthenticated: true } identity ||
        !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return Results.Forbid();
    }
    var totals = await dashboard.ReadAsync(userId, cancellationToken);
    return totals is null ? Results.Forbid() : Results.Ok(new
    {
        totalMembers = totals.TotalMembers.ToString(System.Globalization.CultureInfo.InvariantCulture),
        activeMembers = totals.ActiveMembers.ToString(System.Globalization.CultureInfo.InvariantCulture),
        newMembersThisMonth = totals.NewMembersThisMonth.ToString(System.Globalization.CultureInfo.InvariantCulture)
    });
}).RequireAuthorization();

app.MapGet("/api/dashboard/reports", async (HttpContext context, DashboardReports reports, CancellationToken cancellationToken) =>
{
    context.Response.Headers.CacheControl = "no-store";
    var user = context.User;
    if (user.Identity is not ClaimsIdentity { IsAuthenticated: true } identity ||
        !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return Results.Forbid();
    }
    Guid? branchId = Guid.TryParse(context.Request.Query["branch"].ToString(), out var requestedBranch) ? requestedBranch : null;
    var product = string.IsNullOrWhiteSpace(context.Request.Query["product"]) ? null : context.Request.Query["product"].ToString();
    var clientType = string.IsNullOrWhiteSpace(context.Request.Query["clientType"]) ? null : context.Request.Query["clientType"].ToString();
    var gender = string.IsNullOrWhiteSpace(context.Request.Query["gender"]) ? null : context.Request.Query["gender"].ToString();
    int? age = int.TryParse(context.Request.Query["age"].ToString(), System.Globalization.NumberStyles.None,
        System.Globalization.CultureInfo.InvariantCulture, out var parsedAge) && parsedAge >= 0 ? parsedAge : null;
    DateTimeOffset? startDate = DateTimeOffset.TryParse(context.Request.Query["startDate"].ToString(), System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.AssumeUniversal, out var parsedStart)
        ? parsedStart : null;
    DateTimeOffset? endDate = DateTimeOffset.TryParse(context.Request.Query["endDate"].ToString(), System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.AssumeUniversal, out var parsedEnd)
        ? parsedEnd : null;
    if (endDate.HasValue) endDate = endDate.Value.AddDays(1);
    var payload = await reports.ReadAsync(userId, cancellationToken, branchId, product, startDate, endDate, clientType, gender, age);
    return payload is null ? Results.Forbid() : Results.Ok(payload);
}).RequireAuthorization();

app.MapGet("/api/clients", async (HttpContext context, Guid? groupId, ClientService clients, UserManager<StaffUser> users, RoleGrantReader grants, ClientBranchScopeService branchScopes, CancellationToken cancellationToken) =>
{
    var identity = context.User.Identity as ClaimsIdentity;
    if (identity is null || !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return Results.Forbid();
    }

    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null)
    {
        return Results.Forbid();
    }

    var scope = await branchScopes.GetAsync(user, "clients.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var list = await clients.ListAsync(user.InstitutionId, null, null, scope, cancellationToken, groupId);
    return Results.Ok(list);
}).RequireAuthorization();

app.MapGet("/api/clients/{id:guid}", async (HttpContext context, Guid id, ClientService clients, UserManager<StaffUser> users, RoleGrantReader grants, ClientBranchScopeService branchScopes, CancellationToken cancellationToken) =>
{
    var identity = context.User.Identity as ClaimsIdentity;
    if (identity is null || !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return Results.Forbid();
    }

    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null)
    {
        return Results.Forbid();
    }

    var scope = await branchScopes.GetAsync(user, "clients.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var client = await clients.GetByIdAsync(user.InstitutionId, id, scope, cancellationToken);
    return client is null ? Results.NotFound() : Results.Ok(client);
}).RequireAuthorization();

// Data export endpoint (GDPR/PDPA right to data portability)
app.MapGet("/api/clients/{id:guid}/export", async (HttpContext context, Guid id, UserManager<StaffUser> users, RoleGrantReader grants, ClientPrivacyService privacy, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "clients.view", cancellationToken);
    if (scope is null) return Results.Forbid();

    var export = await privacy.ExportClientDataAsync(scope, id, cancellationToken);
    return export is null ? Results.NotFound() : Results.Ok(export);
}).RequireAuthorization();

// Data deletion request endpoint (GDPR/PDPA right to erasure)
app.MapPost("/api/clients/{id:guid}/request-deletion", async (HttpContext context, Guid id, UserManager<StaffUser> users, RoleGrantReader grants, ClientPrivacyService privacy, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "clients.delete", cancellationToken)
        ?? await ResolveBranchScopeAsync(context, users, grants, "settings.organisation.edit", cancellationToken);
    if (scope is null) return Results.Forbid();

    var result = await privacy.RequestClientDeletionAsync(scope, id, cancellationToken);
    return result.Success
        ? Results.Ok(new { deleted = true, id, message = result.Message })
        : Results.Json(new { message = result.Message }, statusCode: result.StatusCode);
}).RequireAuthorization().RequireRateLimiting("financial");

app.MapGet("/api/members/{id:guid}/balance", async (HttpContext context, Guid id, UserManager<StaffUser> users, RoleGrantReader grants, ClientBranchScopeService branchScopes, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var identity = context.User.Identity as ClaimsIdentity;
    if (identity is null || !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return Results.Forbid();
    }
    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null) return Results.Forbid();
    var scope = await branchScopes.GetAsync(user, "clients.view", cancellationToken);
    if (scope is null) return Results.Forbid();

    var client = await db.Clients.AsNoTracking()
        .FirstOrDefaultAsync(c => c.Id == id && c.InstitutionId == user.InstitutionId, cancellationToken);
    if (client is null) return Results.NotFound();
    if (!scope.Allows(client.BranchId)) return Results.Forbid();

    var savings = await db.SavingsAccounts.AsNoTracking()
        .Where(s => s.InstitutionId == user.InstitutionId && s.ClientId == id)
        .Select(s => new { s.Id, s.AccountNumber, s.AccountName, s.BalanceMinorUnits, s.Status })
        .ToListAsync(cancellationToken);

    var loans = await db.LoanAccounts.AsNoTracking()
        .Where(l => l.InstitutionId == user.InstitutionId && l.ClientId == id)
        .Select(l => new
        {
            l.Id,
            l.Status,
            OutstandingPrincipal = l.DisbursedPrincipalMinorUnits - l.RepaidPrincipalMinorUnits
        })
        .ToListAsync(cancellationToken);

    return Results.Ok(new
    {
        MemberId = id,
        MemberName = client.FullName,
        Savings = savings,
        Loans = loans,
        TotalSavingsBalance = savings.Sum(s => s.BalanceMinorUnits),
        TotalLoanOutstanding = loans.Sum(l => l.OutstandingPrincipal)
    });
}).RequireAuthorization();

app.MapPost("/api/clients/bulk", async (HttpContext context, [FromBody] List<Client> clientsInput, ClientService clients, UserManager<StaffUser> users, RoleGrantReader grants, ClientBranchScopeService branchScopes, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var identity = context.User.Identity as ClaimsIdentity;
    if (identity is null || !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return Results.Forbid();
    }
    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null) return Results.Forbid();
    var scope = await branchScopes.GetAsync(user, "clients.create", cancellationToken);
    if (scope is null) return Results.Forbid();

    var created = 0;
    var failed = 0;
    var errors = new List<string>();
    foreach (var input in clientsInput ?? [])
    {
        try
        {
            input.InstitutionId = user.InstitutionId;
            if (input.BranchId is null && !scope.AllBranches && scope.BranchIds.Count > 0)
            {
                input.BranchId = scope.BranchIds.First();
            }
            if (!scope.Allows(input.BranchId))
            {
                failed++;
                errors.Add($"{input.FullName}: The selected branch is outside your granted scope.");
                continue;
            }
            await clients.CreateAsync(input, cancellationToken);
            created++;
        }
        catch (Exception ex) when (ex is ArgumentException or InvalidOperationException)
        {
            failed++;
            errors.Add($"{input.FullName}: {ex.Message}");
        }
        catch (Exception)
        {
            failed++;
            errors.Add($"{input.FullName}: Unable to create client record.");
        }
    }

    return Results.Ok(new { created, failed, errors });
}).RequireAuthorization();

app.MapGet("/api/clients/{id:guid}/aml-screening", async (HttpContext context, Guid id, UserManager<StaffUser> users, RoleGrantReader grants, ClientBranchScopeService branchScopes, EnterpriseDbContext db, AmlKycService aml, CancellationToken cancellationToken) =>
{
    var identity = context.User.Identity as ClaimsIdentity;
    if (identity is null || !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return Results.Forbid();
    }
    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null) return Results.Forbid();
    var scope = await branchScopes.GetAsync(user, "clients.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var client = await db.Clients.AsNoTracking()
        .FirstOrDefaultAsync(c => c.Id == id && c.InstitutionId == user.InstitutionId, cancellationToken);
    if (client is null) return Results.NotFound();
    if (!scope.Allows(client.BranchId)) return Results.Forbid();
    var screening = aml.ScreenMember(client.FullName);
    var kycStatus = await aml.GetKycStatusAsync(user.InstitutionId, id, cancellationToken);
    return Results.Ok(new { screening, kycStatus });
}).RequireAuthorization();

app.MapPost("/api/access/groups/{groupId:guid}/loans", async (HttpContext context, Guid groupId, [FromBody] GroupLoanRequest input, [FromServices] GroupLoanService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.create", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var result = await service.CreateGroupLoanAsync(
            user.InstitutionId, groupId, input.ProductId, input.LoanAmountPerMember,
            input.TenureMonths, user.Id, user.UserName ?? "", user.Id, cancellationToken);
        return Results.Ok(result);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapGet("/api/access/groups/{groupId:guid}/loans", async (HttpContext context, Guid groupId, [FromServices] GroupLoanService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var loans = await service.GetGroupLoansAsync(user.InstitutionId, groupId, cancellationToken);
    return Results.Ok(loans);
}).RequireAuthorization();

app.MapGet("/api/share-products", async (HttpContext context, [FromServices] ShareAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "shares.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.ListProductsAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/share-products", async (HttpContext context, [FromBody] ShareProductRequest input, [FromServices] ShareAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "shares.create", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.CreateProductAsync(scope, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPut("/api/share-products/{id:guid}", async (HttpContext context, Guid id, [FromBody] ShareProductRequest input, [FromServices] ShareAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "shares.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.UpdateProductAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/share-accounts", async (HttpContext context, [FromServices] ShareAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "shares.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.ListAsync(scope, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/share-accounts", async (HttpContext context, [FromBody] OpenShareAccountRequest input, [FromServices] ShareAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "shares.create", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.OpenAsync(scope, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/share-accounts/{id:guid}/purchase", async (HttpContext context, Guid id, [FromBody] SharePurchaseRequest input, [FromServices] ShareAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "shares.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.RequestPurchaseAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/share-accounts/{id:guid}/redeem", async (HttpContext context, Guid id, [FromBody] ShareRedemptionRequest input, [FromServices] ShareAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "shares.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.RequestRedemptionAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/share-accounts/{id:guid}/transfer", async (HttpContext context, Guid id, [FromBody] ShareTransferRequest input, [FromServices] ShareAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "shares.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.TransferAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/share-accounts/{id:guid}/transactions", async (HttpContext context, Guid id, [FromServices] ShareAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "shares.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var rows = await service.GetTransactionsAsync(scope, id, cancellationToken);
    return rows is null ? Results.NotFound() : Results.Ok(rows);
}).RequireAuthorization();

app.MapGet("/api/share-dividends", async (HttpContext context, [FromServices] ShareAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "shares.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.ListDividendsAsync(scope, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/share-dividends", async (HttpContext context, [FromBody] ShareDividendDeclarationRequest input, [FromServices] ShareAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "shares.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.DeclareDividendAsync(scope, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/share-dividends/{id:guid}/payouts", async (HttpContext context, Guid id, [FromServices] ShareAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "shares.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.ListDividendPayoutsAsync(scope, id, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/share-dividends/{declarationId:guid}/payouts/{payoutId:guid}/pay", async (HttpContext context, Guid declarationId, Guid payoutId, [FromBody] ShareDividendPayoutRequest input, [FromServices] ShareAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "shares.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.RequestDividendPayoutAsync(scope, declarationId, payoutId, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/clients", async (HttpContext context, Client client, ClientService clients, UserManager<StaffUser> users, RoleGrantReader grants, ClientBranchScopeService branchScopes, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var identity = context.User.Identity as ClaimsIdentity;
    if (identity is null || !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return Results.Forbid();
    }

    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null)
    {
        return Results.Forbid();
    }

    var scope = await branchScopes.GetAsync(user, "clients.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    if (!scope.Allows(client.BranchId)) return Results.Forbid();

    var clientType = (client.ClientType ?? "").Trim().ToUpperInvariant();
    var requiredMemberType = clientType switch
    {
        "INDIVIDUAL" => "Individual",
        "GROUP" => "Group",
        _ => null
    };
    if (requiredMemberType is null)
        return Results.BadRequest(new { message = "Select a valid client type." });

    var policy = await db.MembershipPolicies.AsNoTracking().FirstOrDefaultAsync(
        candidate => candidate.Id == client.MembershipPolicyId &&
                     candidate.InstitutionId == user.InstitutionId &&
                     (candidate.Status == "Active" || candidate.Status == "Approved"),
        cancellationToken);
    if (policy is null || !string.Equals(policy.MemberType?.Trim(), requiredMemberType, StringComparison.OrdinalIgnoreCase))
        return Results.BadRequest(new { message = "The selected policy does not match the client type." });

    if (client.GroupId.HasValue)
    {
        var groupId = client.GroupId.Value;
        var groupPolicyIds = await db.MembershipPolicies.AsNoTracking()
            .Where(candidate => candidate.InstitutionId == user.InstitutionId && candidate.MemberType == "Group")
            .Select(candidate => candidate.Id)
            .ToListAsync(cancellationToken);
        var groupExists = await db.Clients.AsNoTracking().AnyAsync(
            candidate => candidate.Id == groupId &&
                         candidate.InstitutionId == user.InstitutionId &&
                         groupPolicyIds.Contains(candidate.MembershipPolicyId ?? Guid.Empty) &&
                         (scope.AllBranches || (candidate.BranchId.HasValue && scope.BranchIds.Contains(candidate.BranchId.Value))),
            cancellationToken);
        if (!groupExists)
            return Results.BadRequest(new { message = "Select a valid group." });
    }

    if (client.ClientManagerUserId.HasValue)
    {
        var managerExists = await users.Users.AsNoTracking().AnyAsync(
            manager => manager.Id == client.ClientManagerUserId.Value &&
                       manager.InstitutionId == user.InstitutionId &&
                       !manager.IsDisabled,
            cancellationToken);
        if (!managerExists)
            return Results.BadRequest(new { message = "Select an active client manager from this institution." });
    }

    client.ClientType = clientType;
    client.InstitutionId = user.InstitutionId;
    try
    {
        var created = await clients.CreateAsync(client, cancellationToken);
        return Results.Created($"/api/clients/{created.Id}", created);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { message = error.Message });
    }
}).RequireAuthorization();

app.MapPost("/api/clients/{id:guid}/exit", async (HttpContext context, Guid id, ClientService clients, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "clients.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var reason = await new StreamReader(context.Request.Body).ReadToEndAsync(cancellationToken);
        reason = reason.Trim().Trim('"');
        var client = await clients.ExitAsync(user.InstitutionId, id, reason, user.Id, cancellationToken);
        return Results.Ok(client);
    }
    catch (InvalidOperationException ex) { return Results.BadRequest(new { error = ex.Message }); }
}).RequireAuthorization();

app.MapPost("/api/clients/{id:guid}/suspend", async (HttpContext context, Guid id, ClientService clients, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "clients.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var reason = await new StreamReader(context.Request.Body).ReadToEndAsync(cancellationToken);
        reason = reason.Trim().Trim('"');
        var client = await clients.SuspendAsync(user.InstitutionId, id, reason, user.Id, cancellationToken);
        return Results.Ok(client);
    }
    catch (InvalidOperationException ex) { return Results.BadRequest(new { error = ex.Message }); }
}).RequireAuthorization();

app.MapPost("/api/clients/{id:guid}/reactivate", async (HttpContext context, Guid id, ClientService clients, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "clients.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var client = await clients.ReactivateAsync(user.InstitutionId, id, user.Id, cancellationToken);
        return Results.Ok(client);
    }
    catch (InvalidOperationException ex) { return Results.BadRequest(new { error = ex.Message }); }
}).RequireAuthorization();

app.MapPut("/api/clients/{id:guid}/profile", async (HttpContext context, Guid id, [FromBody] string profileJson, ClientService clients, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "clients.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var client = await clients.UpdateProfileAsync(user.InstitutionId, id, profileJson, user.Id, cancellationToken);
        return Results.Ok(client);
    }
    catch (InvalidOperationException ex) { return Results.BadRequest(new { error = ex.Message }); }
}).RequireAuthorization();

app.MapPost("/api/clients/{id:guid}/kyc/approve", async (HttpContext context, Guid id, ClientService clients, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "clients.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var client = await clients.ApproveKycAsync(user.InstitutionId, id, user.Id, cancellationToken);
        return Results.Ok(client);
    }
    catch (InvalidOperationException ex) { return Results.BadRequest(new { error = ex.Message }); }
}).RequireAuthorization();

app.MapGet("/api/groups", async (HttpContext context, MemberGroupService groups, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "clients.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await groups.ListAsync(user.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/groups", async (HttpContext context, MemberGroup group, MemberGroupService groups, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "clients.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var created = await groups.CreateAsync(user.InstitutionId, group.Name, group.Description, group.BranchId, user.Id, cancellationToken);
    return Results.Created($"/api/groups/{created.Id}", created);
}).RequireAuthorization();

app.MapGet("/api/groups/{id:guid}/members", async (HttpContext context, Guid id, MemberGroupService groups, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "clients.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await groups.GetMembersAsync(user.InstitutionId, id, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/groups/{id:guid}/members", async (HttpContext context, Guid id, Guid clientId, MemberGroupService groups, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "clients.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var (success, error) = await groups.AddMemberAsync(user.InstitutionId, id, clientId, user.Id, cancellationToken);
    return success ? Results.Ok() : Results.BadRequest(new { error });
}).RequireAuthorization();

app.MapDelete("/api/groups/{id:guid}/members/{clientId:guid}", async (HttpContext context, Guid id, Guid clientId, MemberGroupService groups, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "clients.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var (success, error) = await groups.RemoveMemberAsync(user.InstitutionId, id, clientId, user.Id, cancellationToken);
    return success ? Results.NoContent() : Results.BadRequest(new { error });
}).RequireAuthorization();

app.MapGet("/api/clients/registration-options", async (HttpContext context, UserManager<StaffUser> users, ClientBranchScopeService branchScopes, RoleGrantReader grants, EnterpriseDbContext db, NumberSequenceService sequences, CancellationToken cancellationToken) =>
{
    var identity = context.User.Identity as ClaimsIdentity;
    if (identity is null || !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId)) return Results.Forbid();
    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null) return Results.Forbid();
    var scope = await branchScopes.GetAsync(user, "clients.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var branchQuery = db.Branches.AsNoTracking().Where(branch => branch.InstitutionId == user.InstitutionId && branch.IsActive);
    if (!scope.AllBranches) branchQuery = branchQuery.Where(branch => scope.BranchIds.Contains(branch.Id));
    var branches = await branchQuery.OrderByDescending(branch => branch.IsDefault).ThenBy(branch => branch.Name)
        .Select(branch => new ClientBranchOption(branch.Id, branch.Name, branch.IsDefault)).ToListAsync(cancellationToken);
    var policies = await db.MembershipPolicies.AsNoTracking()
        .Where(policy => policy.InstitutionId == user.InstitutionId && (policy.Status == "Active" || policy.Status == "Approved"))
        .OrderBy(policy => policy.Name).ToListAsync(cancellationToken);
    var groupPolicyIds = await db.MembershipPolicies.AsNoTracking()
        .Where(policy => policy.InstitutionId == user.InstitutionId && policy.MemberType == "Group")
        .Select(policy => policy.Id)
        .ToListAsync(cancellationToken);
    var groupQuery = db.Clients.AsNoTracking()
        .Where(client => client.InstitutionId == user.InstitutionId &&
                         groupPolicyIds.Contains(client.MembershipPolicyId ?? Guid.Empty) &&
                         (scope.AllBranches || (client.BranchId.HasValue && scope.BranchIds.Contains(client.BranchId.Value))));
    var groups = await groupQuery.OrderBy(client => client.FullName)
        .Select(client => new ClientGroupOption(client.Id, client.FullName)).ToListAsync(cancellationToken);
    var clientManagers = await users.Users.AsNoTracking()
        .Where(manager => manager.InstitutionId == user.InstitutionId && !manager.IsDisabled)
        .OrderBy(manager => manager.FullName ?? manager.UserName ?? manager.Email)
        .Select(manager => new ClientManagerOption(manager.Id, manager.FullName ?? manager.UserName ?? manager.Email ?? "User", manager.Email))
        .ToListAsync(cancellationToken);
    var nextMemberNo = await sequences.NextMemberNoAsync(user.InstitutionId, null, cancellationToken);
    var nextReferenceNo = await sequences.NextReferenceNoAsync(user.InstitutionId, null, cancellationToken);
    return Results.Ok(new ClientRegistrationOptions(branches, policies, groups, clientManagers, nextMemberNo, nextReferenceNo));
}).RequireAuthorization();

app.MapPost("/api/settings/policies/reference-drafts/import", async (HttpContext context, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, IHostEnvironment environment, CancellationToken cancellationToken) =>
{
    if (!environment.IsDevelopment() || !string.Equals(db.Database.GetDbConnection().Database, "aimscams_enterprise_dev", StringComparison.Ordinal))
        return Results.NotFound();
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.policy.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var result = await PolicyReferenceDraftSeeder.PrepareAsync(db, user.InstitutionId, cancellationToken);
    if (result.Created.Count + result.Enriched.Count > 0)
    {
        var now = DateTimeOffset.UtcNow;
        db.AuditEvents.Add(AuditEvent.Record(user.InstitutionId, user.Id,
            "policy-reference-drafts-imported", "success", "database", now,
            "PolicyReferenceDraftImport", user.Id.ToString(), context.TraceIdentifier));
        await db.SaveChangesAsync(cancellationToken);
    }
    return Results.Ok(result);
}).RequireAuthorization();

app.MapGet("/api/settings/membership-policies", async (HttpContext context, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.policy.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var policies = await db.MembershipPolicies.AsNoTracking().Where(policy => policy.InstitutionId == user.InstitutionId)
        .OrderBy(policy => policy.Name).ToListAsync(cancellationToken);
    return Results.Ok(policies.Select(policy => new
    {
        policy.Id,
        policy.InstitutionId,
        policy.Name,
        policy.Code,
        policy.Description,
        policy.Status,
        policy.MemberType,
        policy.IsSavings,
        policy.IsShares,
        policy.IsFees,
        policy.IsMemberActivation,
        policy.SelfOnboardingPolicy,
        policy.MinNextOfKin,
        policy.MaxNextOfKin,
        policy.DormantDays,
        policy.AllowWithdraw,
        policy.AutoActiveUponDeposit,
        policy.EnableMemberVerification,
        policy.VerificationType,
        configuration = string.IsNullOrWhiteSpace(policy.ConfigurationJson)
            ? (JsonElement?)null
            : JsonSerializer.Deserialize<JsonElement>(policy.ConfigurationJson),
        policy.CreatedAt,
        policy.UpdatedAt
    }));
}).RequireAuthorization();

app.MapPost("/api/settings/membership-policies", async (HttpContext context, MembershipPolicyInput input, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.policy.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    string? configurationJson;
    try
    {
        MembershipPolicyContractValidator.Validate(input, requireExplicitRuleValues: MembershipPolicyContractValidator.RequiresExplicitRuleValues(input.Status));
        configurationJson = MembershipPolicyContractValidator.NormalizeConfiguration(input);
    }
    catch (ArgumentException exception)
    {
        return Results.BadRequest(new { message = exception.Message });
    }
    var productIds = MembershipPolicyContractValidator.GetMandatoryProductIds(input).Distinct().ToArray();
    if (productIds.Length > 0 && await db.SavingsProducts.AsNoTracking()
        .CountAsync(product => product.InstitutionId == user.InstitutionId && productIds.Contains(product.Id), cancellationToken) != productIds.Length)
        return Results.BadRequest(new { message = "Select savings/share products configured for this institution." });
    var name = input.Name!.Trim();
    var status = input.Status!.Trim();
    var code = string.IsNullOrWhiteSpace(input.Code) ? string.Join('-', name.Split(' ', StringSplitOptions.RemoveEmptyEntries)).ToUpperInvariant() : input.Code.Trim().ToUpperInvariant();
    if (await db.MembershipPolicies.AnyAsync(candidate => candidate.InstitutionId == user.InstitutionId && (candidate.Code == code || candidate.Name == name), cancellationToken))
        return Results.Conflict(new { message = "A membership policy with this code or name already exists." });
    var policy = new MembershipPolicy
    {
        Id = Guid.NewGuid(),
        InstitutionId = user.InstitutionId,
        Name = name,
        Code = code,
        Description = input.Description?.Trim(),
        Status = status,
        MemberType = input.MemberType ?? "Individual",
        IsSavings = input.IsSavings ?? false,
        IsShares = input.IsShares ?? false,
        IsFees = input.IsFees ?? false,
        IsMemberActivation = input.IsMemberActivation ?? input.EnableMemberVerification ?? false,
        SelfOnboardingPolicy = input.SelfOnboardingPolicy ?? false,
        MinNextOfKin = input.MinNextOfKin ?? 1,
        MaxNextOfKin = input.MaxNextOfKin ?? 2,
        DormantDays = input.DormantDays ?? 365,
        AllowWithdraw = input.AllowWithdraw ?? true,
        AutoActiveUponDeposit = input.AutoActiveUponDeposit ?? false,
        EnableMemberVerification = input.EnableMemberVerification ?? false,
        VerificationType = input.VerificationType?.Trim(),
        ConfigurationJson = configurationJson,
    };
    db.MembershipPolicies.Add(policy);
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created($"/api/settings/membership-policies/{policy.Id}", policy);
}).RequireAuthorization();

app.MapPut("/api/settings/membership-policies/{id:guid}", async (HttpContext context, Guid id, MembershipPolicyInput input, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.policy.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var policy = await db.MembershipPolicies.FirstOrDefaultAsync(candidate => candidate.Id == id && candidate.InstitutionId == user.InstitutionId, cancellationToken);
    if (policy is null) return Results.NotFound();
    var effectiveInput = input with { MemberType = input.MemberType ?? policy.MemberType };
    string? configurationJson;
    try
    {
        MembershipPolicyContractValidator.Validate(effectiveInput, policy.MinNextOfKin, policy.MaxNextOfKin, policy.DormantDays);
        configurationJson = input.Configuration.HasValue
            ? MembershipPolicyContractValidator.NormalizeConfiguration(effectiveInput)
            : policy.ConfigurationJson;
        if (string.Equals(effectiveInput.MemberType, "Group", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(effectiveInput.Status, "Draft", StringComparison.OrdinalIgnoreCase) &&
            configurationJson is null)
            throw new ArgumentException("Group policies require saved group settings before approval.");
    }
    catch (ArgumentException exception)
    {
        return Results.BadRequest(new { message = exception.Message });
    }
    if (input.Configuration.HasValue)
    {
        var productIds = MembershipPolicyContractValidator.GetMandatoryProductIds(effectiveInput).Distinct().ToArray();
        if (productIds.Length > 0 && await db.SavingsProducts.AsNoTracking()
            .CountAsync(product => product.InstitutionId == user.InstitutionId && productIds.Contains(product.Id), cancellationToken) != productIds.Length)
            return Results.BadRequest(new { message = "Select savings/share products configured for this institution." });
    }
    var name = input.Name!.Trim();
    var status = input.Status!.Trim();
    var code = string.IsNullOrWhiteSpace(input.Code) ? policy.Code : input.Code.Trim().ToUpperInvariant();
    if (await db.MembershipPolicies.AnyAsync(candidate => candidate.InstitutionId == user.InstitutionId && candidate.Id != id && (candidate.Code == code || candidate.Name == name), cancellationToken))
        return Results.Conflict(new { message = "A membership policy with this code or name already exists." });
    policy.Name = name;
    policy.Code = code;
    policy.Description = input.Description?.Trim();
    policy.Status = status;
    policy.MemberType = effectiveInput.MemberType!;
    policy.IsSavings = input.IsSavings ?? policy.IsSavings;
    policy.IsShares = input.IsShares ?? policy.IsShares;
    policy.IsFees = input.IsFees ?? policy.IsFees;
    policy.IsMemberActivation = input.IsMemberActivation ?? policy.IsMemberActivation;
    policy.SelfOnboardingPolicy = input.SelfOnboardingPolicy ?? policy.SelfOnboardingPolicy;
    policy.MinNextOfKin = input.MinNextOfKin ?? policy.MinNextOfKin;
    policy.MaxNextOfKin = input.MaxNextOfKin ?? policy.MaxNextOfKin;
    policy.DormantDays = input.DormantDays ?? policy.DormantDays;
    policy.AllowWithdraw = input.AllowWithdraw ?? policy.AllowWithdraw;
    policy.AutoActiveUponDeposit = input.AutoActiveUponDeposit ?? policy.AutoActiveUponDeposit;
    policy.EnableMemberVerification = input.EnableMemberVerification ?? policy.EnableMemberVerification;
    policy.VerificationType = input.VerificationType?.Trim() ?? policy.VerificationType;
    policy.ConfigurationJson = configurationJson;
    policy.UpdatedAt = DateTimeOffset.UtcNow;
    await db.SaveChangesAsync(cancellationToken);
    return Results.Ok(policy);
}).RequireAuthorization();

app.MapGet("/api/settings/credit-product-policies", async (HttpContext context, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.policy.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var rows = await db.CreditProductPolicies.AsNoTracking().Where(policy => policy.InstitutionId == user.InstitutionId)
        .OrderBy(policy => policy.Name).ToListAsync(cancellationToken);
    return Results.Ok(rows.Select(policy => new { policy.Id, policy.Code, policy.Name, policy.Status, policy.Description, content = policy.ContentJson is null ? (System.Text.Json.JsonElement?)null : System.Text.Json.JsonDocument.Parse(policy.ContentJson).RootElement.Clone(), policy.CreatedAt, policy.UpdatedAt }));
}).RequireAuthorization();

app.MapPost("/api/settings/credit-product-policies", async (HttpContext context, CreditProductPolicyInput input, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.policy.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    CreditProductPolicyValues values;
    try
    {
        values = CreditProductPolicyContractValidator.Normalize(input);
    }
    catch (ArgumentException exception)
    {
        return Results.BadRequest(new { message = exception.Message });
    }
    var referenceError = await CreditProductPolicyContractValidator.ValidateInstitutionReferencesAsync(
        db, user.InstitutionId, values.ContentJson, cancellationToken);
    if (referenceError is not null) return Results.BadRequest(new { message = referenceError });
    if (await db.CreditProductPolicies.AnyAsync(candidate => candidate.InstitutionId == user.InstitutionId && candidate.Code == values.Code, cancellationToken))
        return Results.Conflict(new { message = "A credit product policy with this code already exists." });
    var policy = new CreditProductPolicy { Id = Guid.NewGuid(), InstitutionId = user.InstitutionId, Code = values.Code, Name = values.Name, Status = values.Status, Description = values.Description, ContentJson = values.ContentJson };
    db.CreditProductPolicies.Add(policy);
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created($"/api/settings/credit-product-policies/{policy.Id}", policy);
}).RequireAuthorization();

app.MapPut("/api/settings/credit-product-policies/{id:guid}", async (HttpContext context, Guid id, CreditProductPolicyInput input, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.policy.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var policy = await db.CreditProductPolicies.FirstOrDefaultAsync(candidate => candidate.Id == id && candidate.InstitutionId == user.InstitutionId, cancellationToken);
    if (policy is null) return Results.NotFound();
    CreditProductPolicyValues values;
    try
    {
        values = CreditProductPolicyContractValidator.Normalize(input);
    }
    catch (ArgumentException exception)
    {
        return Results.BadRequest(new { message = exception.Message });
    }
    var referenceError = await CreditProductPolicyContractValidator.ValidateInstitutionReferencesAsync(
        db, user.InstitutionId, values.ContentJson, cancellationToken);
    if (referenceError is not null) return Results.BadRequest(new { message = referenceError });
    if (await db.CreditProductPolicies.AnyAsync(candidate => candidate.InstitutionId == user.InstitutionId && candidate.Id != id && candidate.Code == values.Code, cancellationToken))
        return Results.Conflict(new { message = "A credit product policy with this code already exists." });
    policy.Code = values.Code; policy.Name = values.Name; policy.Status = values.Status; policy.Description = values.Description;
    policy.ContentJson = values.ContentJson;
    policy.UpdatedAt = DateTimeOffset.UtcNow;
    await db.SaveChangesAsync(cancellationToken);
    return Results.Ok(policy);
}).RequireAuthorization();

app.MapGet("/api/settings/holidays", async (HttpContext context, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.policy.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var rows = await db.Holidays.AsNoTracking().Where(holiday => holiday.InstitutionId == user.InstitutionId).OrderBy(holiday => holiday.HolidayDate).ToListAsync(cancellationToken);
    return Results.Ok(rows);
}).RequireAuthorization();

app.MapPost("/api/settings/holidays", async (HttpContext context, HolidayInput input, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.policy.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var name = input.Name?.Trim() ?? "";
    if (name.Length is 0 or > 128 || input.HolidayDate is null) return Results.BadRequest(new { message = "Enter a holiday name and date." });
    if (input.BranchId is Guid branchId && !await db.Branches.AnyAsync(branch => branch.Id == branchId && branch.InstitutionId == user.InstitutionId && branch.IsActive, cancellationToken))
        return Results.BadRequest(new { message = "The selected branch is unavailable." });
    var holiday = new Holiday { Id = Guid.NewGuid(), InstitutionId = user.InstitutionId, BranchId = input.BranchId, Name = name, HolidayDate = input.HolidayDate.Value, IsRecurring = input.IsRecurring };
    db.Holidays.Add(holiday);
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created($"/api/settings/holidays/{holiday.Id}", holiday);
}).RequireAuthorization();

app.MapPost("/api/settings/holidays/batch", async (HttpContext context, HolidayBatchInput input, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.policy.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var items = input.Holidays ?? [];
    if (items.Count is < 1 or > 20)
        return Results.BadRequest(new { message = "Add between 1 and 20 holidays at a time." });
    var normalized = new List<(HolidayInput Input, string Name)>();
    foreach (var item in items)
    {
        var name = item.Name?.Trim() ?? "";
        if (name.Length is 0 or > 128 || item.HolidayDate is null)
            return Results.BadRequest(new { message = "Every holiday needs a name and date." });
        normalized.Add((item, name));
    }
    var branchIds = normalized.Where(item => item.Input.BranchId.HasValue).Select(item => item.Input.BranchId!.Value).Distinct().ToArray();
    if (branchIds.Length > 0 && await db.Branches.AsNoTracking().CountAsync(branch =>
        branch.InstitutionId == user.InstitutionId && branch.IsActive && branchIds.Contains(branch.Id), cancellationToken) != branchIds.Length)
        return Results.BadRequest(new { message = "Select active branches belonging to this institution." });

    var now = DateTimeOffset.UtcNow;
    var holidays = normalized.Select(item => new Holiday
    {
        Id = Guid.NewGuid(),
        InstitutionId = user.InstitutionId,
        BranchId = item.Input.BranchId,
        Name = item.Name,
        HolidayDate = item.Input.HolidayDate!.Value,
        IsRecurring = item.Input.IsRecurring,
        CreatedAt = now,
        UpdatedAt = now
    }).ToArray();
    db.Holidays.AddRange(holidays);
    db.AuditEvents.Add(AuditEvent.Record(user.InstitutionId, user.Id, "holidays-created", "success",
        "database", now, "Holiday", string.Join(',', holidays.Select(holiday => holiday.Id)), context.TraceIdentifier));
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created("/api/settings/holidays", holidays);
}).RequireAuthorization();

app.MapDelete("/api/settings/membership-policies/{id:guid}", async (HttpContext context, Guid id, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.policy.delete", cancellationToken);
    if (user is null) return Results.Forbid();
    var policy = await db.MembershipPolicies.FirstOrDefaultAsync(candidate => candidate.Id == id && candidate.InstitutionId == user.InstitutionId, cancellationToken);
    if (policy is null) return Results.NotFound();
    if (await db.Clients.AnyAsync(client => client.InstitutionId == user.InstitutionId && client.MembershipPolicyId == id, cancellationToken))
        return Results.Conflict(new { message = "This policy is in use. Set it to Inactive instead." });
    db.MembershipPolicies.Remove(policy);
    await db.SaveChangesAsync(cancellationToken);
    return Results.NoContent();
}).RequireAuthorization();

app.MapGet("/api/settings/branches", async (HttpContext context, string? search, BranchService branches, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.branch.view", cancellationToken);
    if (user is null)
    {
        return Results.Forbid();
    }

    var list = await branches.ListAsync(user.InstitutionId, search, cancellationToken);
    return Results.Ok(list);
}).RequireAuthorization();

app.MapGet("/api/settings/branches/{id:guid}", async (HttpContext context, Guid id, BranchService branches, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.branch.view", cancellationToken);
    if (user is null)
    {
        return Results.Forbid();
    }

    var branch = await branches.GetAsync(user.InstitutionId, id, cancellationToken);
    return branch is null ? Results.NotFound() : Results.Ok(branch);
}).RequireAuthorization();

app.MapPost("/api/settings/branches", async (HttpContext context, BranchInput input, BranchService branches, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.branch.create", cancellationToken);
    if (user is null)
    {
        return Results.Forbid();
    }

    try
    {
        var created = await branches.CreateAsync(user.InstitutionId, input, cancellationToken);
        return Results.Created($"/api/settings/branches/{created.Id}", created);
    }
    catch (BranchValidationException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (BranchConflictException error)
    {
        return Results.Conflict(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapPut("/api/settings/branches/{id:guid}", async (HttpContext context, Guid id, BranchInput input, BranchService branches, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.branch.edit", cancellationToken);
    if (user is null)
    {
        return Results.Forbid();
    }

    try
    {
        var updated = await branches.UpdateAsync(user.InstitutionId, id, input, cancellationToken);
        return updated is null ? Results.NotFound() : Results.Ok(updated);
    }
    catch (BranchValidationException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (BranchConflictException error)
    {
        return Results.Conflict(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapDelete("/api/settings/branches/{id:guid}", async (HttpContext context, Guid id, BranchService branches, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.branch.delete", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var deleted = await branches.DeleteAsync(user.InstitutionId, id, cancellationToken);
        return deleted ? Results.NoContent() : Results.NotFound();
    }
    catch (BranchConflictException error)
    {
        return Results.Conflict(new { error = error.Message });
    }
}).RequireAuthorization();
app.MapGet("/api/settings/account", async (HttpContext context, OrganisationSettingsService settings, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.organisation.view", cancellationToken);
    if (user is null)
    {
        return Results.Forbid();
    }

    var organisation = await settings.GetAsync(user.InstitutionId, cancellationToken);
    if (organisation is null) return Results.NotFound();
    return Results.Ok(new
    {
        organisation.InstitutionId,
        organisation.Name,
        organisation.Description,
        organisation.Address,
        organisation.RegistrationNumber,
        organisation.LicenceNumber,
        organisation.TaxNumber,
        organisation.ModuleTypeName,
        organisation.Mode,
        organisation.Stage,
        organisation.KycStatus,
        organisation.WakandiId,
        organisation.PreferredSavingProductId,
    });
}).RequireAuthorization();

app.MapPut("/api/settings/account", async (HttpContext context, UpdateOrganisationSettingsRequest input, OrganisationSettingsService settings, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.organisation.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var (result, error) = await settings.SetAsync(user.InstitutionId, input, cancellationToken);
    if (error is not null) return Results.BadRequest(new { message = error });
    return Results.Ok(new
    {
        result!.InstitutionId,
        result.Name,
        result.Description,
        result.Address,
        result.RegistrationNumber,
        result.LicenceNumber,
        result.TaxNumber,
        result.ModuleTypeName,
        result.Mode,
        result.Stage,
        result.KycStatus,
        result.WakandiId,
        result.PreferredSavingProductId,
    });
}).RequireAuthorization();

app.MapGet("/api/settings/account/online-collection", async (HttpContext context, OrganisationSettingsService settings, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.organisation.view", cancellationToken);
    if (user is null)
    {
        return Results.Forbid();
    }

    var organisation = await settings.GetAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(new
    {
        preferredSavingProductId = organisation?.PreferredSavingProductId,
        preferredSavingProductName = (string?)null,
        savingProducts = Array.Empty<object>(),
        id = 0,
    });
}).RequireAuthorization();

app.MapGet("/api/settings/regulatory-profile", async (
    HttpContext context,
    UserManager<StaffUser> users,
    RoleGrantReader grants,
    EnterpriseDbContext db,
    OrganisationSettingsService organisationSettings,
    InstitutionRegulatoryApplicabilityGate gate,
    CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.regulatory.view", cancellationToken);
    if (user is null) return Results.Forbid();

    var facts = await db.InstitutionRegulatoryFacts.AsNoTracking()
        .Where(fact => fact.InstitutionId == user.InstitutionId)
        .OrderBy(fact => fact.AttributeCode)
        .ToListAsync(cancellationToken);
    var organisation = await organisationSettings.GetAsync(user.InstitutionId, cancellationToken);
    var applicability = await gate.GetAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(new
    {
        requiredAttributes = InstitutionRegulatoryAttribute.Required.Select(item => new { code = item.Key, label = item.Value }),
        facts,
        existingOrganisationValues = new Dictionary<string, string?>
        {
            [InstitutionRegulatoryAttribute.RegisteredName] = organisation?.Name,
            [InstitutionRegulatoryAttribute.RegistrationNumber] = organisation?.RegistrationNumber,
            [InstitutionRegulatoryAttribute.LicenceNumber] = organisation?.LicenceNumber
        },
        applicability
    });
}).RequireAuthorization();

app.MapPut("/api/settings/regulatory-profile/{attributeCode}", async (
    HttpContext context,
    string attributeCode,
    SaveInstitutionRegulatoryFactInput input,
    UserManager<StaffUser> users,
    RoleGrantReader grants,
    EnterpriseDbContext db,
    CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.regulatory.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    if (!InstitutionRegulatoryAttribute.Required.ContainsKey(attributeCode))
        return Results.NotFound();
    if (string.IsNullOrWhiteSpace(input.Value) || input.Value.Trim().Length > 256 ||
        string.IsNullOrWhiteSpace(input.EvidenceTitle) || input.EvidenceTitle.Trim().Length > 256 ||
        string.IsNullOrWhiteSpace(input.EvidenceReference) || input.EvidenceReference.Trim().Length > 512)
        return Results.BadRequest(new { message = "Enter the attribute value and its evidence title and reference." });

    var value = input.Value!.Trim();
    var evidenceTitle = input.EvidenceTitle!.Trim();
    var evidenceReference = input.EvidenceReference!.Trim();

    var now = DateTimeOffset.UtcNow;
    var fact = await db.InstitutionRegulatoryFacts.SingleOrDefaultAsync(
        item => item.InstitutionId == user.InstitutionId && item.AttributeCode == attributeCode,
        cancellationToken);
    var action = fact is null ? "institution-regulatory-evidence-submitted" : "institution-regulatory-evidence-updated";
    if (fact is null)
    {
        fact = new InstitutionRegulatoryFact
        {
            Id = Guid.NewGuid(),
            InstitutionId = user.InstitutionId,
            AttributeCode = attributeCode,
            SubmittedByUserId = user.Id,
            SubmittedAt = now
        };
        db.InstitutionRegulatoryFacts.Add(fact);
    }
    fact.Value = value;
    fact.EvidenceTitle = evidenceTitle;
    fact.EvidenceReference = evidenceReference;
    fact.EffectiveFrom = input.EffectiveFrom;
    fact.Status = InstitutionRegulatoryFactStatus.EvidenceSubmitted;
    fact.SubmittedByUserId = user.Id;
    fact.SubmittedAt = now;
    fact.VerifiedByUserId = null;
    fact.VerifiedAt = null;
    fact.VerificationNote = null;
    fact.Version = Guid.NewGuid();
    db.AuditEvents.Add(AuditEvent.Record(user.InstitutionId, user.Id, action, "success",
        "institution-regulatory-profile", now, "InstitutionRegulatoryFact", fact.Id.ToString(), context.TraceIdentifier));
    try
    {
        await db.SaveChangesAsync(cancellationToken);
    }
    catch (DbUpdateConcurrencyException)
    {
        return Results.Conflict(new { message = "This profile item changed while it was being saved. Reload and try again." });
    }
    catch (DbUpdateException)
    {
        return Results.Conflict(new { message = "This profile item was updated at the same time. Reload and try again." });
    }
    return Results.Ok(fact);
}).RequireAuthorization();

app.MapPost("/api/settings/regulatory-profile/{attributeCode}/verify", async (
    HttpContext context,
    string attributeCode,
    VerifyInstitutionRegulatoryFactInput input,
    UserManager<StaffUser> users,
    RoleGrantReader grants,
    EnterpriseDbContext db,
    InstitutionRegulatoryApplicabilityGate gate,
    CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.regulatory.verify", cancellationToken);
    if (user is null) return Results.Forbid();
    if (!InstitutionRegulatoryAttribute.Required.ContainsKey(attributeCode)) return Results.NotFound();

    var fact = await db.InstitutionRegulatoryFacts.SingleOrDefaultAsync(
        item => item.InstitutionId == user.InstitutionId && item.AttributeCode == attributeCode,
        cancellationToken);
    if (fact is null) return Results.NotFound();
    if (fact.Status != InstitutionRegulatoryFactStatus.EvidenceSubmitted)
        return Results.Conflict(new { message = "Only submitted evidence can be verified." });
    if (fact.SubmittedByUserId == user.Id)
        return Results.Conflict(new { message = "Evidence must be verified by a different staff member." });
    if (!string.IsNullOrWhiteSpace(input.Note) && input.Note.Trim().Length > 512)
        return Results.BadRequest(new { message = "Verification note cannot exceed 512 characters." });

    var now = DateTimeOffset.UtcNow;
    fact.Status = InstitutionRegulatoryFactStatus.Verified;
    fact.VerifiedByUserId = user.Id;
    fact.VerifiedAt = now;
    fact.VerificationNote = string.IsNullOrWhiteSpace(input.Note) ? null : input.Note.Trim();
    fact.Version = Guid.NewGuid();
    db.AuditEvents.Add(AuditEvent.Record(user.InstitutionId, user.Id,
        "institution-regulatory-evidence-verified", "success", "institution-regulatory-profile",
        now, "InstitutionRegulatoryFact", fact.Id.ToString(), context.TraceIdentifier));
    try
    {
        await db.SaveChangesAsync(cancellationToken);
    }
    catch (DbUpdateConcurrencyException)
    {
        return Results.Conflict(new { message = "This profile item changed while it was being verified. Reload and try again." });
    }
    catch (DbUpdateException)
    {
        return Results.Conflict(new { message = "This profile item was updated at the same time. Reload and try again." });
    }
    var applicability = await gate.GetAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(new { fact, applicability });
}).RequireAuthorization();

app.MapGet("/api/accounting/groups", async (HttpContext context, CoaService coa, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var groups = await coa.ListGroupsAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(groups);
}).RequireAuthorization();

app.MapGet("/api/accounting/ledgers", async (HttpContext context, string? search, CoaService coa, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var ledgers = await coa.ListLedgersAsync(user.InstitutionId, search, cancellationToken);
    return Results.Ok(ledgers);
}).RequireAuthorization();

app.MapGet("/api/accounting/fixed-assets", async (HttpContext context, string? search, string? status, [FromServices] FixedAssetService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.ListAsync(user.InstitutionId, search, status, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/accounting/fixed-assets", async (HttpContext context, CreateFixedAssetRequest input, [FromServices] FixedAssetService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var (asset, error, conflict) = await service.CreateAsync(user.InstitutionId, input, cancellationToken);
    if (asset is not null) return Results.Created($"/api/accounting/fixed-assets/{asset.Id}", asset);
    return conflict ? Results.Conflict(new { message = error }) : Results.BadRequest(new { message = error });
}).RequireAuthorization();

app.MapPost("/api/accounting/groups", async (HttpContext context, CreateCoaGroupRequest input, CoaService coa, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var (group, error) = await coa.CreateGroupAsync(user.InstitutionId, input, cancellationToken);
    return group is null ? Results.BadRequest(new { message = error }) : Results.Created($"/api/accounting/groups/{group.Id}", group);
}).RequireAuthorization();

app.MapPut("/api/accounting/groups/{id:guid}", async (HttpContext context, Guid id, UpdateCoaGroupRequest input, CoaService coa, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var (group, error) = await coa.UpdateGroupAsync(user.InstitutionId, id, input, cancellationToken);
    return group is null ? Results.BadRequest(new { message = error }) : Results.Ok(group);
}).RequireAuthorization();

app.MapPost("/api/accounting/ledgers", async (HttpContext context, CreateCoaLedgerRequest input, CoaService coa, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var (ledger, error) = await coa.CreateLedgerAsync(user.InstitutionId, input, cancellationToken);
    return ledger is null ? Results.BadRequest(new { message = error }) : Results.Created($"/api/accounting/ledgers/{ledger.Id}", ledger);
}).RequireAuthorization();

app.MapPut("/api/accounting/ledgers/{id:guid}", async (HttpContext context, Guid id, UpdateCoaLedgerRequest input, CoaService coa, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var (ledger, error) = await coa.UpdateLedgerAsync(user.InstitutionId, id, input, cancellationToken);
    return ledger is null ? error == "Ledger not found." ? Results.NotFound() : Results.BadRequest(new { message = error }) : Results.Ok(ledger);
}).RequireAuthorization();

app.MapGet("/api/accounting/coa-contract/eligible-ledgers", async (HttpContext context, string eventType, string component, CoaContractService contract, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var ledgers = await contract.ListEligibleLedgersAsync(user.InstitutionId, eventType, component, cancellationToken);
    return Results.Ok(ledgers);
}).RequireAuthorization();

app.MapPost("/api/accounting/coa-contract/validate", async (HttpContext context, CoaContractValidationRequest input, CoaContractService contract, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var error = await contract.ValidateEventPostingAsync(user.InstitutionId, input.EventType, input.Lines ?? [], cancellationToken);
    return error is null ? Results.Ok(new { valid = true }) : Results.BadRequest(new { valid = false, message = error });
}).RequireAuthorization();


app.MapGet("/api/accounting/financial-years", async (HttpContext context, FinancialYearService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var years = await service.ListAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(years);
}).RequireAuthorization();

app.MapPost("/api/accounting/financial-years", async (HttpContext context, CreateFinancialYearInput input, FinancialYearService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var year = await service.CreateAsync(user.InstitutionId, input, cancellationToken);
        return Results.Created($"/api/accounting/financial-years/{year.Id}", year);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.Conflict(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapPut("/api/accounting/financial-years/{id:guid}", async (HttpContext context, Guid id, UpdateFinancialYearInput input, FinancialYearService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var updated = await service.UpdateAsync(user.InstitutionId, id, input, cancellationToken);
        return updated is null ? Results.NotFound() : Results.Ok(updated);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.Conflict(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapPost("/api/accounting/financial-years/{id:guid}/lock", async (HttpContext context, Guid id, LockFinancialYearInput input, FinancialYearService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var updated = await service.SetLockAsync(user.InstitutionId, id, input.Locked, user.Id, cancellationToken);
        return updated is null ? Results.NotFound() : Results.Ok(updated);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.Conflict(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapPost("/api/accounting/financial-years/{id:guid}/activate", async (HttpContext context, Guid id, FinancialYearService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var updated = await service.ActivateAsync(user.InstitutionId, id, user.Id, cancellationToken);
        return updated is null ? Results.NotFound() : Results.Ok(updated);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.Conflict(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapGet("/api/accounting/financial-years/{id:guid}/close-preview", async (HttpContext context, Guid id, FinancialYearService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var preview = await service.PreviewCloseAsync(user.InstitutionId, id, cancellationToken);
    return preview is null ? Results.NotFound() : Results.Ok(preview);
}).RequireAuthorization();

app.MapPost("/api/accounting/financial-years/{id:guid}/close", async (HttpContext context, Guid id, CloseFinancialYearInput input, FinancialYearService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var result = await service.CloseYearAsync(user.InstitutionId, id, input.RetainedEarningsLedgerId, user.Id, cancellationToken);
        return result is null ? Results.NotFound() : Results.Ok(result);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.Conflict(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapPost("/api/accounting/financial-years/{id:guid}/reopen", async (HttpContext context, Guid id, ReopenFinancialYearInput input, FinancialYearService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var updated = await service.ReopenYearAsync(user.InstitutionId, id, input.Reason, user.Id, cancellationToken);
        return updated is null ? Results.NotFound() : Results.Ok(updated);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.Conflict(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapGet("/api/accounting/categories", async (HttpContext context, AccountingCategoryService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var categories = await service.ListAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(categories);
}).RequireAuthorization();

app.MapGet("/api/accounting/cash-bank-accounts", async (HttpContext context, CashBankAccountService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var accounts = await service.ListAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(accounts);
}).RequireAuthorization();

app.MapGet("/api/accounting/number-sequences", async (HttpContext context, NumberSequenceService sequences, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var items = await sequences.ListSequencesAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(items);
}).RequireAuthorization();

app.MapPut("/api/accounting/cash-bank-accounts/{id:guid}", async (HttpContext context, Guid id, CashBankAccountInput input, CashBankAccountService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var updated = await service.UpdateAsync(user.InstitutionId, id, input, cancellationToken);
        return updated is null ? Results.NotFound() : Results.Ok(updated);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.Conflict(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapPost("/api/accounting/bank-reconciliation/import", async (HttpContext context, Guid cashBankAccountId, List<BankStatementLineInput> lines, BankReconciliationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var created = await service.ImportLinesAsync(user.InstitutionId, cashBankAccountId, lines, user.Id, cancellationToken);
    return Results.Ok(created);
}).RequireAuthorization();

app.MapGet("/api/accounting/bank-reconciliation/lines", async (HttpContext context, Guid? cashBankAccountId, string? status, BankReconciliationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.GetLinesAsync(user.InstitutionId, cashBankAccountId, status, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/bank-reconciliation/matches", async (HttpContext context, BankReconciliationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.GetMatchesAsync(user.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/bank-reconciliation/status", async (HttpContext context, Guid cashBankAccountId, BankReconciliationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.GetStatusAsync(user.InstitutionId, cashBankAccountId, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/accounting/bank-reconciliation/auto-match", async (HttpContext context, BankReconciliationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var matched = await service.AutoMatchAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(new { matched });
}).RequireAuthorization();

app.MapPost("/api/accounting/bank-reconciliation/match", async (HttpContext context, Guid statementLineId, Guid journalLineId, string? notes, BankReconciliationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var ok = await service.MatchManuallyAsync(user.InstitutionId, statementLineId, journalLineId, user.Id, notes, cancellationToken);
    return ok ? Results.Ok() : Results.NotFound();
}).RequireAuthorization();

app.MapPost("/api/accounting/bank-reconciliation/unmatch", async (HttpContext context, Guid matchId, BankReconciliationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var ok = await service.UnmatchAsync(user.InstitutionId, matchId, cancellationToken);
    return ok ? Results.Ok() : Results.NotFound();
}).RequireAuthorization();

app.MapPost("/api/accounting/bank-reconciliation/exception", async (HttpContext context, Guid statementLineId, string reason, BankReconciliationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    await service.MarkExceptionAsync(user.InstitutionId, statementLineId, reason, cancellationToken);
    return Results.Ok();
}).RequireAuthorization();

app.MapGet("/api/accounting/savings-share-reconciliation", async (HttpContext context, SavingsShareReconciliationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(user.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/teller-reconciliation", async (HttpContext context, TellerReconciliationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "reports.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/transactions/teller-cash-close/quote", async (HttpContext context, TellerCashCloseService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "transactions.teller", cancellationToken);
    if (scope is null) return Results.Forbid();
    var (quote, error) = await service.GetQuoteAsync(scope, cancellationToken);
    return quote is null ? Results.BadRequest(new { message = error }) : Results.Ok(quote);
}).RequireAuthorization();

app.MapPost("/api/transactions/teller-cash-close", async (HttpContext context, TellerCashCloseRequest input, TellerCashCloseService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "transactions.teller", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.CreateAsync(scope, input, cancellationToken);
    return result.Close is null
        ? Results.Json(new { message = result.Error }, statusCode: result.StatusCode)
        : Results.Ok(result.Close);
}).RequireAuthorization().RequireRateLimiting("financial");

app.MapGet("/api/accounting/inter-branch-reconciliation", async (HttpContext context, InterBranchReconciliationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "reports.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/branch-consolidation", async (HttpContext context, Guid? branchId, BranchConsolidationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(user.InstitutionId, branchId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/interest-accrual/settings", async (HttpContext context, AccrualPostingSettingsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(user.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapPut("/api/accounting/interest-accrual/settings", async (HttpContext context, AccrualPostingSettingsInput input, AccrualPostingSettingsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var (view, error) = await service.SaveAsync(user.InstitutionId, user.Id, input, cancellationToken);
    return view is null ? Results.BadRequest(new { error }) : Results.Ok(view);
}).RequireAuthorization();

app.MapPost("/api/loans/restructuring", async (HttpContext context, [FromBody] CreateRestructuringRequest input, RestructuringService service, EnterpriseDbContext db, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var loan = await db.LoanAccounts.AsNoTracking()
        .SingleOrDefaultAsync(l => l.Id == input.LoanAccountId && l.InstitutionId == scope.InstitutionId, cancellationToken);
    if (loan is null) return Results.NotFound();
    if (!scope.InstitutionWide && !scope.Allows(loan.BranchId)) return Results.Forbid();
    try
    {
        var app = await service.CreateAsync(scope.InstitutionId, input.LoanAccountId, input.NewTenure, input.TenureUnit, input.NewInterestRate, input.Reason, scope.UserId, cancellationToken);
        return Results.Ok(app);
    }
    catch (ArgumentException ex)
    {
        return Results.BadRequest(new { message = ex.Message });
    }
    catch (InvalidOperationException ex)
    {
        return Results.Conflict(new { message = ex.Message });
    }
}).RequireAuthorization().RequireRateLimiting("financial");

app.MapGet("/api/loans/restructuring/pending", async (HttpContext context, RestructuringService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.approve", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetPendingAsync(scope, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/loans/restructuring/{id:guid}/approve", async (HttpContext context, Guid id, RestructuringService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.approve", cancellationToken);
    if (scope is null) return Results.Forbid();
    var (success, error) = await service.ApproveAsync(scope, id, cancellationToken);
    return success ? Results.Ok(new { message = error }) : Results.BadRequest(new { error });
}).RequireAuthorization();

app.MapGet("/api/loans/restructuring/history", async (HttpContext context, RestructuringService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetHistoryAsync(scope, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/transactions/overpayments/pending", async (HttpContext context, OverpaymentService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "transactions.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetPendingAsync(scope, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/transactions/overpayments/{id:guid}/resolve", async (HttpContext context, Guid id, [FromBody] OverpaymentResolutionRequest request, OverpaymentRefundWorkflowService workflow, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "transactions.create", cancellationToken);
    if (scope is null) return Results.Forbid();
    if (string.Equals(request.Resolution, "CreditToSavings", StringComparison.OrdinalIgnoreCase))
    {
        if (request.SavingsAccountId is not { } targetSavingsId || targetSavingsId == Guid.Empty)
            return Results.BadRequest(new { error = "Credit-to-savings is closed until an approved savings-control ledger is configured." });
        var (ok, msg, txId) = await workflow.RequestCreditToSavingsAsync(scope, id, targetSavingsId, cancellationToken);
        return ok ? Results.Accepted($"/api/transactions/{txId}", new { message = msg, transactionId = txId })
            : Results.BadRequest(new { error = msg });
    }
    if (!string.Equals(request.Resolution, "Refund", StringComparison.OrdinalIgnoreCase))
        return Results.BadRequest(new { error = "Select either Refund or CreditToSavings with an active savings account." });
    var (success, error, transactionId) = await workflow.RequestRefundAsync(scope, id, request.CashLedgerId, cancellationToken);
    return success ? Results.Accepted($"/api/transactions/{transactionId}", new { message = error, transactionId })
        : Results.BadRequest(new { error });
}).RequireAuthorization();

app.MapPost("/api/accounting/savings-interest/accrue", async (HttpContext context, DateOnly? asOfDate, SavingsInterestService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var targetDate = asOfDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
    return Results.Ok(await service.AccrueDailyAsync(user.InstitutionId, targetDate, user.Id, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/accounting/savings-interest/post", async (HttpContext context, DateOnly? asOfDate, SavingsInterestService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var targetDate = asOfDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
    try
    {
        return Results.Ok(await service.PostInterestAsync(user.InstitutionId, targetDate, user.Id, cancellationToken));
    }
    catch (InvalidOperationException ex)
    {
        return Results.BadRequest(new { message = ex.Message });
    }
}).RequireAuthorization();

app.MapPost("/api/access/savings-accounts/dormancy/run", async (HttpContext context, DateOnly? asOfDate, SavingsDormancyService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "savings.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var targetDate = asOfDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
    return Results.Ok(await service.EvaluateDormancyAsync(user.InstitutionId, targetDate, user.Id, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/access/savings-accounts/{id:guid}/reactivate", async (HttpContext context, Guid id, [FromBody] SavingsReactivationRequest request, SavingsDormancyService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "savings.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var (success, error, statusCode) = await service.ReactivateAsync(scope, id, request.Reason, cancellationToken);
    return success ? Results.Ok(new { message = "Savings account reactivated." })
        : Results.Json(new { message = error }, statusCode: statusCode);
}).RequireAuthorization();

app.MapPost("/api/access/loan-accounts/{id:guid}/guarantors/{guarantorId:guid}/enforce", async (HttpContext context, Guid id, Guid guarantorId, [FromBody] GuarantorEnforcementRequest request, GuarantorExposureService service, TransactionPostingService transactions, TimeProvider clock, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "transactions.create", cancellationToken);
    if (scope is null) return Results.Forbid();
    var (success, error, statusCode, txId) = await service.RequestEnforcementSweepAsync(
        scope, id, guarantorId, request.AmountMinorUnits, request.Reason, transactions, clock, cancellationToken);
    return success
        ? Results.Accepted($"/api/transactions/{txId}", new { message = "Guarantor enforcement submitted for independent checker approval.", transactionId = txId })
        : Results.Json(new { message = error }, statusCode: statusCode);
}).RequireAuthorization();

app.MapPost("/api/transactions/transfers/savings-to-savings", async (HttpContext context, [FromBody] SavingsTransferRequest request, AccountTransferService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "transactions.create", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.RequestSavingsToSavingsAsync(scope, request, cancellationToken);
    return result.Success
        ? Results.Json(new { transactionIds = result.TransactionIds, isInterBranch = result.IsInterBranch }, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/transactions/transfers/savings-to-loan", async (HttpContext context, [FromBody] SavingsToLoanTransferRequest request, AccountTransferService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "transactions.create", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.RequestSavingsToLoanRepaymentAsync(scope, request, cancellationToken);
    return result.Success
        ? Results.Json(new { transactionIds = result.TransactionIds }, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/accounting/cob/status", async (HttpContext context, CloseOfBusinessService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.GetStatusAsync(user.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/cob/history", async (HttpContext context, int? limit, CloseOfBusinessService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.GetHistoryAsync(user.InstitutionId, limit ?? 30, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/accounting/cob/run", async (HttpContext context, [FromBody] CobRunRequest? request, CloseOfBusinessService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var result = await service.RunOrResumeAsync(
        user.InstitutionId, user.Id, request?.BusinessDate, "Manual",
        request?.ForcePostSavingsInterest ?? false, cancellationToken);
    return result.Success
        ? Results.Ok(result)
        : Results.Json(result, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/transactions/collection-sheet", async (HttpContext context, Guid groupId, DateOnly? meetingDate, CollectionSheetService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "transactions.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var targetDate = meetingDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
    var (preview, error, statusCode) = await service.GenerateAsync(scope, groupId, targetDate, cancellationToken);
    return preview is not null ? Results.Ok(preview) : Results.Json(new { message = error }, statusCode: statusCode);
}).RequireAuthorization();

app.MapPost("/api/transactions/collection-sheet/submit", async (HttpContext context, [FromBody] SubmitCollectionSheetRequest request, CollectionSheetService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "transactions.create", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.SubmitAsync(scope, request, cancellationToken);
    return result.Success
        ? Results.Json(result, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/transactions/collection-sheet/history", async (HttpContext context, Guid? groupId, CollectionSheetService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "transactions.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetHistoryAsync(scope, groupId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/arrears-classification/history", async (HttpContext context, ArrearsClassificationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.GetHistoryAsync(user.InstitutionId, null, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/accounting/arrears-classification/run", async (HttpContext context, ArrearsClassificationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var count = await service.ClassifyAsync(user.InstitutionId, DateOnly.FromDateTime(DateTime.UtcNow), cancellationToken);
    return Results.Ok(new { count });
}).RequireAuthorization();

app.MapGet("/api/accounting/penalty-posting/settings", async (HttpContext context, PenaltyPostingSettingsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(user.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapPut("/api/accounting/penalty-posting/settings", async (HttpContext context, PenaltyPostingSettingsInput input, PenaltyPostingSettingsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var (view, error) = await service.SaveAsync(user.InstitutionId, user.Id, input, cancellationToken);
    return view is null ? Results.BadRequest(new { error }) : Results.Ok(view);
}).RequireAuthorization();

app.MapPost("/api/accounting/interest-accrual/run", async (HttpContext context, DateOnly asOfDate, AutomatedInterestAccrualService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, TransactionPermissions.Create, cancellationToken);
    if (user is null) return Results.Forbid();
    var result = await service.RunAsync(user.InstitutionId, asOfDate, user.Id, "Manual", cancellationToken);
    return Results.Ok(result);
}).RequireAuthorization();

app.MapGet("/api/accounting/interest-accrual/history", async (HttpContext context, AutomatedInterestAccrualService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.GetHistoryAsync(user.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/interest-accrual/scheduler", async (HttpContext context, IConfiguration configuration, AutomatedInterestAccrualService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var options = InterestAccrualSchedulerHostedService.ReadOptions(configuration);
    var configError = InterestAccrualScheduler.Validate(options);
    var history = await service.GetHistoryAsync(user.InstitutionId, cancellationToken);
    var lastRun = history.FirstOrDefault();
    DateTimeOffset? nextRun = null;
    if (options.Enabled && configError is null)
    {
        InterestAccrualScheduler.TimeUntilNextRun(DateTimeOffset.UtcNow, options, out var n);
        nextRun = n;
    }
    return Results.Ok(new
    {
        enabled = options.Enabled,
        timeZoneId = options.TimeZoneId,
        runAtLocalTime = options.RunAtLocalTime,
        maxRetries = options.MaxRetries,
        retryDelaySeconds = options.RetryDelaySeconds,
        runOnStartupIfMissed = options.RunOnStartupIfMissed,
        configError,
        lastRun,
        nextRunUtc = nextRun
    });
}).RequireAuthorization();

app.MapGet("/api/accounting/tax-rates", async (HttpContext context, TaxRateService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var taxRates = await service.ListAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(taxRates);
}).RequireAuthorization();

app.MapPost("/api/accounting/tax-rates", async (HttpContext context, TaxRateInput input, TaxRateService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var (created, error) = await service.CreateAsync(user.InstitutionId, user.Id, input, cancellationToken);
    return created is null
        ? Results.BadRequest(new { message = error })
        : Results.Created($"/api/accounting/tax-rates/{created.Id}", created);
}).RequireAuthorization();

app.MapGet("/api/accounting/settings", async (HttpContext context, AccountingSettingsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var settings = await service.GetAsync(user.InstitutionId, cancellationToken);
    return settings is null ? Results.NotFound() : Results.Ok(settings);
}).RequireAuthorization();

app.MapPut("/api/accounting/settings/inter-branch-ledger", async (HttpContext context, SetInterBranchLedgerRequest input, AccountingSettingsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var (settings, error) = await service.SetInterBranchLedgerAsync(user.InstitutionId, input.LedgerId, cancellationToken);
    return settings is null ? Results.BadRequest(new { error }) : Results.Ok(settings);
}).RequireAuthorization();

app.MapPut("/api/accounting/settings/general", async (HttpContext context, UpdateAccountingSettingsRequest input, AccountingSettingsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var (settings, error) = await service.UpdateGeneralSettingsAsync(user.InstitutionId, input, cancellationToken);
    return settings is null ? Results.BadRequest(new { error }) : Results.Ok(settings);
}).RequireAuthorization();

app.MapGet("/api/settings/users", async (HttpContext context, UserManagementService service, UserManager<StaffUser> users, RoleManager<IdentityRole<Guid>> roles, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveInstitutionAdminAsync(context, users, grants, "settings.user.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var list = await service.ListAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(list);
}).RequireAuthorization();



app.MapPost("/api/settings/users/invite", async (HttpContext context, [FromBody] CreateUserInput input, [FromServices] UserInvitationService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, [FromServices] IConfiguration configuration, CancellationToken cancellationToken) =>
{
    var user = await ResolveInstitutionAdminAsync(context, users, grants, "settings.user.create", cancellationToken);
    if (user is null) return Results.Forbid();
    var emailSettings = EmailRuntimeConfiguration.Inspect(configuration).Settings.Take(5).ToArray();
    if (emailSettings.Length != 5 || emailSettings.Any(setting => !setting.Valid))
    {
        return Results.Problem("Invitation email is not configured. Check the mail delivery settings and try again.",
            statusCode: StatusCodes.Status503ServiceUnavailable);
    }
    try
    {
        var result = await service.InviteAsync(user.InstitutionId, input, cancellationToken);
        return Results.Ok(result);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.Conflict(new { error = error.Message });
    }
    catch (InvitationEmailDeliveryException)
    {
        return Results.Problem("Invitation email was not accepted by the mail server. Check the mail settings and try again.",
            statusCode: StatusCodes.Status502BadGateway);
    }
}).RequireAuthorization();

app.MapPost("/api/settings/users/accept-invitation", async ([FromBody] AcceptInvitationRequest request, [FromServices] UserInvitationService service, CancellationToken cancellationToken) =>
{
    if (string.IsNullOrWhiteSpace(request.Token) || string.IsNullOrWhiteSpace(request.Password))
    {
        return Results.BadRequest(new { error = "Token and password are required." });
    }
    var outcome = await service.AcceptWithResultAsync(request.Token, request.Password, cancellationToken);
    return outcome.Succeeded
        ? Results.Ok()
        : Results.BadRequest(new { error = outcome.Error ?? "Invalid or expired invitation." });
}).AllowAnonymous().RequireRateLimiting("auth");

app.MapGet("/api/settings/users/{id:guid}", async (HttpContext context, Guid id, [FromServices] UserManagementService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveInstitutionAdminAsync(context, users, grants, "settings.user.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var detail = await service.GetByIdAsync(user.InstitutionId, id, cancellationToken);
    return detail is null ? Results.NotFound() : Results.Ok(detail);
}).RequireAuthorization();

app.MapGet("/api/settings/users/{id:guid}/avatar", async (
    HttpContext context,
    Guid id,
    [FromServices] UserManager<StaffUser> users,
    [FromServices] RoleGrantReader grants,
    [FromServices] ProfileAvatarService avatars,
    CancellationToken cancellationToken) =>
{
    var callerIdText = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    if (!Guid.TryParse(callerIdText, out var callerId)) return Results.Unauthorized();
    var caller = await users.FindByIdAsync(callerId.ToString());
    if (caller is null) return Results.Unauthorized();

    if (id != caller.Id)
    {
        var admin = await ResolveInstitutionAdminAsync(context, users, grants, "settings.user.view", cancellationToken);
        if (admin is null) return Results.Forbid();
    }

    var avatar = await avatars.GetAsync(id, caller.InstitutionId, cancellationToken);
    if (avatar is null) return Results.NotFound();

    context.Response.Headers.CacheControl = "private, max-age=300";
    context.Response.Headers.TryAdd("X-Content-Type-Options", "nosniff");
    return Results.File(avatar.Bytes, avatar.ContentType);
}).RequireAuthorization();

app.MapPost("/api/settings/users/{id:guid}/avatar", async (
    HttpContext context,
    Guid id,
    IFormFile file,
    [FromServices] UserManager<StaffUser> users,
    [FromServices] RoleGrantReader grants,
    [FromServices] EnterpriseDbContext db,
    [FromServices] ProfileAvatarService avatars,
    CancellationToken cancellationToken) =>
{
    var admin = await ResolveInstitutionAdminAsync(context, users, grants, "settings.user.edit", cancellationToken);
    if (admin is null) return Results.Forbid();
    var targetExists = await db.Users.AsNoTracking()
        .AnyAsync(u => u.Id == id && u.InstitutionId == admin.InstitutionId, cancellationToken);
    if (!targetExists) return Results.NotFound();

    var outcome = await avatars.UploadAsync(id, admin.InstitutionId, admin.Id, file, $"/api/settings/users/{id}/avatar", cancellationToken);
    return outcome.Ok
        ? Results.Ok(new { avatarUrl = outcome.AvatarUrl })
        : Results.Json(new { error = outcome.Error }, statusCode: outcome.StatusCode);
}).RequireAuthorization();

app.MapDelete("/api/settings/users/{id:guid}/avatar", async (
    HttpContext context,
    Guid id,
    [FromServices] UserManager<StaffUser> users,
    [FromServices] RoleGrantReader grants,
    [FromServices] EnterpriseDbContext db,
    [FromServices] ProfileAvatarService avatars,
    CancellationToken cancellationToken) =>
{
    var admin = await ResolveInstitutionAdminAsync(context, users, grants, "settings.user.edit", cancellationToken);
    if (admin is null) return Results.Forbid();
    var targetExists = await db.Users.AsNoTracking()
        .AnyAsync(u => u.Id == id && u.InstitutionId == admin.InstitutionId, cancellationToken);
    if (!targetExists) return Results.NotFound();

    await avatars.DeleteAsync(id, admin.InstitutionId, admin.Id, cancellationToken);
    return Results.NoContent();
}).RequireAuthorization();

app.MapPut("/api/settings/users/{id:guid}", async (HttpContext context, Guid id, [FromBody] CreateUserInput input, [FromServices] UserManagementService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveInstitutionAdminAsync(context, users, grants, "settings.user.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        await service.UpdateAsync(user.InstitutionId, id, input, cancellationToken);
        return Results.NoContent();
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.NotFound(new { error = error.Message });
    }
}).RequireAuthorization();
app.MapGet("/api/access/loan-accounts", async (HttpContext context, Guid? clientId, [FromServices] LoanAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var list = await service.ListAsync(scope.InstitutionId, cancellationToken, clientId);
    if (!scope.InstitutionWide) list = list.Where(item => item.BranchId is { } branchId && scope.BranchIds.Contains(branchId)).ToList();
    return Results.Ok(list);
}).RequireAuthorization();

app.MapGet("/api/access/loan-arrears", async (
    HttpContext context,
    string? asOfDate,
    EnterpriseDbContext db,
    TimeProvider clock,
    UserManager<StaffUser> users,
    RoleGrantReader grants,
    CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "reports.view", cancellationToken);
    if (scope is null) return Results.Forbid();

    DateOnly reportDate;
    if (string.IsNullOrWhiteSpace(asOfDate))
        reportDate = LoanDelinquencyService.EastAfricaToday(clock.GetUtcNow());
    else if (!DateOnly.TryParseExact(asOfDate, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture,
                 System.Globalization.DateTimeStyles.None, out reportDate))
        return Results.BadRequest(new { message = "As-of date must use yyyy-MM-dd format." });

    var loanQuery = db.LoanAccounts.AsNoTracking()
        .Where(loan => loan.InstitutionId == scope.InstitutionId);
    if (!scope.InstitutionWide)
        loanQuery = loanQuery.Where(loan => loan.BranchId.HasValue && scope.BranchIds.Contains(loan.BranchId.Value));
    var loans = await loanQuery.OrderBy(loan => loan.AccountNumber).ToListAsync(cancellationToken);
    var loanIds = loans.Select(loan => loan.Id).ToArray();
    var schedules = await db.LoanScheduleInstallments.AsNoTracking()
        .Where(item => item.InstitutionId == scope.InstitutionId && loanIds.Contains(item.LoanAccountId))
        .OrderBy(item => item.DueDate).ThenBy(item => item.Sequence)
        .ToListAsync(cancellationToken);
    var branchIds = loans.Where(loan => loan.BranchId.HasValue).Select(loan => loan.BranchId!.Value).Distinct().ToArray();
    var holidays = await db.Holidays.AsNoTracking()
        .Where(item => item.InstitutionId == scope.InstitutionId &&
            (item.BranchId == null || branchIds.Contains(item.BranchId.Value)) && item.HolidayDate <= reportDate)
        .ToListAsync(cancellationToken);
    var schedulesByLoan = schedules.GroupBy(item => item.LoanAccountId)
        .ToDictionary(group => group.Key, group => (IReadOnlyCollection<LoanScheduleInstallment>)group.ToList());

    try
    {
        var rows = loans.Select(loan =>
        {
            var loanSchedules = schedulesByLoan.GetValueOrDefault(loan.Id) ?? [];
            var hasSchedule = loanSchedules.Count > 0 || loan.DisbursedPrincipalMinorUnits == 0;
            LoanDelinquencySnapshot? delinquency = null;
            if (hasSchedule)
            {
                var loanHolidayDates = holidays
                    .Where(item => item.BranchId is null || item.BranchId == loan.BranchId)
                    .Select(item => item.HolidayDate)
                    .ToHashSet();
                delinquency = LoanDelinquencyService.Calculate(loan, loanSchedules, reportDate, loanHolidayDates);
            }
            var isOpen = string.Equals(loan.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(loan.Status, "DISBURSED", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(loan.Status, "DELINQUENT", StringComparison.OrdinalIgnoreCase);
            var status = hasSchedule && isOpen && delinquency!.DaysPastDue > 0
                ? "DELINQUENT"
                : hasSchedule && string.Equals(loan.Status, "DELINQUENT", StringComparison.OrdinalIgnoreCase) ? "ACTIVE" : loan.Status;
            return new
            {
                loan.Id,
                loan.AccountNumber,
                loan.MemberName,
                loan.ProductName,
                Status = status,
                loan.LoanAmount,
                Balance = (loan.DisbursedPrincipalMinorUnits - loan.RepaidPrincipalMinorUnits) / 100m,
                ScheduleStatus = loanSchedules.Count > 0 ? "Available" :
                    loan.DisbursedPrincipalMinorUnits == 0 ? "Not disbursed" : "Missing",
                OverdueDays = delinquency?.DaysPastDue,
                AgingBucket = delinquency?.AgingBucket ?? "UNAVAILABLE",
                OldestUnpaidDueDate = delinquency?.OldestUnpaidDueDate,
                OverduePrincipalMinorUnits = delinquency?.OverduePrincipalMinorUnits,
                OverdueInterestMinorUnits = delinquency?.OverdueInterestMinorUnits,
                ScheduledPrincipalAndInterestMinorUnits = delinquency?.ScheduledPrincipalAndInterestMinorUnits,
                AsOfDate = delinquency?.AsOfDate,
                NpaThresholdDays = delinquency?.NpaThresholdDays,
                NpaThresholdReached = delinquency?.NpaThresholdReached
            };
        }).ToList();
        return Results.Ok(rows);
    }
    catch (InvalidOperationException error)
    {
        return Results.Conflict(new { message = error.Message });
    }
}).RequireAuthorization();

app.MapGet("/api/settings/loan-provisioning-rules", async (
    HttpContext context,
    LoanProvisioningRuleService service,
    UserManager<StaffUser> users,
    RoleGrantReader grants,
    CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.ListAsync(user.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/settings/loan-provisioning-ledgers", async (
    HttpContext context,
    EnterpriseDbContext db,
    UserManager<StaffUser> users,
    RoleGrantReader grants,
    CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var rows = await (from ledger in db.CoaLedgers.AsNoTracking()
                      join coaGroup in db.CoaGroups.AsNoTracking() on ledger.GroupId equals coaGroup.Id
                      where ledger.InstitutionId == user.InstitutionId && ledger.IsActive &&
                            coaGroup.InstitutionId == user.InstitutionId && coaGroup.IsActive
                      orderby ledger.Code
                      select new { ledger.Id, ledger.Code, ledger.Name, coaGroup.GroupType })
        .ToListAsync(cancellationToken);
    return Results.Ok(rows);
}).RequireAuthorization();

app.MapPost("/api/settings/loan-provisioning-rules", async (
    HttpContext context,
    LoanProvisioningRuleInput input,
    LoanProvisioningRuleService service,
    UserManager<StaffUser> users,
    RoleGrantReader grants,
    CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var item = await service.CreateAsync(user.InstitutionId, user.Id, input, cancellationToken);
        return Results.Created($"/api/settings/loan-provisioning-rules/{item.Id}", item);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { message = error.Message });
    }
    catch (DbUpdateException)
    {
        return Results.Conflict(new { message = "The provisioning rule conflicts with an existing configuration." });
    }
}).RequireAuthorization();

app.MapPut("/api/settings/loan-provisioning-rules/{id:guid}", async (
    HttpContext context,
    Guid id,
    LoanProvisioningRuleInput input,
    LoanProvisioningRuleService service,
    UserManager<StaffUser> users,
    RoleGrantReader grants,
    CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var item = await service.UpdateAsync(user.InstitutionId, user.Id, id, input, cancellationToken);
        return item is null ? Results.NotFound() : Results.Ok(item);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { message = error.Message });
    }
    catch (DbUpdateException)
    {
        return Results.Conflict(new { message = "The provisioning rule conflicts with an existing configuration." });
    }
}).RequireAuthorization();

app.MapGet("/api/settings/loan-provisioning", async (
    HttpContext context,
    string? asOfDate,
    EnterpriseDbContext db,
    TimeProvider clock,
    UserManager<StaffUser> users,
    RoleGrantReader grants,
    InstitutionRegulatoryApplicabilityGate applicabilityGate,
    CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "settings.product.view", cancellationToken);
    if (scope is null) return Results.Forbid();

    DateOnly reportDate;
    if (string.IsNullOrWhiteSpace(asOfDate))
        reportDate = LoanDelinquencyService.EastAfricaToday(clock.GetUtcNow());
    else if (!DateOnly.TryParseExact(asOfDate, "yyyy-MM-dd", System.Globalization.CultureInfo.InvariantCulture,
                 System.Globalization.DateTimeStyles.None, out reportDate))
        return Results.BadRequest(new { message = "As-of date must use yyyy-MM-dd format." });

    var applicability = await applicabilityGate.GetAsync(scope.InstitutionId, cancellationToken);
    var verifiedFacts = await db.InstitutionRegulatoryFacts.AsNoTracking()
        .Where(fact => fact.InstitutionId == scope.InstitutionId &&
            fact.Status == InstitutionRegulatoryFactStatus.Verified &&
            fact.Value != "" && fact.EvidenceTitle != "" && fact.EvidenceReference != "")
        .Select(fact => new { fact.AttributeCode, fact.Value })
        .ToListAsync(cancellationToken);
    var profile = verifiedFacts.ToDictionary(fact => fact.AttributeCode, fact => fact.Value, StringComparer.Ordinal);
    static string NormalizeProfileValue(string value) => value
        .Replace(" ", "", StringComparison.Ordinal)
        .Replace("-", "", StringComparison.Ordinal)
        .Replace("_", "", StringComparison.Ordinal)
        .ToUpperInvariant();
    var profileConfirmsTier3Saccos = applicability.Enabled &&
        profile.TryGetValue(InstitutionRegulatoryAttribute.Jurisdiction, out var jurisdiction) &&
        NormalizeProfileValue(jurisdiction) is "MAINLANDTANZANIA" or "TANZANIAMAINLAND" &&
        profile.TryGetValue(InstitutionRegulatoryAttribute.LegalForm, out var legalForm) &&
        NormalizeProfileValue(legalForm) is "SACCOS" or "SAVINGSANDCREDITCOOPERATIVESOCIETY" or "SAVINGSANDCREDITCOOPERATIVESOCIETIES" &&
        profile.TryGetValue(InstitutionRegulatoryAttribute.RegulatoryTier, out var tier) &&
        NormalizeProfileValue(tier) is "TIER3" or "TIER3SACCOS";

    var loanQuery = db.LoanAccounts.AsNoTracking()
        .Where(loan => loan.InstitutionId == scope.InstitutionId);
    if (!scope.InstitutionWide)
        loanQuery = loanQuery.Where(loan => loan.BranchId.HasValue && scope.BranchIds.Contains(loan.BranchId.Value));
    var loans = await loanQuery.OrderBy(loan => loan.AccountNumber).ToListAsync(cancellationToken);
    var loanIds = loans.Select(loan => loan.Id).ToArray();
    var schedules = await db.LoanScheduleInstallments.AsNoTracking()
        .Where(item => item.InstitutionId == scope.InstitutionId && loanIds.Contains(item.LoanAccountId))
        .OrderBy(item => item.DueDate).ThenBy(item => item.Sequence)
        .ToListAsync(cancellationToken);
    var schedulesByLoan = schedules.GroupBy(item => item.LoanAccountId)
        .ToDictionary(group => group.Key, group => (IReadOnlyCollection<LoanScheduleInstallment>)group.ToList());

    try
    {
        var rows = loans.Select(loan =>
        {
            var loanSchedules = schedulesByLoan.GetValueOrDefault(loan.Id) ?? [];
            var hasSchedule = loanSchedules.Count > 0 || loan.DisbursedPrincipalMinorUnits == 0;
            var classification = hasSchedule && profileConfirmsTier3Saccos
                ? LoanRegulatoryClassificationService.Classify(loanSchedules, reportDate)
                : null;
            var principalOutstanding = hasSchedule
                ? loanSchedules.Sum(item => item.PrincipalDueMinorUnits - item.PrincipalPaidMinorUnits)
                : (long?)null;

            return new
            {
                loan.Id,
                loan.AccountNumber,
                loan.MemberName,
                loan.ProductName,
                loan.Status,
                ScheduleStatus = loanSchedules.Count > 0 ? "Available" :
                    loan.DisbursedPrincipalMinorUnits == 0 ? "Not disbursed" : "Missing",
                AsOfDate = reportDate,
                RegulatoryApplicability = profileConfirmsTier3Saccos
                    ? "Applicable: Mainland Tier 3 SACCOS"
                    : applicability.Enabled
                        ? "Verified profile: Tier 3 SACCOS not confirmed"
                        : "Unverified: institution profile or current rules",
                RegulatoryDaysPastDue = classification?.DaysPastDue,
                RegulatoryClassification = classification?.Category,
                MinimumProvisionPercent = classification?.MinimumProvisionPercent,
                NonAccrualThresholdReached = classification?.NonAccrualThresholdReached,
                ScheduledPrincipalOutstandingMinorUnits = principalOutstanding,
                ProvisionAmountMinorUnits = (long?)loan.ProvisionedMinorUnits,
                ProvisionAmountStatus = loan.ProvisionedMinorUnits > 0
                    ? "Posted through an approved maker-checker journal"
                    : string.IsNullOrWhiteSpace(loan.LoanProvisioning)
                        ? "No provisioning rule is selected on this product"
                        : "No provision journal has been posted",
                InterestSuspenseActionStatus = classification?.NonAccrualThresholdReached == true
                    ? "90-day threshold reached; use the maker-checker Loan Interest Suspense workflow"
                    : classification is null ? "Unavailable until applicability and a schedule are verified"
                    : "90-day rule not reached",
                WriteOffAgeConditionReached = classification?.WriteOffAgeConditionReached,
                WriteOffActionStatus = loan.Status == "WRITTEN_OFF"
                    ? "Written off"
                    : classification?.WriteOffAgeConditionReached == true
                    ? "Age condition reached; verify approved rule and provision mapping, then use Loan Write Off workflow"
                    : classification is null ? "Unavailable until applicability and a schedule are verified"
                    : "Age condition not reached; other policy grounds are not evaluated",
                RecoveryActionStatus = !profileConfirmsTier3Saccos
                    ? "Unavailable until the applicable regime is verified"
                    : loan.Status == "WRITTEN_OFF"
                        ? "Record evidence of written notice; recoveries can post after the 14-day notice period"
                        : "A written recovery notice and 14-day notice period are required before recovery posting"
            };
        }).ToList();
        return Results.Ok(rows);
    }
    catch (InvalidOperationException exception)
    {
        return Results.Conflict(new { message = exception.Message });
    }
}).RequireAuthorization();

app.MapGet("/api/access/loan-accounts/{id:guid}", async (HttpContext context, Guid id, [FromServices] LoanAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var item = await service.GetByIdAsync(scope.InstitutionId, id, cancellationToken);
    if (item is null || (!scope.InstitutionWide &&
        (item.BranchId is not { } branchId || !scope.BranchIds.Contains(branchId))))
        return Results.NotFound();
    return Results.Ok(item);
}).RequireAuthorization();

app.MapGet("/api/access/loan-accounts/{id:guid}/schedule", async (HttpContext context, Guid id, [FromServices] LoanAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var loan = await service.GetByIdAsync(scope.InstitutionId, id, cancellationToken);
    if (loan is null || (!scope.InstitutionWide &&
        (loan.BranchId is not { } branchId || !scope.BranchIds.Contains(branchId))))
        return Results.NotFound();
    return Results.Ok(await service.GetScheduleAsync(scope.InstitutionId, id, cancellationToken));
}).RequireAuthorization();
app.MapGet("/api/access/loan-accounts/{id:guid}/schedule/revisions", async (HttpContext context, Guid id, [FromServices] LoanAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var loan = await service.GetByIdAsync(scope.InstitutionId, id, cancellationToken);
    if (loan is null || (!scope.InstitutionWide &&
        (loan.BranchId is not { } branchId || !scope.BranchIds.Contains(branchId))))
        return Results.NotFound();
    return Results.Ok(await service.GetScheduleRevisionsAsync(scope.InstitutionId, id, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/access/loan-accounts/{id:guid}/schedule/revisions", async (HttpContext context, Guid id, [FromBody] ScheduleRevisionRequest request, [FromServices] LoanAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var revision = await service.CreateScheduleRevisionAsync(user.InstitutionId, id, request.Reason ?? "Manual revision", user.Id, cancellationToken);
        return Results.Created($"/api/access/loan-accounts/{id}/schedule/revisions/{revision.Id}", revision);
    }
    catch (InvalidOperationException ex)
    {
        return Results.BadRequest(new { message = ex.Message });
    }
}).RequireAuthorization();

app.MapGet("/api/access/loan-accounts/{id:guid}/disbursements", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var loan = await db.LoanAccounts.AsNoTracking()
        .SingleOrDefaultAsync(item => item.Id == id && item.InstitutionId == scope.InstitutionId, cancellationToken);
    if (loan is null || !scope.Allows(loan.BranchId)) return Results.NotFound();
    var items = await db.LoanDisbursementDetails.AsNoTracking()
        .Where(d => d.InstitutionId == scope.InstitutionId && d.LoanAccountId == id)
        .OrderBy(d => d.ExpectedDisbursementDate).ThenBy(d => d.CreatedAt)
        .ToListAsync(cancellationToken);
    return Results.Ok(items);
}).RequireAuthorization();

app.MapPost("/api/access/loan-accounts/{id:guid}/disbursements", async (HttpContext context, Guid id, [FromBody] LoanDisbursementDetail input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var loan = await db.LoanAccounts.FirstOrDefaultAsync(l => l.Id == id && l.InstitutionId == scope.InstitutionId, cancellationToken);
    if (loan is null || !scope.Allows(loan.BranchId)) return Results.NotFound();
    if (!loan.EnableMultipleDisbursements)
        return Results.Conflict(new { message = "This loan product does not allow tranche planning." });
    if (loan.Status is not ("NEW" or "APPROVED" or "ACTIVE" or "DELINQUENT"))
        return Results.Conflict(new { message = "Only an open loan can have a planned tranche." });
    if (input.ExpectedDisbursementDate == default || input.PrincipalMinorUnits <= 0 || input.ManagementFeeMinorUnits != 0)
        return Results.BadRequest(new { message = "A planned tranche needs a valid expected date and positive principal; fees are calculated when a transaction is posted." });
    if (!string.Equals(input.Status, "Pending", StringComparison.OrdinalIgnoreCase) || input.ActualDisbursementDate is not null)
        return Results.BadRequest(new { message = "Tranche records are planning-only. Actual disbursement must use the maker-checker transaction workflow." });
    var approvedMinor = decimal.ToInt64(decimal.Round(loan.LoanAmount * 100m, 0, MidpointRounding.AwayFromZero));
    var alreadyPlannedMinor = await db.LoanDisbursementDetails.AsNoTracking()
        .Where(item => item.InstitutionId == scope.InstitutionId && item.LoanAccountId == id &&
            item.Status == "Pending")
        .SumAsync(item => item.PrincipalMinorUnits, cancellationToken);
    if (input.PrincipalMinorUnits > approvedMinor - loan.DisbursedPrincipalMinorUnits - alreadyPlannedMinor)
        return Results.BadRequest(new { message = "Planned tranches cannot exceed the approved amount remaining after prior disbursements and pending plans." });
    input.Id = Guid.NewGuid();
    input.InstitutionId = scope.InstitutionId;
    input.LoanAccountId = id;
    input.CreatedAt = DateTimeOffset.UtcNow;
    input.ActualDisbursementDate = null;
    input.Status = "Pending";
    db.LoanDisbursementDetails.Add(input);
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created($"/api/access/loan-accounts/{id}/disbursements/{input.Id}", input);
}).RequireAuthorization();
app.MapGet("/api/access/loan-accounts/{id:guid}/officer-assignments", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var items = await db.LoanOfficerAssignmentHistories.AsNoTracking()
        .Where(h => h.InstitutionId == user.InstitutionId && h.LoanAccountId == id)
        .OrderByDescending(h => h.StartDate)
        .ToListAsync(cancellationToken);
    return Results.Ok(items);
}).RequireAuthorization();

app.MapPost("/api/access/loan-accounts/{id:guid}/officer-assignments", async (HttpContext context, Guid id, [FromBody] OfficerAssignmentRequest request, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var loan = await db.LoanAccounts.FirstOrDefaultAsync(l => l.Id == id && l.InstitutionId == user.InstitutionId, cancellationToken);
    if (loan is null) return Results.NotFound();
    var history = new LoanOfficerAssignmentHistory
    {
        Id = Guid.NewGuid(),
        InstitutionId = user.InstitutionId,
        LoanAccountId = id,
        LoanOfficerId = request.LoanOfficerId,
        LoanOfficerName = request.LoanOfficerName ?? "",
        StartDate = DateTimeOffset.UtcNow,
        AssignedByUserId = user.Id,
        CreatedAt = DateTimeOffset.UtcNow,
    };
    db.LoanOfficerAssignmentHistories.Add(history);
    loan.LoanOfficerId = request.LoanOfficerId ?? Guid.Empty;
    loan.LoanOfficerName = request.LoanOfficerName ?? loan.LoanOfficerName;
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created($"/api/access/loan-accounts/{id}/officer-assignments/{history.Id}", history);
}).RequireAuthorization();

app.MapGet("/api/access/loan-accounts/{id:guid}/collaterals", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var items = await db.LoanCollaterals.AsNoTracking()
        .Where(c => c.InstitutionId == user.InstitutionId && c.LoanAccountId == id)
        .ToListAsync(cancellationToken);
    return Results.Ok(items);
}).RequireAuthorization();

app.MapPost("/api/access/loan-accounts/{id:guid}/collaterals", async (HttpContext context, Guid id, [FromBody] LoanCollateral input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var loan = await db.LoanAccounts.FirstOrDefaultAsync(l => l.Id == id && l.InstitutionId == user.InstitutionId, cancellationToken);
    if (loan is null) return Results.NotFound();
    input.Id = Guid.NewGuid();
    input.InstitutionId = user.InstitutionId;
    input.LoanAccountId = id;
    input.CreatedAt = DateTimeOffset.UtcNow;
    db.LoanCollaterals.Add(input);
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created($"/api/access/loan-accounts/{id}/collaterals/{input.Id}", input);
}).RequireAuthorization();

app.MapPut("/api/access/loan-accounts/{id:guid}/collaterals/{collateralId:guid}/valuation", async (HttpContext context, Guid id, Guid collateralId, [FromBody] LoanCollateral input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var c = await db.LoanCollaterals.FirstOrDefaultAsync(x => x.Id == collateralId && x.InstitutionId == user.InstitutionId && x.LoanAccountId == id, cancellationToken);
    if (c is null) return Results.NotFound();
    if (input.CurrentValuation < 0) return Results.BadRequest(new { error = "Valuation cannot be negative." });
    c.CurrentValuation = input.CurrentValuation;
    c.Comment = string.IsNullOrWhiteSpace(input.Comment) ? c.Comment : input.Comment;
    await db.SaveChangesAsync(cancellationToken);
    return Results.Ok(c);
}).RequireAuthorization();

app.MapPut("/api/access/loan-accounts/{id:guid}/collaterals/{collateralId:guid}/release", async (HttpContext context, Guid id, Guid collateralId, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var c = await db.LoanCollaterals.FirstOrDefaultAsync(x => x.Id == collateralId && x.InstitutionId == user.InstitutionId && x.LoanAccountId == id, cancellationToken);
    if (c is null) return Results.NotFound();
    c.IsReleased = true;
    c.ReleasedAt = DateTimeOffset.UtcNow;
    await db.SaveChangesAsync(cancellationToken);
    return Results.Ok(c);
}).RequireAuthorization();

app.MapDelete("/api/access/loan-accounts/{id:guid}/collaterals/{collateralId:guid}", async (HttpContext context, Guid id, Guid collateralId, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var c = await db.LoanCollaterals.FirstOrDefaultAsync(x => x.Id == collateralId && x.InstitutionId == user.InstitutionId && x.LoanAccountId == id, cancellationToken);
    if (c is null) return Results.NotFound();
    db.LoanCollaterals.Remove(c);
    await db.SaveChangesAsync(cancellationToken);
    return Results.NoContent();
}).RequireAuthorization();


app.MapGet("/api/access/loan-accounts/{id:guid}/recovery-notices", async (
    HttpContext context, Guid id, [FromServices] EnterpriseDbContext db,
    [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants,
    CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var loan = await db.LoanAccounts.AsNoTracking().SingleOrDefaultAsync(item =>
        item.Id == id && item.InstitutionId == scope.InstitutionId, cancellationToken);
    if (loan is null || !scope.Allows(loan.BranchId)) return Results.NotFound();
    var notices = await db.LoanRecoveryNotices.AsNoTracking()
        .Where(item => item.InstitutionId == scope.InstitutionId && item.LoanAccountId == id)
        .OrderByDescending(item => item.IssuedOn).ThenByDescending(item => item.CreatedAt)
        .ToListAsync(cancellationToken);
    return Results.Ok(notices);
}).RequireAuthorization();

app.MapPost("/api/access/loan-accounts/{id:guid}/recovery-notices", async (
    HttpContext context, Guid id, [FromBody] LoanRecoveryNoticeInput input,
    [FromServices] EnterpriseDbContext db, [FromServices] UserManager<StaffUser> users,
    [FromServices] RoleGrantReader grants, [FromServices] TimeProvider clock,
    CancellationToken cancellationToken) =>
{
    var actor = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (actor is null) return Results.Forbid();
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var loan = await db.LoanAccounts.SingleOrDefaultAsync(item =>
        item.Id == id && item.InstitutionId == actor.InstitutionId, cancellationToken);
    if (loan is null || !scope.Allows(loan.BranchId)) return Results.NotFound();
    if (loan.Status is not ("DELINQUENT" or "WRITTEN_OFF"))
        return Results.Conflict(new { message = "A recovery notice can be recorded only for a delinquent or written-off loan." });
    var today = LoanDelinquencyService.EastAfricaToday(clock.GetUtcNow());
    if (input.IssuedOn > today || input.IssuedOn < DateOnly.FromDateTime(loan.CreatedAt.UtcDateTime))
        return Results.BadRequest(new { message = "Notice date must be between the loan record date and today." });
    var method = input.DeliveryMethod?.Trim().ToUpperInvariant();
    if (method is not ("LETTER" or "EMAIL" or "SMS") || string.IsNullOrWhiteSpace(input.EvidenceReference) || input.EvidenceReference.Trim().Length > 256)
        return Results.BadRequest(new { message = "Select a supported written-notice delivery method and enter its evidence reference." });
    var notice = new LoanRecoveryNotice
    {
        Id = Guid.NewGuid(),
        InstitutionId = actor.InstitutionId,
        LoanAccountId = loan.Id,
        IssuedOn = input.IssuedOn,
        EarliestRecoveryOn = input.IssuedOn.AddDays(14),
        DeliveryMethod = method,
        EvidenceReference = input.EvidenceReference.Trim(),
        IssuedByUserId = actor.Id,
        CreatedAt = clock.GetUtcNow()
    };
    db.LoanRecoveryNotices.Add(notice);
    db.AuditEvents.Add(AuditEvent.Record(actor.InstitutionId, actor.Id, "loan-recovery-notice-recorded",
        "success", "loan-recovery-service", clock.GetUtcNow(), "LoanRecoveryNotice", notice.Id.ToString(), loan.AccountNumber));
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created($"/api/access/loan-accounts/{id}/recovery-notices/{notice.Id}", notice);
}).RequireAuthorization();

app.MapGet("/api/access/loan-accounts/{id:guid}/guarantors", async (HttpContext context, Guid id, GuarantorExposureService service, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var guarantors = await service.ListForLoanAsync(user.InstitutionId, id, cancellationToken);
    var clientIds = guarantors.Select(g => g.GuarantorClientId).Distinct().ToList();
    var clients = await db.Clients.AsNoTracking()
        .Where(c => c.InstitutionId == user.InstitutionId && clientIds.Contains(c.Id))
        .ToDictionaryAsync(c => c.Id, c => c.FullName, cancellationToken);
    var enriched = guarantors.Select(g => new
    {
        g.Id,
        g.InstitutionId,
        g.LoanAccountId,
        g.GuarantorClientId,
        guarantorName = clients.TryGetValue(g.GuarantorClientId, out var name) ? name : g.GuarantorClientId.ToString(),
        g.GuaranteedAmountMinorUnits,
        g.CreatedAt
    });
    return Results.Ok(enriched);
}).RequireAuthorization();

app.MapPost("/api/access/loan-accounts/{id:guid}/guarantors", async (HttpContext context, Guid id, Guid guarantorClientId, long amountMinorUnits, GuarantorExposureService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var g = await service.AddAsync(user.InstitutionId, id, guarantorClientId, amountMinorUnits, cancellationToken);
        return Results.Created($"/api/access/loan-accounts/{id}/guarantors/{g.Id}", g);
    }
    catch (InvalidOperationException ex)
    {
        return Results.BadRequest(new { message = ex.Message });
    }
}).RequireAuthorization();
app.MapPut("/api/access/loan-accounts/{id:guid}/guarantors/{guarantorId:guid}", async (HttpContext context, Guid id, Guid guarantorId, [FromBody] GuarantorAmendRequest request, GuarantorExposureService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var g = await service.AmendAsync(user.InstitutionId, id, guarantorId, request.AmountMinorUnits, cancellationToken);
        return Results.Ok(g);
    }
    catch (InvalidOperationException ex)
    {
        return Results.BadRequest(new { message = ex.Message });
    }
}).RequireAuthorization();

app.MapDelete("/api/access/loan-accounts/{id:guid}/guarantors/{guarantorId:guid}", async (HttpContext context, Guid id, Guid guarantorId, GuarantorExposureService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        await service.ReleaseAsync(user.InstitutionId, id, guarantorId, cancellationToken);
        return Results.NoContent();
    }
    catch (InvalidOperationException ex)
    {
        return Results.BadRequest(new { message = ex.Message });
    }
}).RequireAuthorization();
app.MapGet("/api/access/loan-accounts/{id:guid}/standing-instructions", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var loan = await db.LoanAccounts.AsNoTracking().SingleOrDefaultAsync(
        item => item.Id == id && item.InstitutionId == scope.InstitutionId, cancellationToken);
    if (loan is null || !scope.Allows(loan.BranchId)) return Results.NotFound();
    var items = await db.StandingInstructions.AsNoTracking()
        .Where(s => s.InstitutionId == scope.InstitutionId && s.LoanAccountId == id)
        .ToListAsync(cancellationToken);
    return Results.Ok(items);
}).RequireAuthorization();

app.MapPost("/api/access/loan-accounts/{id:guid}/standing-instructions", async (HttpContext context, Guid id, [FromBody] StandingInstruction input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CoaContractService coaContracts, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var loan = await db.LoanAccounts.AsNoTracking().SingleOrDefaultAsync(item =>
        item.Id == id && item.InstitutionId == user.InstitutionId, cancellationToken);
    if (loan is null || loan.BranchId is not { } branchId) return Results.NotFound();
    var loanEditGrants = await grants.GetGrantsAsync(user.Id, "loans.edit", cancellationToken);
    if (!BranchAccess.IsAllowed(loanEditGrants, user.InstitutionId, branchId, "loans.edit"))
        return Results.NotFound();
    if (loan.Status is not ("ACTIVE" or "DELINQUENT" or "DISBURSED"))
        return Results.Conflict(new { message = "Standing instructions require an open disbursed loan." });
    var transactionGrants = await grants.GetGrantsAsync(user.Id, "transactions.create", cancellationToken);
    if (!BranchAccess.IsAllowed(transactionGrants, user.InstitutionId, branchId, "transactions.create"))
        return Results.Forbid();
    var savings = await db.SavingsAccounts.AsNoTracking().SingleOrDefaultAsync(item =>
        item.Id == input.SourceSavingsAccountId && item.InstitutionId == user.InstitutionId, cancellationToken);
    if (savings is null || savings.ClientId != loan.ClientId || savings.Status != "Active")
        return Results.BadRequest(new { message = "Choose an active savings account owned by the borrower." });
    var eligiblePrincipalLedgers = await coaContracts.ListEligibleLedgersAsync(
        user.InstitutionId, "REPAYMENT", "Principal", cancellationToken);
    if (!eligiblePrincipalLedgers.Any(item => item.Id == input.PrincipalLedgerId))
        return Results.BadRequest(new { message = "Choose an active principal ledger allowed by the approved repayment contract." });

    var repaymentChargeLedgerIds = await db.LoanAccountCharges.AsNoTracking()
        .Where(item => item.LoanAccountId == id &&
            item.PaymentMode == "Payment Upon Loan Repayment")
        .Select(item => item.IncomeLedgerId)
        .Distinct()
        .ToListAsync(cancellationToken);
    if (repaymentChargeLedgerIds.Count > 1)
        return Results.BadRequest(new { message = "Repayment charges must use one approved income ledger before a standing instruction can be created." });
    if (repaymentChargeLedgerIds.Count == 1)
    {
        var eligibleChargeLedgers = await coaContracts.ListEligibleLedgersAsync(
            user.InstitutionId, "REPAYMENT", "Charges", cancellationToken);
        if (input.ChargeIncomeLedgerId != repaymentChargeLedgerIds[0] ||
            !eligibleChargeLedgers.Any(item => item.Id == input.ChargeIncomeLedgerId))
            return Results.BadRequest(new { message = "Select the approved repayment-charge ledger configured on this loan." });
    }
    else if (input.ChargeIncomeLedgerId is Guid chargeLedgerId)
    {
        var eligibleChargeLedgers = await coaContracts.ListEligibleLedgersAsync(
            user.InstitutionId, "REPAYMENT", "Charges", cancellationToken);
        if (!eligibleChargeLedgers.Any(item => item.Id == chargeLedgerId))
            return Results.BadRequest(new { message = "Choose an active charge ledger allowed by the approved repayment contract." });
    }
    if (input.AmountMinorUnits <= 0 || input.Interval is < 1 or > 365 ||
        input.NextExecutionDate == default || string.IsNullOrWhiteSpace(input.ConsentReference) || input.ConsentReference.Trim().Length > 256)
        return Results.BadRequest(new { message = "Amount, schedule, and consent reference are required." });
    if (string.IsNullOrWhiteSpace(input.Frequency) || input.Frequency.Trim().ToLowerInvariant() is not ("daily" or "day" or "weekly" or "week" or "monthly" or "month"))
        return Results.BadRequest(new { message = "Choose a supported daily, weekly, or monthly frequency." });
    input.Id = Guid.NewGuid();
    input.InstitutionId = user.InstitutionId;
    input.LoanAccountId = id;
    input.BranchId = branchId;
    input.CreatedByUserId = user.Id;
    input.CreatedAt = DateTimeOffset.UtcNow;
    input.Status = "Active";
    input.ExecutionCount = 0;
    input.LastExecutedAt = null;
    input.LastTransactionId = null;
    input.LastExecutionIdempotencyKey = "";
    input.Rule = "Scheduled loan repayment";
    input.SourceAccount = savings.AccountNumber;
    input.SourceProduct = await db.SavingsProducts.AsNoTracking().Where(item => item.Id == savings.ProductId && item.InstitutionId == user.InstitutionId).Select(item => item.Name).SingleOrDefaultAsync(cancellationToken) ?? "";
    db.StandingInstructions.Add(input);
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created($"/api/access/loan-accounts/{id}/standing-instructions/{input.Id}", input);
}).RequireAuthorization();

app.MapDelete("/api/access/loan-accounts/{id:guid}/standing-instructions/{siId:guid}", async (HttpContext context, Guid id, Guid siId, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var loan = await db.LoanAccounts.AsNoTracking().SingleOrDefaultAsync(
        item => item.Id == id && item.InstitutionId == scope.InstitutionId, cancellationToken);
    if (loan is null || !scope.Allows(loan.BranchId)) return Results.NotFound();
    var si = await db.StandingInstructions.FirstOrDefaultAsync(s =>
        s.Id == siId && s.InstitutionId == scope.InstitutionId && s.LoanAccountId == id, cancellationToken);
    if (si is null) return Results.NotFound();
    if (si.LastTransactionId is { } pendingTransactionId &&
        await db.FinancialTransactions.AsNoTracking().AnyAsync(item =>
            item.Id == pendingTransactionId && item.InstitutionId == scope.InstitutionId &&
            (item.Status == TransactionStatus.Draft || item.Status == TransactionStatus.PendingApproval), cancellationToken))
        return Results.Conflict(new { message = "A standing instruction with an unreviewed repayment cannot be removed." });
    db.StandingInstructions.Remove(si);
    await db.SaveChangesAsync(cancellationToken);
    return Results.NoContent();
}).RequireAuthorization();
app.MapPost("/api/access/loan-accounts/{id:guid}/standing-instructions/execute", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, StandingInstructionExecutionService service, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var loan = await db.LoanAccounts.AsNoTracking().SingleOrDefaultAsync(
        item => item.Id == id && item.InstitutionId == scope.InstitutionId, cancellationToken);
    if (loan is null || !scope.Allows(loan.BranchId)) return Results.NotFound();
    var count = await service.ExecuteForLoanAsync(scope.InstitutionId, id, cancellationToken);
    return Results.Ok(new { submitted = count });
}).RequireAuthorization();


app.MapPost("/api/access/loan-accounts/{id:guid}/status", async (HttpContext context, Guid id, [FromBody] LoanStatusTransitionRequest request, [FromServices] LoanAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var (account, error) = await service.TransitionStatusAsync(user.InstitutionId, id, request.Status, user.Id, cancellationToken);
    if (error is not null) return Results.BadRequest(new { message = error });
    if (account is null) return Results.NotFound();
    return Results.Ok(account);
}).RequireAuthorization();

app.MapPost("/api/access/loan-accounts/{id:guid}/recalculate-interest", async (HttpContext context, Guid id, DateOnly asOfDate, [FromServices] LoanInterestRecalculationService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var accrued = await service.RecalculateAsync(user.InstitutionId, id, asOfDate, cancellationToken);
        return Results.Ok(new { accruedMinorUnits = accrued });
    }
    catch (InvalidOperationException ex)
    {
        return Results.BadRequest(new { message = ex.Message });
    }
}).RequireAuthorization();
app.MapGet("/api/access/loan-accounts/{id:guid}/audit-events", async (HttpContext context, Guid id, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var events = await db.AuditEvents.AsNoTracking()
        .Where(a => a.InstitutionId == user.InstitutionId && a.EntityId == id.ToString())
        .OrderByDescending(a => a.OccurredAt)
        .Take(100)
        .ToListAsync(cancellationToken);
    var userIds = events.Select(e => e.TargetUserId).Distinct().ToList();
    var userNames = await db.Users.AsNoTracking()
        .Where(u => userIds.Contains(u.Id))
        .ToDictionaryAsync(u => u.Id, u => u.FullName ?? u.Email ?? u.UserName ?? u.Id.ToString(), cancellationToken);
    var result = events.Select(e => new
    {
        e.Id,
        e.InstitutionId,
        e.TargetUserId,
        ActorName = userNames.TryGetValue(e.TargetUserId, out var name) ? name : e.TargetUserId.ToString(),
        e.DatabaseOperator,
        e.Action,
        e.Outcome,
        e.OccurredAt,
        e.EntityType,
        e.EntityId,
        e.CorrelationId
    });
    return Results.Ok(result);
}).RequireAuthorization();

app.MapPost("/api/settings/users/{id:guid}/resend-invitation", async (HttpContext context, Guid id, [FromServices] UserInvitationService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, [FromServices] IConfiguration configuration, CancellationToken cancellationToken) =>
{
    var user = await ResolveInstitutionAdminAsync(context, users, grants, "settings.user.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var emailSettings = EmailRuntimeConfiguration.Inspect(configuration).Settings.Take(5).ToArray();
    if (emailSettings.Length != 5 || emailSettings.Any(setting => !setting.Valid))
    {
        return Results.Problem("Invitation email is not configured. Check the mail delivery settings and try again.",
            statusCode: StatusCodes.Status503ServiceUnavailable);
    }
    try
    {
        await service.ResendAsync(user.InstitutionId, id, cancellationToken);
        return Results.NoContent();
    }
    catch (KeyNotFoundException error)
    {
        return Results.NotFound(new { error = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.Conflict(new { error = error.Message });
    }
    catch (InvitationEmailDeliveryException)
    {
        return Results.Problem("Invitation email was not accepted by the mail server. Check the mail settings and try again.",
            statusCode: StatusCodes.Status502BadGateway);
    }
}).RequireAuthorization();

app.MapPost("/api/access/loan-accounts/{id:guid}/charges", async (HttpContext context, Guid id, [FromBody] LoanAccountCharge input, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var loan = await db.LoanAccounts.FirstOrDefaultAsync(l => l.Id == id && l.InstitutionId == user.InstitutionId, cancellationToken);
    if (loan is null) return Results.NotFound();
    input.Id = Guid.NewGuid();
    input.Status = "ASSESSED";
    if (input.DueDate is null)
    {
        if (input.PaymentMode.Contains("Disbursement", StringComparison.OrdinalIgnoreCase))
            input.DueDate = loan.InstallmentStartDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        else
        {
            var firstUnpaid = await db.LoanScheduleInstallments
                .Where(i => i.LoanAccountId == id && i.InstitutionId == user.InstitutionId && i.PrincipalPaidMinorUnits < i.PrincipalDueMinorUnits)
                .OrderBy(i => i.DueDate)
                .FirstOrDefaultAsync(cancellationToken);
            input.DueDate = firstUnpaid?.DueDate ?? loan.InstallmentStartDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
        }
    }
    loan.Charges.Add(input);
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created($"/api/access/loan-accounts/{id}/charges/{input.Id}", input);
}).RequireAuthorization();

app.MapPost("/api/access/loan-accounts/{id:guid}/charges/{chargeId:guid}/waive", async (HttpContext context, Guid id, Guid chargeId, [FromBody] LoanChargeWaiveRequest request, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    if (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Trim().Length > 512)
        return Results.BadRequest(new { message = "Enter a waiver reason of no more than 512 characters." });
    var loan = await db.LoanAccounts.Include(item => item.Charges)
        .FirstOrDefaultAsync(item => item.Id == id && item.InstitutionId == scope.InstitutionId, cancellationToken);
    if (loan is null) return Results.NotFound();
    if (!scope.Allows(loan.BranchId)) return Results.Forbid();
    var charge = loan.Charges.SingleOrDefault(item => item.Id == chargeId);
    if (charge is null) return Results.NotFound();
    if (charge.Status != "ASSESSED" || charge.AmountPaid != 0)
        return Results.Conflict(new { message = "Only an unpaid assessed charge can be sent for waiver." });
    if (string.Equals(charge.PaymentMode, "Payment Upon Loan Repayment", StringComparison.OrdinalIgnoreCase))
        return Results.Conflict(new { message = "Repayment schedule charges must be adjusted through the schedule workflow." });

    charge.Status = "WAIVER_PENDING";
    charge.WaiverMakerUserId = scope.UserId;
    charge.WaiverCheckerUserId = null;
    charge.WaiverReason = request.Reason.Trim();
    charge.WaiverRequestedAt = DateTimeOffset.UtcNow;
    db.AuditEvents.Add(AuditEvent.Record(scope.InstitutionId, scope.UserId, "loan-charge-waiver-requested", "success",
        "loan-charge-workflow", DateTimeOffset.UtcNow, "LoanAccountCharge", charge.Id.ToString(), request.Reason.Trim()));
    await db.SaveChangesAsync(cancellationToken);
    return Results.Accepted($"/api/access/loan-accounts/{id}/charges/{chargeId}", charge);
}).RequireAuthorization().RequireRateLimiting("financial");

app.MapPost("/api/access/loan-accounts/{id:guid}/charges/{chargeId:guid}/waiver-review", async (HttpContext context, Guid id, Guid chargeId, [FromBody] LoanChargeWaiverReviewRequest request, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.approve", cancellationToken);
    if (scope is null) return Results.Forbid();
    if (!request.Approve && (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Trim().Length > 512))
        return Results.BadRequest(new { message = "A rejection reason of no more than 512 characters is required." });
    var loan = await db.LoanAccounts.Include(item => item.Charges)
        .FirstOrDefaultAsync(item => item.Id == id && item.InstitutionId == scope.InstitutionId, cancellationToken);
    if (loan is null) return Results.NotFound();
    if (!scope.Allows(loan.BranchId)) return Results.Forbid();
    var charge = loan.Charges.SingleOrDefault(item => item.Id == chargeId);
    if (charge is null) return Results.NotFound();
    if (charge.Status != "WAIVER_PENDING" || charge.WaiverMakerUserId is not { } makerId)
        return Results.Conflict(new { message = "This charge has no pending waiver decision." });
    if (makerId == scope.UserId) return Results.Forbid();

    charge.Status = request.Approve ? "WAIVED" : "ASSESSED";
    charge.WaiverCheckerUserId = scope.UserId;
    db.AuditEvents.Add(AuditEvent.Record(scope.InstitutionId, scope.UserId,
        request.Approve ? "loan-charge-waiver-approved" : "loan-charge-waiver-rejected", "success",
        "loan-charge-workflow", DateTimeOffset.UtcNow, "LoanAccountCharge", charge.Id.ToString(),
        request.Approve ? charge.WaiverReason : request.Reason?.Trim()));
    await db.SaveChangesAsync(cancellationToken);
    return Results.Ok(charge);
}).RequireAuthorization().RequireRateLimiting("financial");

app.MapPost("/api/access/loan-accounts/{id:guid}/charges/{chargeId:guid}/pay", async (HttpContext context, Guid id, Guid chargeId, [FromBody] LoanChargePayRequest request, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var editUser = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.Create, cancellationToken);
    if (editUser is null || scope is null || editUser.Id != scope.UserId) return Results.Forbid();
    var loan = await db.LoanAccounts.Include(item => item.Charges)
        .FirstOrDefaultAsync(item => item.Id == id && item.InstitutionId == scope.InstitutionId, cancellationToken);
    if (loan is null) return Results.NotFound();
    if (!scope.Allows(loan.BranchId)) return Results.Forbid();
    var charge = loan.Charges.SingleOrDefault(item => item.Id == chargeId);
    if (charge is null) return Results.NotFound();
    if (charge.Status != "ASSESSED" || charge.AmountPaid != 0)
        return Results.Conflict(new { message = "Only an unpaid assessed charge can be paid." });
    if (string.Equals(charge.PaymentMode, "Payment Upon Loan Repayment", StringComparison.OrdinalIgnoreCase))
        return Results.Conflict(new { message = "Repayment schedule charges are collected through loan repayments." });
    if (charge.IncomeLedgerId is not { } incomeLedgerId)
        return Results.Conflict(new { message = "Assign an income ledger to this charge before collecting it." });
    var teller = await db.TellerInfos.AsNoTracking().SingleOrDefaultAsync(item =>
        item.UserId == scope.UserId && item.InstitutionId == scope.InstitutionId, cancellationToken);
    if (teller is null || teller.GeneralLedgerId == Guid.Empty || teller.BranchId != loan.BranchId ||
        !scope.Allows(teller.BranchId))
        return Results.Conflict(new { message = "Assign this user a teller cash ledger in the loan branch before collecting the charge." });
    if (teller.GeneralLedgerId == incomeLedgerId)
        return Results.Conflict(new { message = "The teller cash ledger and charge income ledger must be different." });

    long amountMinorUnits;
    try
    {
        var baseMinorUnits = decimal.ToInt64(decimal.Round(loan.LoanAmount * 100m, 0, MidpointRounding.AwayFromZero));
        var exact = charge.ChargeFeeType.Trim().Equals("Percentage", StringComparison.OrdinalIgnoreCase)
            ? baseMinorUnits * charge.Value / 100m
            : charge.Value * 100m;
        amountMinorUnits = decimal.ToInt64(decimal.Round(exact, 0, MidpointRounding.AwayFromZero));
    }
    catch (OverflowException) { return Results.BadRequest(new { message = "The charge amount is outside the supported range." }); }
    if (amountMinorUnits <= 0 || charge.Value <= 0)
        return Results.BadRequest(new { message = "The configured charge must produce a positive amount." });
    var idempotencyKey = string.IsNullOrWhiteSpace(request.IdempotencyKey)
        ? Guid.NewGuid().ToString("N") : request.IdempotencyKey.Trim();
    if (idempotencyKey.Length > 80) return Results.BadRequest(new { message = "The payment request key is too long." });
    var sourceReference = $"loan-charge-payment:{id:D}:{chargeId:D}:{idempotencyKey}";
    var transactionRequest = new CreateTransactionRequest("Loan Charge Payment", "Loan charge", amountMinorUnits,
        "TZS", 0, 0, loan.AccountNumber, $"Payment for {charge.ChargeName}", DateOnly.FromDateTime(DateTime.UtcNow).ToString("yyyy-MM-dd"),
        sourceReference, idempotencyKey,
        [new PostingLineInput(teller.GeneralLedgerId, amountMinorUnits, 0, "Cash"),
         new PostingLineInput(incomeLedgerId, 0, amountMinorUnits, "Charges")], Channel: "Teller");
    await using var databaseTransaction = db.Database.IsRelational()
        ? await db.Database.BeginTransactionAsync(cancellationToken) : null;
    var created = await posting.CreateAsync(scope, teller.BranchId, transactionRequest, cancellationToken);
    if (created.Transaction is null)
    {
        if (databaseTransaction is not null) await databaseTransaction.RollbackAsync(cancellationToken);
        db.ChangeTracker.Clear();
        return Results.Json(new { message = created.Error }, statusCode: created.StatusCode);
    }
    var submitted = created.Transaction.Status == TransactionStatus.PendingApproval
        ? created : await posting.SubmitAsync(scope, created.Transaction.Id, cancellationToken);
    if (submitted.Transaction is null)
    {
        if (databaseTransaction is not null) await databaseTransaction.RollbackAsync(cancellationToken);
        db.ChangeTracker.Clear();
        return Results.Json(new { message = submitted.Error }, statusCode: submitted.StatusCode);
    }
    charge.Status = "PAYMENT_PENDING";
    charge.PaymentTransactionId = submitted.Transaction.Id;
    await db.SaveChangesAsync(cancellationToken);
    if (databaseTransaction is not null) await databaseTransaction.CommitAsync(cancellationToken);
    return Results.Accepted($"/api/transactions/{submitted.Transaction.Id}", TransactionView.From(submitted.Transaction));
}).RequireAuthorization().RequireRateLimiting("financial");

app.MapPost("/api/access/loan-accounts/{id:guid}/charges/{chargeId:guid}/reverse", async (HttpContext context, Guid id, Guid chargeId, [FromBody] LoanChargeWaiveRequest request, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var editUser = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.Create, cancellationToken);
    if (editUser is null || scope is null || editUser.Id != scope.UserId) return Results.Forbid();
    if (string.IsNullOrWhiteSpace(request.Reason) || request.Reason.Trim().Length > 512)
        return Results.BadRequest(new { message = "Enter a reversal reason of no more than 512 characters." });
    var loan = await db.LoanAccounts.Include(item => item.Charges)
        .FirstOrDefaultAsync(item => item.Id == id && item.InstitutionId == scope.InstitutionId, cancellationToken);
    if (loan is null) return Results.NotFound();
    if (!scope.Allows(loan.BranchId)) return Results.Forbid();
    var charge = loan.Charges.SingleOrDefault(item => item.Id == chargeId);
    if (charge is null) return Results.NotFound();
    if (charge.Status != "PAID" || charge.AmountPaid <= 0)
        return Results.Conflict(new { message = "Only a paid charge can be reversed." });
    if (charge.IncomeLedgerId is not { } incomeLedgerId)
        return Results.Conflict(new { message = "The charge has no mapped income ledger." });
    var teller = await db.TellerInfos.AsNoTracking().SingleOrDefaultAsync(item =>
        item.UserId == scope.UserId && item.InstitutionId == scope.InstitutionId, cancellationToken);
    if (teller is null || teller.GeneralLedgerId == Guid.Empty || teller.BranchId != loan.BranchId ||
        !scope.Allows(teller.BranchId))
        return Results.Conflict(new { message = "Assign this user a teller cash ledger in the loan branch before reversing the charge." });
    long amountMinorUnits;
    try { amountMinorUnits = decimal.ToInt64(decimal.Round(charge.AmountPaid * 100m, 0, MidpointRounding.AwayFromZero)); }
    catch (OverflowException) { return Results.BadRequest(new { message = "The paid charge amount is outside the supported range." }); }
    var idempotencyKey = Guid.NewGuid().ToString("N");
    var sourceReference = $"loan-charge-reversal:{id:D}:{chargeId:D}:{idempotencyKey}";
    var transactionRequest = new CreateTransactionRequest("Loan Charge Reversal", "Loan charge", amountMinorUnits,
        "TZS", 0, 0, loan.AccountNumber, request.Reason.Trim(), DateOnly.FromDateTime(DateTime.UtcNow).ToString("yyyy-MM-dd"),
        sourceReference, idempotencyKey,
        [new PostingLineInput(incomeLedgerId, amountMinorUnits, 0, "Charges"),
         new PostingLineInput(teller.GeneralLedgerId, 0, amountMinorUnits, "Cash")], Channel: "Teller");
    await using var databaseTransaction = db.Database.IsRelational()
        ? await db.Database.BeginTransactionAsync(cancellationToken) : null;
    var created = await posting.CreateAsync(scope, teller.BranchId, transactionRequest, cancellationToken);
    if (created.Transaction is null)
    {
        if (databaseTransaction is not null) await databaseTransaction.RollbackAsync(cancellationToken);
        db.ChangeTracker.Clear();
        return Results.Json(new { message = created.Error }, statusCode: created.StatusCode);
    }
    var submitted = await posting.SubmitAsync(scope, created.Transaction.Id, cancellationToken);
    if (submitted.Transaction is null)
    {
        if (databaseTransaction is not null) await databaseTransaction.RollbackAsync(cancellationToken);
        db.ChangeTracker.Clear();
        return Results.Json(new { message = submitted.Error }, statusCode: submitted.StatusCode);
    }
    charge.Status = "REVERSAL_PENDING";
    charge.ReversalTransactionId = submitted.Transaction.Id;
    await db.SaveChangesAsync(cancellationToken);
    if (databaseTransaction is not null) await databaseTransaction.CommitAsync(cancellationToken);
    return Results.Accepted($"/api/transactions/{submitted.Transaction.Id}", TransactionView.From(submitted.Transaction));
}).RequireAuthorization().RequireRateLimiting("financial");
app.MapGet("/api/reports/guarantor-exposure", async (HttpContext context, GuarantorExposureService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "reports.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.AggregateAsync(user.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/member-churn", async (HttpContext context, DateTimeOffset? from, DateTimeOffset? to, MemberChurnService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "reports.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.GetSummaryAsync(user.InstitutionId, from, to, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/access/loan-accounts", async (HttpContext context, [FromBody] LoanAccount input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.create", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.BadRequest(new
    {
        error = "Loan accounts must be created from an approved loan application so saved product terms are validated and snapshotted."
    });
}).RequireAuthorization();

app.MapPut("/api/access/loan-accounts/{id:guid}", async (HttpContext context, Guid id, [FromBody] LoanAccount input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Conflict(new
    {
        error = "Loan balance and status are controlled by approved loan transactions and servicing workflows."
    });
}).RequireAuthorization();

app.MapDelete("/api/access/loan-accounts/{id:guid}", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.delete", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Conflict(new
    {
        error = "Loan accounts cannot be deleted; correct them through an approved reversal or servicing workflow."
    });
}).RequireAuthorization();
app.MapGet("/api/access/savings-accounts", async (HttpContext context, Guid? clientId, [FromServices] SavingsAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "savings.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var list = await service.ListViewsAsync(user.InstitutionId, clientId, cancellationToken);
    return Results.Ok(list);
}).RequireAuthorization();

app.MapGet("/api/access/savings-accounts/{id:guid}", async (HttpContext context, Guid id, [FromServices] SavingsAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "savings.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var item = await service.GetByIdAsync(user.InstitutionId, id, cancellationToken);
    return item is null ? Results.NotFound() : Results.Ok(item);
}).RequireAuthorization();

app.MapPost("/api/access/savings-accounts", async (HttpContext context, [FromBody] SavingsAccount input, [FromServices] SavingsAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "savings.create", cancellationToken);
    if (user is null) return Results.Forbid();
    input.AccountNumber = "";
    var created = await service.CreateAsync(user.InstitutionId, input, cancellationToken);
    return Results.Created($"/api/access/savings-accounts/{created.Id}", created);
}).RequireAuthorization();

app.MapPut("/api/access/savings-accounts/{id:guid}", async (HttpContext context, Guid id, [FromBody] SavingsAccount input, [FromServices] SavingsAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "savings.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        await service.UpdateAsync(user.InstitutionId, id, input, cancellationToken);
        return Results.NoContent();
    }
    catch (InvalidOperationException error)
    {
        return Results.NotFound(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapDelete("/api/access/savings-accounts/{id:guid}", async (HttpContext context, Guid id, [FromServices] SavingsAccountService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "savings.delete", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        await service.DeleteAsync(user.InstitutionId, id, cancellationToken);
        return Results.NoContent();
    }
    catch (InvalidOperationException error)
    {
        return Results.NotFound(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapGet("/api/access/loan-applications/{id:guid}", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var item = await db.LoanApplications.AsNoTracking()
        .FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == scope.InstitutionId, cancellationToken);
    if (item is null) return Results.NotFound();
    var client = await db.Clients.AsNoTracking()
        .FirstOrDefaultAsync(c => c.Id == item.ClientId && c.InstitutionId == scope.InstitutionId, cancellationToken);
    if (client is null || !scope.Allows(client.BranchId)) return Results.NotFound();
    if (string.IsNullOrWhiteSpace(item.MemberNo)) item.MemberNo = client.MemberNo;
    item.LinkedLoanAccountId = await db.LoanAccounts.AsNoTracking()
        .Where(account => account.InstitutionId == scope.InstitutionId && account.LoanApplicationId == id)
        .Select(account => (Guid?)account.Id).SingleOrDefaultAsync(cancellationToken);
    return Results.Ok(item);
}).RequireAuthorization();

app.MapPost("/api/access/loan-applications", async (HttpContext context, [FromBody] LoanApplication input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.create", cancellationToken);
    if (scope is null) return Results.Forbid();
    var user = await users.FindByIdAsync(scope.UserId.ToString());
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var validationError = await PrepareLoanApplicationSubmissionAsync(db, scope, input, null, cancellationToken);
    if (validationError is not null) return Results.BadRequest(new { message = validationError });

    input.Id = Guid.NewGuid();
    input.InstitutionId = user.InstitutionId;
    input.ApplicationNumber = await new NumberSequenceService(db).NextLoanApplicationNumberAsync(user.InstitutionId, cancellationToken);
    if (string.IsNullOrWhiteSpace(input.MemberNo))
    {
        input.MemberNo = await db.Clients.AsNoTracking()
            .Where(c => c.InstitutionId == user.InstitutionId && c.Id == input.ClientId)
            .Select(c => c.MemberNo)
            .SingleOrDefaultAsync(cancellationToken);
    }
    input.LoanOfficerId = user.Id;
    input.LoanOfficerName = user.FullName ?? user.UserName ?? "";
    input.Status = "Pending";
    input.Stage = "KYC & Documentation";
    input.CreatedAt = DateTimeOffset.UtcNow;
    input.UpdatedAt = input.CreatedAt;
    db.LoanApplications.Add(input);
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created($"/api/access/loan-applications/{input.Id}", input);
}).RequireAuthorization();

app.MapGet("/api/access/loan-applications", async (HttpContext context, Guid? clientId, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    IQueryable<LoanApplication> applicationsQuery = db.LoanApplications.AsNoTracking()
        .Where(application => application.InstitutionId == scope.InstitutionId);
    if (clientId is { } scopedClientId && scopedClientId != Guid.Empty)
        applicationsQuery = applicationsQuery.Where(application => application.ClientId == scopedClientId);
    if (!scope.InstitutionWide)
    {
        var allowedBranches = scope.BranchIds.ToArray();
        applicationsQuery =
            from application in applicationsQuery
            join client in db.Clients.AsNoTracking()
                on new { application.ClientId, application.InstitutionId } equals new { ClientId = client.Id, client.InstitutionId }
            where client.BranchId.HasValue && allowedBranches.Contains(client.BranchId.Value)
            select application;
    }
    var list = await applicationsQuery.OrderByDescending(a => a.CreatedAt).ToListAsync(cancellationToken);
    var applicationIds = list.Select(application => application.Id).ToArray();
    var linkedAccounts = await db.LoanAccounts.AsNoTracking()
        .Where(account => account.InstitutionId == scope.InstitutionId && account.LoanApplicationId != null && applicationIds.Contains(account.LoanApplicationId.Value))
        .Select(account => new { ApplicationId = account.LoanApplicationId!.Value, account.Id })
        .ToDictionaryAsync(account => account.ApplicationId, account => account.Id, cancellationToken);
    foreach (var application in list)
        if (linkedAccounts.TryGetValue(application.Id, out var accountId)) application.LinkedLoanAccountId = accountId;
    return Results.Ok(list);
}).RequireAuthorization();

app.MapPost("/api/access/loan-applications/{id:guid}/create-loan-account", async (HttpContext context, Guid id, LoanAccountService loans, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.create", cancellationToken);
    if (scope is null) return Results.Forbid();
    var user = await users.FindByIdAsync(scope.UserId.ToString());
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var clientId = await db.LoanApplications.AsNoTracking()
        .Where(application => application.Id == id && application.InstitutionId == scope.InstitutionId)
        .Select(application => (Guid?)application.ClientId).SingleOrDefaultAsync(cancellationToken);
    if (clientId is null) return Results.NotFound();
    var clientBranch = await db.Clients.AsNoTracking()
        .Where(client => client.Id == clientId && client.InstitutionId == scope.InstitutionId)
        .Select(client => client.BranchId).SingleOrDefaultAsync(cancellationToken);
    if (!scope.Allows(clientBranch)) return Results.NotFound();
    var (account, error) = await loans.CreateFromApprovedApplicationAsync(scope.InstitutionId, id, user.Id, cancellationToken);
    if (account is null) return Results.BadRequest(new { message = error });
    return Results.Ok(account);
}).RequireAuthorization();
app.MapPut("/api/access/loan-applications/{id:guid}", async (HttpContext context, Guid id, [FromBody] LoanApplication input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var user = await users.FindByIdAsync(scope.UserId.ToString());
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var existing = await db.LoanApplications.FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == user.InstitutionId, cancellationToken);
    if (existing is null) return Results.NotFound();
    var currentClient = await db.Clients.AsNoTracking().FirstOrDefaultAsync(c => c.Id == existing.ClientId && c.InstitutionId == user.InstitutionId, cancellationToken);
    if (currentClient is null || !scope.Allows(currentClient.BranchId)) return Results.NotFound();
    if (!string.Equals(existing.Status, "Pending", StringComparison.OrdinalIgnoreCase) ||
        !string.Equals(existing.Stage, "KYC & Documentation", StringComparison.OrdinalIgnoreCase))
        return Results.Conflict(new { message = "Only applications awaiting initial review can be edited." });
    if (await db.LoanAccounts.AsNoTracking().AnyAsync(account => account.InstitutionId == user.InstitutionId && account.LoanApplicationId == id, cancellationToken))
        return Results.Conflict(new { message = "An application linked to a loan account cannot be edited." });
    var validationError = await PrepareLoanApplicationSubmissionAsync(db, scope, input, id, cancellationToken);
    if (validationError is not null) return Results.BadRequest(new { message = validationError });
    existing.ClientId = input.ClientId;
    existing.MemberName = input.MemberName;
    existing.MemberNo = input.MemberNo;
    existing.ProductId = input.ProductId;
    existing.ProductName = input.ProductName;
    existing.PrincipalAmount = input.PrincipalAmount;
    existing.Tenure = input.Tenure;
    existing.TenurePeriod = input.TenurePeriod;
    existing.InterestRate = input.InterestRate;
    existing.InterestRatePeriod = input.InterestRatePeriod;
    existing.InterestCalculationMethod = input.InterestCalculationMethod;
    existing.GracePeriod = input.GracePeriod;
    existing.InterestOnGrace = input.InterestOnGrace;
    existing.InstallmentStartDate = input.InstallmentStartDate;
    existing.DebtCapacity = input.DebtCapacity;
    existing.InsiderRelationship = input.InsiderRelationship;
    existing.EconomicSector = input.EconomicSector;
    existing.SubEconomicSector = input.SubEconomicSector;
    existing.SubSubEconomicSector = input.SubSubEconomicSector;
    existing.Description = input.Description;
    existing.Purpose = input.Purpose;
    existing.HasGuarantor = input.HasGuarantor;
    existing.HasCollateral = input.HasCollateral;
    existing.DisbursementPreference = input.DisbursementPreference;
    existing.Remarks = input.Remarks;
    existing.NomineeName = input.NomineeName;
    existing.NomineeGender = input.NomineeGender;
    existing.NomineePhone = input.NomineePhone;
    existing.NomineeEmail = input.NomineeEmail;
    existing.NomineeDateOfBirth = input.NomineeDateOfBirth;
    existing.NomineeRelation = input.NomineeRelation;
    existing.NomineeIdNumber = input.NomineeIdNumber;
    existing.NomineePercentage = input.NomineePercentage;
    existing.PaymentDestination = input.PaymentDestination;
    existing.BankName = input.BankName;
    existing.BankAccountName = input.BankAccountName;
    existing.BankAccountNumber = input.BankAccountNumber;
    existing.MnoProvider = input.MnoProvider;
    existing.MnoWalletNumber = input.MnoWalletNumber;
    // Maker identity and review state are server-owned and cannot be changed by the edit form.
    existing.UpdatedAt = DateTimeOffset.UtcNow;
    await db.SaveChangesAsync(cancellationToken);
    return Results.Ok(existing);
}).RequireAuthorization();

app.MapGet("/api/access/loan-applications/{id:guid}/documents", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var app = await db.LoanApplications.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == user.InstitutionId, cancellationToken);
    if (app is null) return Results.NotFound();
    var docs = await db.LoanApplicationDocuments.AsNoTracking()
        .Where(d => d.ApplicationId == id && d.InstitutionId == user.InstitutionId)
        .OrderByDescending(d => d.UploadedAt)
        .Select(d => new { d.Id, d.DocumentType, d.FileName, d.Comments, d.ContentType, d.UploadedAt, d.Version, d.Sha256 })
        .ToListAsync(cancellationToken);
    return Results.Ok(docs);
}).RequireAuthorization();

app.MapPost("/api/access/loan-applications/{id:guid}/documents", async (HttpContext context, Guid id, [FromBody] LoanApplicationDocument input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var app = await db.LoanApplications.FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == user.InstitutionId, cancellationToken);
    if (app is null) return Results.NotFound();
    input.DocumentType = NormalizeLoanDocumentType(input.DocumentType);
    if (input.DocumentType.Length > 64) return Results.BadRequest(new { message = "Document type is too long." });
    if (input.FileData is { Length: > 0 })
    {
        var validation = UploadSecurityValidator.ValidateDocument(input.FileName, input.ContentType, input.FileData);
        if (!validation.Success)
            return Results.Json(new { message = validation.Error }, statusCode: validation.StatusCode);
        input.FileName = validation.SanitizedFileName;
        input.ContentType = validation.CanonicalContentType;
    }
    else
    {
        if (!string.IsNullOrWhiteSpace(input.FileName))
        {
            if (!UploadSecurityValidator.SanitizeFileName(input.FileName, out var sanitizedName, out var nameError))
                return Results.BadRequest(new { message = nameError });
            input.FileName = sanitizedName;
        }
        if (!string.IsNullOrWhiteSpace(input.ContentType))
        {
            var sanitizedType = UploadSecurityValidator.SanitizeDownloadContentType(input.ContentType);
            if (string.Equals(sanitizedType, "application/octet-stream", StringComparison.OrdinalIgnoreCase))
                return Results.BadRequest(new { message = "Content type is not allowed." });
            input.ContentType = sanitizedType;
        }
    }
    await using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, cancellationToken);
    input.Version = await db.LoanApplicationDocuments
        .Where(document => document.InstitutionId == user.InstitutionId &&
            document.ApplicationId == id &&
            document.DocumentType == input.DocumentType)
        .Select(document => (int?)document.Version)
        .MaxAsync(cancellationToken) ?? 0;
    input.Version += 1;
    input.Sha256 = input.FileData is { Length: > 0 }
        ? DocumentIntegrity.ComputeSha256(input.FileData)
        : null;
    input.Id = Guid.NewGuid();
    input.InstitutionId = user.InstitutionId;
    input.ApplicationId = id;
    input.UploadedAt = DateTimeOffset.UtcNow;
    db.LoanApplicationDocuments.Add(input);
    db.AuditEvents.Add(AuditEvent.Record(user.InstitutionId, user.Id, "document-uploaded", "success", "database", DateTimeOffset.UtcNow, "LoanApplicationDocument", input.Id.ToString()));
    await db.SaveChangesAsync(cancellationToken);
    await transaction.CommitAsync(cancellationToken);
    return Results.Created($"/api/access/loan-applications/{id}/documents/{input.Id}", new
    {
        input.Id,
        input.DocumentType,
        input.FileName,
        input.Comments,
        input.ContentType,
        input.UploadedAt,
        input.Version,
        input.Sha256
    });
}).RequireAuthorization();

app.MapPost("/api/access/loan-applications/{id:guid}/documents/upload", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.create", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var app = await db.LoanApplications.FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == user.InstitutionId, cancellationToken);
    if (app is null) return Results.NotFound();
    var form = await context.Request.ReadFormAsync(cancellationToken);
    var file = form.Files.GetFile("file");
    var (fileData, readError, readStatusCode) = await UploadSecurityValidator.ReadBoundedFormFileAsync(
        file, UploadSecurityValidator.MaxDocumentSizeBytes, cancellationToken);
    if (fileData is null)
        return Results.Json(new { message = readError }, statusCode: readStatusCode);
    var validation = UploadSecurityValidator.ValidateDocument(file!.FileName, file.ContentType, fileData);
    if (!validation.Success)
        return Results.Json(new { message = validation.Error }, statusCode: validation.StatusCode);
    var documentType = NormalizeLoanDocumentType(form["documentType"].ToString());
    if (documentType.Length > 64) return Results.BadRequest(new { message = "Document type is too long." });
    await using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, cancellationToken);
    var version = await db.LoanApplicationDocuments
        .Where(document => document.InstitutionId == user.InstitutionId &&
            document.ApplicationId == id &&
            document.DocumentType == documentType)
        .Select(document => (int?)document.Version)
        .MaxAsync(cancellationToken) ?? 0;
    var doc = new LoanApplicationDocument
    {
        Id = Guid.NewGuid(),
        InstitutionId = user.InstitutionId,
        ApplicationId = id,
        DocumentType = documentType,
        FileName = validation.SanitizedFileName,
        Comments = form["comments"].ToString(),
        ContentType = validation.CanonicalContentType,
        FileData = fileData,
        UploadedAt = DateTimeOffset.UtcNow,
        Version = version + 1,
        Sha256 = DocumentIntegrity.ComputeSha256(fileData),
    };
    db.LoanApplicationDocuments.Add(doc);
    db.AuditEvents.Add(AuditEvent.Record(user.InstitutionId, user.Id, "document-uploaded", "success", "database", DateTimeOffset.UtcNow, "LoanApplicationDocument", doc.Id.ToString()));
    await db.SaveChangesAsync(cancellationToken);
    await transaction.CommitAsync(cancellationToken);
    return Results.Created($"/api/access/loan-applications/{id}/documents/{doc.Id}", new
    {
        doc.Id,
        doc.DocumentType,
        doc.FileName,
        doc.Comments,
        doc.ContentType,
        doc.UploadedAt,
        doc.Version,
        doc.Sha256
    });
}).RequireAuthorization();

app.MapGet("/api/access/loan-applications/{id:guid}/documents/{docId:guid}/download", async (HttpContext context, Guid id, Guid docId, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var doc = await db.LoanApplicationDocuments.FirstOrDefaultAsync(d => d.Id == docId && d.ApplicationId == id && d.InstitutionId == user.InstitutionId, cancellationToken);
    if (doc is null || doc.FileData is null) return Results.NotFound();
    var auditAction = string.Equals(context.Request.Query["intent"], "download", StringComparison.OrdinalIgnoreCase)
        ? "document-downloaded"
        : "document-viewed";
    var actualSha256 = DocumentIntegrity.ComputeSha256(doc.FileData);
    if (doc.Sha256 is not null && !DocumentIntegrity.MatchesSha256(doc.FileData, doc.Sha256))
    {
        db.AuditEvents.Add(AuditEvent.Record(user.InstitutionId, user.Id, "document-integrity-failure", "failure", "database", DateTimeOffset.UtcNow, "LoanApplicationDocument", docId.ToString()));
        await db.SaveChangesAsync(cancellationToken);
        return Results.Conflict(new { message = "Document integrity verification failed." });
    }
    doc.Sha256 ??= actualSha256;
    db.AuditEvents.Add(AuditEvent.Record(user.InstitutionId, user.Id, auditAction, "success", "database", DateTimeOffset.UtcNow, "LoanApplicationDocument", docId.ToString()));
    await db.SaveChangesAsync(cancellationToken);
    context.Response.Headers.CacheControl = "no-store";
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["X-Document-SHA256"] = doc.Sha256;
    context.Response.Headers["X-Document-Version"] = doc.Version.ToString(System.Globalization.CultureInfo.InvariantCulture);
    return Results.File(
        doc.FileData,
        UploadSecurityValidator.SanitizeDownloadContentType(doc.ContentType),
        UploadSecurityValidator.SanitizeDownloadFileName(doc.FileName));
}).RequireAuthorization();

app.MapDelete("/api/access/loan-applications/{id:guid}/documents/{docId:guid}", async (HttpContext context, Guid id, Guid docId, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.create", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var doc = await db.LoanApplicationDocuments.FirstOrDefaultAsync(d => d.Id == docId && d.ApplicationId == id && d.InstitutionId == user.InstitutionId, cancellationToken);
    if (doc is null) return Results.NotFound();
    db.AuditEvents.Add(AuditEvent.Record(user.InstitutionId, user.Id, "document-deleted", "success", "database", DateTimeOffset.UtcNow, "LoanApplicationDocument", docId.ToString()));
    db.LoanApplicationDocuments.Remove(doc);
    await db.SaveChangesAsync(cancellationToken);
    return Results.NoContent();
}).RequireAuthorization();

app.MapGet("/api/access/loan-applications/{id:guid}/notes", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var app = await db.LoanApplications.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == user.InstitutionId, cancellationToken);
    if (app is null) return Results.NotFound();
    var notes = await db.LoanApplicationNotes.AsNoTracking().Where(n => n.ApplicationId == id && n.InstitutionId == user.InstitutionId).OrderByDescending(n => n.CreatedAt).ToListAsync(cancellationToken);
    return Results.Ok(notes);
}).RequireAuthorization();

app.MapPost("/api/access/loan-applications/{id:guid}/notes", async (HttpContext context, Guid id, [FromBody] LoanApplicationNote input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var app = await db.LoanApplications.FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == user.InstitutionId, cancellationToken);
    if (app is null) return Results.NotFound();
    input.Id = Guid.NewGuid();
    input.InstitutionId = user.InstitutionId;
    input.ApplicationId = id;
    input.AuthorName = user.FullName ?? user.UserName ?? "";
    input.CreatedAt = DateTimeOffset.UtcNow;
    db.LoanApplicationNotes.Add(input);
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created($"/api/access/loan-applications/{id}/notes/{input.Id}", input);
}).RequireAuthorization();

app.MapGet("/api/access/loan-applications/{id:guid}/stage-history", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var app = await db.LoanApplications.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == user.InstitutionId, cancellationToken);
    if (app is null) return Results.NotFound();
    var history = await db.LoanApplicationStageHistories.AsNoTracking().Where(h => h.ApplicationId == id && h.InstitutionId == user.InstitutionId).OrderByDescending(h => h.OccurredAt).ToListAsync(cancellationToken);
    return Results.Ok(history);
}).RequireAuthorization();

app.MapGet("/api/access/loan-applications/{id:guid}/audit-events", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var events = await db.AuditEvents.AsNoTracking().Where(e => e.InstitutionId == user.InstitutionId && e.EntityType == "LoanApplication" && e.EntityId == id.ToString()).OrderByDescending(e => e.OccurredAt).ToListAsync(cancellationToken);
    return Results.Ok(events);
}).RequireAuthorization();

app.MapGet("/api/access/loan-applications/{id:guid}/guarantors", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var app = await db.LoanApplications.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == user.InstitutionId, cancellationToken);
    if (app is null) return Results.NotFound();
    var list = await db.LoanApplicationGuarantors.AsNoTracking().Where(g => g.ApplicationId == id && g.InstitutionId == user.InstitutionId).ToListAsync(cancellationToken);
    return Results.Ok(list);
}).RequireAuthorization();

app.MapPost("/api/access/loan-applications/{id:guid}/guarantors", async (HttpContext context, Guid id, [FromBody] LoanApplicationGuarantor input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var app = await db.LoanApplications.FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == user.InstitutionId, cancellationToken);
    if (app is null) return Results.NotFound();
    input.Id = Guid.NewGuid();
    input.InstitutionId = user.InstitutionId;
    input.ApplicationId = id;
    db.LoanApplicationGuarantors.Add(input);
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created($"/api/access/loan-applications/{id}/guarantors/{input.Id}", input);
}).RequireAuthorization();

app.MapDelete("/api/access/loan-applications/{id:guid}/guarantors/{guarantorId:guid}", async (HttpContext context, Guid id, Guid guarantorId, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var guarantor = await db.LoanApplicationGuarantors.FirstOrDefaultAsync(g => g.Id == guarantorId && g.ApplicationId == id && g.InstitutionId == user.InstitutionId, cancellationToken);
    if (guarantor is null) return Results.NotFound();
    db.LoanApplicationGuarantors.Remove(guarantor);
    await db.SaveChangesAsync(cancellationToken);
    return Results.NoContent();
}).RequireAuthorization();

app.MapGet("/api/access/loan-applications/{id:guid}/collaterals", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var app = await db.LoanApplications.AsNoTracking().FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == user.InstitutionId, cancellationToken);
    if (app is null) return Results.NotFound();
    var collaterals = await db.LoanApplicationCollaterals.AsNoTracking()
        .Where(c => c.ApplicationId == id && c.InstitutionId == user.InstitutionId)
        .Select(c => new
        {
            c.Id,
            c.AssetName,
            c.Type,
            c.CurrentValuation,
            c.BlockAmount,
            c.Comment,
            c.Document,
            c.DocumentFileName,
            c.DocumentContentType,
            c.DocumentVersion,
            c.DocumentSha256,
            c.DocumentUploadedAt,
            HasDocument = c.DocumentData != null
        })
        .ToListAsync(cancellationToken);
    var collateralIds = collaterals.Select(collateral => collateral.Id).ToArray();
    var history = await db.LoanApplicationCollateralDocumentVersions.AsNoTracking()
        .Where(version => version.InstitutionId == user.InstitutionId &&
            version.ApplicationId == id &&
            collateralIds.Contains(version.CollateralId))
        .Select(version => new
        {
            version.CollateralId,
            version.Version,
            version.FileName,
            version.ContentType,
            version.Sha256,
            version.UploadedAt
        })
        .ToListAsync(cancellationToken);
    var historyByCollateral = history
        .GroupBy(version => version.CollateralId)
        .ToDictionary(
            group => group.Key,
            group => group.Select(version => new LoanApplicationCollateralDocumentVersionSummary(
                version.Version,
                version.FileName,
                version.ContentType,
                version.Sha256,
                version.UploadedAt,
                false)).ToList());
    var response = collaterals.Select(collateral =>
    {
        var versions = historyByCollateral.GetValueOrDefault(collateral.Id) ?? [];
        if (collateral.HasDocument)
        {
            versions.Add(new LoanApplicationCollateralDocumentVersionSummary(
                collateral.DocumentVersion,
                collateral.DocumentFileName ?? "document",
                collateral.DocumentContentType,
                collateral.DocumentSha256,
                collateral.DocumentUploadedAt,
                true));
        }
        return new
        {
            collateral.Id,
            collateral.AssetName,
            collateral.Type,
            collateral.CurrentValuation,
            collateral.BlockAmount,
            collateral.Comment,
            collateral.Document,
            collateral.DocumentFileName,
            collateral.DocumentContentType,
            collateral.DocumentVersion,
            collateral.DocumentSha256,
            collateral.DocumentUploadedAt,
            documentVersions = versions.OrderByDescending(version => version.Version).ToArray()
        };
    }).ToArray();
    return Results.Ok(response);
}).RequireAuthorization();

app.MapPost("/api/access/loan-applications/{id:guid}/collaterals", async (HttpContext context, Guid id, [FromBody] LoanApplicationCollateral input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var app = await db.LoanApplications.FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == user.InstitutionId, cancellationToken);
    if (app is null) return Results.NotFound();
    input.Id = Guid.NewGuid();
    input.InstitutionId = user.InstitutionId;
    input.ApplicationId = id;
    input.DocumentVersion = 1;
    if (input.DocumentData is { Length: > 0 } documentData)
    {
        input.DocumentSha256 = DocumentIntegrity.ComputeSha256(documentData);
        input.DocumentUploadedAt = DateTimeOffset.UtcNow;
    }
    db.LoanApplicationCollaterals.Add(input);
    await db.SaveChangesAsync(cancellationToken);
    return Results.Created($"/api/access/loan-applications/{id}/collaterals/{input.Id}", input);
}).RequireAuthorization();

app.MapDelete("/api/access/loan-applications/{id:guid}/collaterals/{collateralId:guid}", async (HttpContext context, Guid id, Guid collateralId, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var collateral = await db.LoanApplicationCollaterals.FirstOrDefaultAsync(c => c.Id == collateralId && c.ApplicationId == id && c.InstitutionId == user.InstitutionId, cancellationToken);
    if (collateral is null) return Results.NotFound();
    db.AuditEvents.Add(AuditEvent.Record(user.InstitutionId, user.Id, "collateral-document-deleted", "success", "database", DateTimeOffset.UtcNow, "LoanApplicationCollateral", collateralId.ToString()));
    db.LoanApplicationCollaterals.Remove(collateral);
    await db.SaveChangesAsync(cancellationToken);
    return Results.NoContent();
}).RequireAuthorization();

app.MapPut("/api/access/loan-applications/{id:guid}/collaterals/{collateralId:guid}", async (HttpContext context, Guid id, Guid collateralId, [FromBody] LoanApplicationCollateral input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var existing = await db.LoanApplicationCollaterals.FirstOrDefaultAsync(c => c.Id == collateralId && c.ApplicationId == id && c.InstitutionId == user.InstitutionId, cancellationToken);
    if (existing is null) return Results.NotFound();
    if (!string.IsNullOrWhiteSpace(input.AssetName)) existing.AssetName = input.AssetName;
    if (!string.IsNullOrWhiteSpace(input.Type)) existing.Type = input.Type;
    existing.CurrentValuation = input.CurrentValuation;
    existing.BlockAmount = input.BlockAmount;
    existing.Comment = input.Comment;
    if (input.Document is not null) existing.Document = input.Document;
    await db.SaveChangesAsync(cancellationToken);
    return Results.Ok(existing);
}).RequireAuthorization();

app.MapPost("/api/access/loan-applications/{id:guid}/collaterals/{collateralId:guid}/document/upload", async (HttpContext context, Guid id, Guid collateralId, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.edit", cancellationToken);
    if (user is null) user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.create", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var form = await context.Request.ReadFormAsync(cancellationToken);
    var file = form.Files.GetFile("file");
    var (fileData, readError, readStatusCode) = await UploadSecurityValidator.ReadBoundedFormFileAsync(
        file, UploadSecurityValidator.MaxDocumentSizeBytes, cancellationToken);
    if (fileData is null)
        return Results.Json(new { message = readError }, statusCode: readStatusCode);
    var validation = UploadSecurityValidator.ValidateDocument(file!.FileName, file.ContentType, fileData);
    if (!validation.Success)
        return Results.Json(new { message = validation.Error }, statusCode: validation.StatusCode);
    await using var transaction = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, cancellationToken);
    var collateral = await db.LoanApplicationCollaterals.FirstOrDefaultAsync(c => c.Id == collateralId && c.ApplicationId == id && c.InstitutionId == user.InstitutionId, cancellationToken);
    if (collateral is null) return Results.NotFound();
    if (collateral.DocumentData is { Length: > 0 } previousFile)
    {
        var previousVersion = Math.Max(collateral.DocumentVersion, 1);
        var previousHash = collateral.DocumentSha256 ?? DocumentIntegrity.ComputeSha256(previousFile);
        var previousRevisionExists = await db.LoanApplicationCollateralDocumentVersions
            .AnyAsync(version => version.CollateralId == collateral.Id && version.Version == previousVersion, cancellationToken);
        if (!previousRevisionExists)
        {
            db.LoanApplicationCollateralDocumentVersions.Add(new LoanApplicationCollateralDocumentVersion
            {
                Id = Guid.NewGuid(),
                InstitutionId = collateral.InstitutionId,
                ApplicationId = collateral.ApplicationId,
                CollateralId = collateral.Id,
                Version = previousVersion,
                FileName = collateral.DocumentFileName ?? collateral.Document ?? "document",
                ContentType = collateral.DocumentContentType,
                FileData = previousFile,
                Sha256 = previousHash,
                UploadedAt = collateral.DocumentUploadedAt ?? DateTimeOffset.UtcNow,
            });
        }
        collateral.DocumentVersion = previousVersion + 1;
    }
    else
    {
        collateral.DocumentVersion = Math.Max(collateral.DocumentVersion, 1);
    }
    collateral.DocumentFileName = validation.SanitizedFileName;
    collateral.DocumentContentType = validation.CanonicalContentType;
    collateral.DocumentData = fileData;
    collateral.DocumentSha256 = DocumentIntegrity.ComputeSha256(fileData);
    collateral.DocumentUploadedAt = DateTimeOffset.UtcNow;
    if (string.IsNullOrWhiteSpace(collateral.Document)) collateral.Document = validation.SanitizedFileName;
    db.AuditEvents.Add(AuditEvent.Record(user.InstitutionId, user.Id, "document-version-uploaded", "success", "database", DateTimeOffset.UtcNow, "LoanApplicationCollateral", collateral.Id.ToString()));
    await db.SaveChangesAsync(cancellationToken);
    await transaction.CommitAsync(cancellationToken);
    return Results.Ok(new
    {
        collateral.Id,
        collateral.DocumentFileName,
        collateral.Document,
        collateral.DocumentVersion,
        collateral.DocumentSha256
    });
}).RequireAuthorization();

app.MapGet("/api/access/loan-applications/{id:guid}/collaterals/{collateralId:guid}/document/download", async (HttpContext context, Guid id, Guid collateralId, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var collateral = await db.LoanApplicationCollaterals.FirstOrDefaultAsync(c => c.Id == collateralId && c.ApplicationId == id && c.InstitutionId == user.InstitutionId, cancellationToken);
    if (collateral is null) return Results.NotFound();
    var requestedVersion = context.Request.Query["version"];
    var version = collateral.DocumentVersion;
    if (requestedVersion.Count > 0)
    {
        if (!int.TryParse(requestedVersion.ToString(), out var parsedVersion) || parsedVersion < 1)
        {
            return Results.BadRequest(new { message = "Document version is invalid." });
        }
        version = parsedVersion;
    }
    byte[]? fileData;
    string? contentType;
    string fileName;
    string? expectedSha256;
    DateTimeOffset? uploadedAt;
    if (version == collateral.DocumentVersion)
    {
        fileData = collateral.DocumentData;
        contentType = collateral.DocumentContentType;
        fileName = collateral.DocumentFileName ?? "document";
        expectedSha256 = collateral.DocumentSha256;
        uploadedAt = collateral.DocumentUploadedAt;
    }
    else
    {
        var revision = await db.LoanApplicationCollateralDocumentVersions.FirstOrDefaultAsync(
            item => item.CollateralId == collateralId &&
                item.ApplicationId == id &&
                item.InstitutionId == user.InstitutionId &&
                item.Version == version,
            cancellationToken);
        if (revision is null) return Results.NotFound();
        fileData = revision.FileData;
        contentType = revision.ContentType;
        fileName = revision.FileName;
        expectedSha256 = revision.Sha256;
        uploadedAt = revision.UploadedAt;
    }
    if (fileData is null) return Results.NotFound();
    var actualSha256 = DocumentIntegrity.ComputeSha256(fileData);
    if (expectedSha256 is not null && !DocumentIntegrity.MatchesSha256(fileData, expectedSha256))
    {
        db.AuditEvents.Add(AuditEvent.Record(user.InstitutionId, user.Id, "document-integrity-failure", "failure", "database", DateTimeOffset.UtcNow, "LoanApplicationCollateral", collateralId.ToString()));
        await db.SaveChangesAsync(cancellationToken);
        return Results.Conflict(new { message = "Document integrity verification failed." });
    }
    if (expectedSha256 is null && version == collateral.DocumentVersion)
    {
        collateral.DocumentSha256 = actualSha256;
        expectedSha256 = actualSha256;
    }
    var auditAction = string.Equals(context.Request.Query["intent"], "download", StringComparison.OrdinalIgnoreCase)
        ? "document-downloaded"
        : "document-viewed";
    db.AuditEvents.Add(AuditEvent.Record(user.InstitutionId, user.Id, auditAction, "success", "database", DateTimeOffset.UtcNow, "LoanApplicationCollateral", collateralId.ToString()));
    await db.SaveChangesAsync(cancellationToken);
    context.Response.Headers.CacheControl = "no-store";
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["X-Document-SHA256"] = expectedSha256 ?? actualSha256;
    context.Response.Headers["X-Document-Version"] = version.ToString(System.Globalization.CultureInfo.InvariantCulture);
    context.Response.Headers["X-Document-UploadedAt"] = uploadedAt?.ToString("O", System.Globalization.CultureInfo.InvariantCulture) ?? "";
    return Results.File(
        fileData,
        UploadSecurityValidator.SanitizeDownloadContentType(contentType),
        UploadSecurityValidator.SanitizeDownloadFileName(fileName));
}).RequireAuthorization();

app.MapPost("/api/access/document-audit", async (HttpContext context, [FromBody] DocumentAuditRequest input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var action = (input.Action ?? "").Trim().ToLowerInvariant();
    if (action is not ("printed" or "exported" or "downloaded")) return Results.BadRequest(new { message = "Unsupported audit action." });
    if (!Guid.TryParse(input.EntityId, out var entityId)) return Results.BadRequest(new { message = "A valid document ID is required." });
    var entityType = input.EntityType?.Trim();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var exists = entityType switch
    {
        "LoanApplicationDocument" => await db.LoanApplicationDocuments.AsNoTracking().AnyAsync(document => document.Id == entityId && document.InstitutionId == user.InstitutionId, cancellationToken),
        "LoanApplicationCollateral" => await db.LoanApplicationCollaterals.AsNoTracking().AnyAsync(collateral => collateral.Id == entityId && collateral.InstitutionId == user.InstitutionId, cancellationToken),
        _ => false,
    };
    if (!exists) return Results.NotFound();
    db.AuditEvents.Add(AuditEvent.Record(user.InstitutionId, user.Id, $"document-{action}", "success", "database", DateTimeOffset.UtcNow, entityType, input.EntityId));
    await db.SaveChangesAsync(cancellationToken);
    return Results.NoContent();
}).RequireAuthorization().AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapPost("/api/access/loan-applications/{id:guid}/approve", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, LoanAccountService loans, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.approve", cancellationToken);
    if (scope is null) return Results.Json(new { message = "You do not have permission to approve loan applications." }, statusCode: StatusCodes.Status403Forbidden);
    var user = await users.FindByIdAsync(scope.UserId.ToString());
    if (user is null) return Results.Json(new { message = "Your session user could not be resolved." }, statusCode: StatusCodes.Status403Forbidden);
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var existing = await db.LoanApplications.FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == scope.InstitutionId, cancellationToken);
    if (existing is null) return Results.NotFound();
    if (!string.Equals(existing.Status, "Pending", StringComparison.OrdinalIgnoreCase))
        return Results.Conflict(new { message = "Only pending applications can advance through review." });
    if (existing.LoanOfficerId == user.Id)
        return Results.Json(new { message = "The loan officer who created this application cannot approve it. Assign a different reviewer." }, statusCode: StatusCodes.Status403Forbidden);
    if (existing.StageAssigneeId is { } assigneeId && assigneeId != user.Id)
        return Results.Json(new { message = "This stage is assigned to another reviewer. Ask the assigned reviewer to approve it, or reassign the stage first." }, statusCode: StatusCodes.Status403Forbidden);

    var client = await db.Clients.AsNoTracking()
        .FirstOrDefaultAsync(c => c.Id == existing.ClientId && c.InstitutionId == scope.InstitutionId, cancellationToken);
    if (client is null || !scope.Allows(client.BranchId)) return Results.NotFound();
    if (!string.Equals(client.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase) ||
        !string.Equals(client.KycStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase))
        return Results.BadRequest(new { message = "The member must remain active with verified KYC through loan approval." });
    var product = await db.LoanProducts.AsNoTracking()
        .FirstOrDefaultAsync(p => p.Id == existing.ProductId && p.InstitutionId == scope.InstitutionId, cancellationToken);
    if (product is null || !string.Equals(product.Status, "Active", StringComparison.OrdinalIgnoreCase))
        return Results.BadRequest(new { message = "The saved loan product is no longer active." });

    var previousStage = existing.Stage;
    var nextStage = previousStage.Trim().ToUpperInvariant() switch
    {
        "KYC & DOCUMENTATION" => "Guarantor & Collateral",
        "GUARANTOR & COLLATERAL" => "Eligibility & Credit Verification",
        "ELIGIBILITY & CREDIT VERIFICATION" => "Sanctions & Approval",
        "SANCTIONS & APPROVAL" => "Approved",
        _ => null,
    };
    if (nextStage is null)
        return Results.Conflict(new { message = "Application is not in an approvable stage." });
    var finalApproval = string.Equals(nextStage, "Approved", StringComparison.Ordinal);
    await using var transaction = db.Database.IsRelational()
        ? await db.Database.BeginTransactionAsync(cancellationToken)
        : null;

    db.LoanApplicationStageHistories.Add(new LoanApplicationStageHistory
    {
        Id = Guid.NewGuid(),
        InstitutionId = scope.InstitutionId,
        ApplicationId = id,
        Stage = previousStage,
        Decision = "Approved",
        Note = null,
        Score = null,
        ActorName = user.FullName ?? user.UserName ?? "",
        OccurredAt = DateTimeOffset.UtcNow
    });
    db.AuditEvents.Add(Aimscams.Enterprise.Api.Auditing.AuditEvent.Record(
        scope.InstitutionId, user.Id, "loan-application-stage-approved", "success",
        "database", DateTimeOffset.UtcNow, "LoanApplication", id.ToString()));

    existing.Stage = nextStage;
    existing.Status = finalApproval ? "Approved" : "Pending";
    existing.UpdatedAt = DateTimeOffset.UtcNow;
    await db.SaveChangesAsync(cancellationToken);

    if (finalApproval)
    {
        var (account, error) = await loans.CreateFromApprovedApplicationAsync(scope.InstitutionId, id, user.Id, cancellationToken);
        if (account is null)
        {
            if (transaction is not null) await transaction.RollbackAsync(cancellationToken);
            return Results.BadRequest(new { message = error });
        }
    }
    if (transaction is not null) await transaction.CommitAsync(cancellationToken);
    return Results.NoContent();
}).RequireAuthorization();
app.MapPost("/api/access/loan-applications/{id:guid}/reject", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.approve", cancellationToken);
    if (scope is null) return Results.Json(new { message = "You do not have permission to reject loan applications." }, statusCode: StatusCodes.Status403Forbidden);
    var user = await users.FindByIdAsync(scope.UserId.ToString());
    if (user is null) return Results.Json(new { message = "Your session user could not be resolved." }, statusCode: StatusCodes.Status403Forbidden);
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var existing = await db.LoanApplications.FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == scope.InstitutionId, cancellationToken);
    if (existing is null) return Results.NotFound();
    if (string.Equals(existing.Status, "Rejected", StringComparison.OrdinalIgnoreCase))
        return Results.NoContent();
    if (!string.Equals(existing.Status, "Pending", StringComparison.OrdinalIgnoreCase))
        return Results.Conflict(new { message = "Only a pending application can be rejected." });
    var clientBranch = await db.Clients.AsNoTracking()
        .Where(client => client.Id == existing.ClientId && client.InstitutionId == scope.InstitutionId)
        .Select(client => client.BranchId).SingleOrDefaultAsync(cancellationToken);
    if (!scope.Allows(clientBranch)) return Results.NotFound();
    if (await db.LoanAccounts.AsNoTracking().AnyAsync(account =>
        account.InstitutionId == scope.InstitutionId && account.LoanApplicationId == id, cancellationToken))
        return Results.Conflict(new { message = "The application has already been converted to a loan account." });

    var previousStage = existing.Stage;
    existing.Status = "Rejected";
    existing.Stage = "Rejected";
    existing.UpdatedAt = DateTimeOffset.UtcNow;
    db.LoanApplicationStageHistories.Add(new LoanApplicationStageHistory
    {
        Id = Guid.NewGuid(),
        InstitutionId = scope.InstitutionId,
        ApplicationId = id,
        Stage = previousStage,
        Decision = "Rejected",
        Note = null,
        Score = null,
        ActorName = user.FullName ?? user.UserName ?? "",
        OccurredAt = DateTimeOffset.UtcNow
    });
    db.AuditEvents.Add(Aimscams.Enterprise.Api.Auditing.AuditEvent.Record(
        scope.InstitutionId, user.Id, "loan-application-rejected", "success",
        "database", DateTimeOffset.UtcNow, "LoanApplication", id.ToString()));
    await db.SaveChangesAsync(cancellationToken);
    return Results.NoContent();
}).RequireAuthorization();
app.MapPost("/api/access/loan-applications/{id:guid}/withdraw", async (HttpContext context, Guid id, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.approve", cancellationToken);
    if (scope is null) return Results.Json(new { message = "You do not have permission to withdraw loan applications." }, statusCode: StatusCodes.Status403Forbidden);
    var user = await users.FindByIdAsync(scope.UserId.ToString());
    if (user is null) return Results.Json(new { message = "Your session user could not be resolved." }, statusCode: StatusCodes.Status403Forbidden);
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var existing = await db.LoanApplications.FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == scope.InstitutionId, cancellationToken);
    if (existing is null) return Results.NotFound();
    if (!string.Equals(existing.Status, "Pending", StringComparison.OrdinalIgnoreCase))
        return Results.Conflict(new { message = "Only a pending application can be withdrawn." });
    var clientBranch = await db.Clients.AsNoTracking()
        .Where(client => client.Id == existing.ClientId && client.InstitutionId == scope.InstitutionId)
        .Select(client => client.BranchId).SingleOrDefaultAsync(cancellationToken);
    if (!scope.Allows(clientBranch)) return Results.NotFound();
    if (await db.LoanAccounts.AsNoTracking().AnyAsync(account =>
        account.InstitutionId == scope.InstitutionId && account.LoanApplicationId == id, cancellationToken))
        return Results.Conflict(new { message = "The application has already been converted to a loan account." });

    var previousStage = existing.Stage;
    existing.Status = "Withdrawn";
    existing.Stage = "Withdrawn";
    existing.UpdatedAt = DateTimeOffset.UtcNow;
    db.LoanApplicationStageHistories.Add(new LoanApplicationStageHistory
    {
        Id = Guid.NewGuid(),
        InstitutionId = scope.InstitutionId,
        ApplicationId = id,
        Stage = previousStage,
        Decision = "Withdrawn",
        Note = null,
        Score = null,
        ActorName = user.FullName ?? user.UserName ?? "",
        OccurredAt = DateTimeOffset.UtcNow
    });
    db.AuditEvents.Add(Aimscams.Enterprise.Api.Auditing.AuditEvent.Record(
        scope.InstitutionId, user.Id, "loan-application-withdrawn", "success",
        "database", DateTimeOffset.UtcNow, "LoanApplication", id.ToString()));
    await db.SaveChangesAsync(cancellationToken);
    return Results.NoContent();
}).RequireAuthorization();
app.MapPut("/api/access/loan-applications/{id:guid}/assign", async (HttpContext context, Guid id, [FromBody] LoanApplicationAssignmentRequest input, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var user = await users.FindByIdAsync(scope.UserId.ToString());
    if (user is null) return Results.Forbid();
    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
    var existing = await db.LoanApplications.FirstOrDefaultAsync(a => a.Id == id && a.InstitutionId == scope.InstitutionId, cancellationToken);
    if (existing is null) return Results.NotFound();
    var clientBranch = await db.Clients.AsNoTracking()
        .Where(client => client.Id == existing.ClientId && client.InstitutionId == scope.InstitutionId)
        .Select(client => client.BranchId).SingleOrDefaultAsync(cancellationToken);
    if (!scope.Allows(clientBranch)) return Results.NotFound();
    if (!string.Equals(existing.Status, "Pending", StringComparison.OrdinalIgnoreCase))
        return Results.Conflict(new { message = "Only a pending application can be assigned." });

    if (input.UserId.HasValue)
    {
        var assignee = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == input.UserId.Value && u.InstitutionId == scope.InstitutionId, cancellationToken);
        if (assignee is null) return Results.BadRequest(new { message = "User not found in this institution." });
        if (assignee.Id == existing.LoanOfficerId)
            return Results.BadRequest(new { message = "The loan officer who created this application cannot be assigned as its reviewer." });
        var reviewerGrants = await grants.GetGrantsAsync(assignee.Id, "loans.approve", cancellationToken);
        var reviewerScope = BranchScope.From(scope.InstitutionId, assignee.Id, reviewerGrants);
        if (!reviewerScope.Allows(clientBranch))
            return Results.BadRequest(new { message = "The selected user is not authorized to approve applications for this branch." });
        existing.StageAssigneeId = assignee.Id;
        existing.StageAssigneeName = assignee.FullName ?? assignee.UserName;
    }
    else
    {
        existing.StageAssigneeId = null;
        existing.StageAssigneeName = null;
    }

    existing.UpdatedAt = DateTimeOffset.UtcNow;
    db.LoanApplicationStageHistories.Add(new LoanApplicationStageHistory
    {
        Id = Guid.NewGuid(),
        InstitutionId = scope.InstitutionId,
        ApplicationId = id,
        Stage = existing.Stage,
        Decision = input.UserId.HasValue ? "Assigned" : "Assignment cleared",
        Note = null,
        Score = null,
        ActorName = user.FullName ?? user.UserName ?? "",
        OccurredAt = DateTimeOffset.UtcNow
    });
    db.AuditEvents.Add(Aimscams.Enterprise.Api.Auditing.AuditEvent.Record(
        scope.InstitutionId, user.Id, "loan-application-assigned", "success",
        "database", DateTimeOffset.UtcNow, "LoanApplication", id.ToString()));
    await db.SaveChangesAsync(cancellationToken);
    return Results.NoContent();
}).RequireAuthorization();

app.MapGet("/api/settings/charges", async (HttpContext context, [FromServices] ChargeService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var list = await service.ListAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(list);
}).RequireAuthorization();

app.MapPost("/api/settings/charges", async (HttpContext context, [FromBody] LoanProductCharge input, [FromServices] ChargeService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.create", cancellationToken);
    if (user is null) return Results.Forbid();
    if (input.LoanProductId == Guid.Empty)
        return Results.BadRequest(new { message = "Select a loan product for this charge." });
    if (string.IsNullOrWhiteSpace(input.ChargeName) || string.IsNullOrWhiteSpace(input.ChargeFeeType))
        return Results.BadRequest(new { message = "Enter a charge name and type." });
    try
    {
        var created = await service.CreateAsync(user.InstitutionId, input.LoanProductId, input, cancellationToken);
        return Results.Created($"/api/settings/charges/{created.Id}", created);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { message = error.Message });
    }
    catch (InvalidOperationException)
    {
        return Results.BadRequest(new { message = "The selected loan product is unavailable." });
    }
}).RequireAuthorization();

app.MapPut("/api/settings/charges/{id:guid}", async (HttpContext context, Guid id, [FromBody] LoanProductCharge input, [FromServices] ChargeService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    if (string.IsNullOrWhiteSpace(input.ChargeName) || string.IsNullOrWhiteSpace(input.ChargeFeeType))
        return Results.BadRequest(new { message = "Enter a charge name and type." });
    try
    {
        await service.UpdateAsync(user.InstitutionId, id, input, cancellationToken);
        return Results.NoContent();
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { message = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.NotFound(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapDelete("/api/settings/charges/{id:guid}", async (HttpContext context, Guid id, [FromServices] ChargeService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.delete", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        await service.DeleteAsync(user.InstitutionId, id, cancellationToken);
        return Results.NoContent();
    }
    catch (InvalidOperationException error)
    {
        return Results.NotFound(new { error = error.Message });
    }
}).RequireAuthorization();
app.MapGet("/api/settings/loan-products", async (HttpContext context, [FromServices] LoanProductService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.ListAsync(user.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/settings/loan-products/{id:guid}", async (HttpContext context, Guid id, [FromServices] LoanProductService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var item = await service.GetByIdAsync(user.InstitutionId, id, cancellationToken);
    return item is null ? Results.NotFound() : Results.Ok(item);
}).RequireAuthorization();

app.MapPost("/api/settings/loan-products", async (HttpContext context, [FromBody] LoanProduct input, [FromServices] LoanProductService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.create", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var created = await service.CreateAsync(user.InstitutionId, user.Id, input, cancellationToken);
        return Results.Created($"/api/settings/loan-products/{created.Id}", created);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { message = error.Message });
    }
}).RequireAuthorization();

app.MapPut("/api/settings/loan-products/{id:guid}", async (HttpContext context, Guid id, [FromBody] LoanProduct input, [FromServices] LoanProductService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        await service.UpdateAsync(user.InstitutionId, id, input, cancellationToken);
        return Results.NoContent();
    }
    catch (DbUpdateConcurrencyException)
    {
        return Results.Conflict(new { message = "Management fee terms changed while saving. Reload the product." });
    }
    catch (ArgumentException error)
    {
        return Results.Conflict(new { message = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.NotFound(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapPut("/api/settings/loan-products/{id:guid}/management-fee", async (
    HttpContext context, Guid id, [FromBody] ManagementFeeConfigurationRequest input,
    [FromServices] LoanProductService service, [FromServices] UserManager<StaffUser> users,
    [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var result = await service.ConfigureManagementFeeAsync(user.InstitutionId, user.Id, id, input, cancellationToken);
        return Results.Ok(result);
    }
    catch (DbUpdateConcurrencyException)
    {
        return Results.Conflict(new { message = "Management fee terms changed while saving. Reload and review them." });
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { message = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.NotFound(new { message = error.Message });
    }
}).RequireAuthorization();

app.MapGet("/api/settings/management-fee-ledgers", async (
    HttpContext context, [FromServices] LoanProductService service,
    [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants,
    CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.ListManagementFeeLedgersAsync(user.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapDelete("/api/settings/loan-products/{id:guid}", async (HttpContext context, Guid id, [FromServices] LoanProductService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.delete", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        await service.DeleteAsync(user.InstitutionId, id, cancellationToken);
        return Results.NoContent();
    }
    catch (InvalidOperationException error)
    {
        return Results.NotFound(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapGet("/api/settings/savings-products", async (HttpContext context, [FromServices] SavingsProductService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.ListAsync(user.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/settings/savings-products/{id:guid}", async (HttpContext context, Guid id, [FromServices] SavingsProductService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var item = await service.GetByIdAsync(user.InstitutionId, id, cancellationToken);
    return item is null ? Results.NotFound() : Results.Ok(item);
}).RequireAuthorization();

app.MapPost("/api/settings/savings-products", async (HttpContext context, [FromBody] SavingsProductRequest input, [FromServices] SavingsProductService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.create", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var created = await service.CreateAsync(user.InstitutionId, input, cancellationToken);
        return Results.Created($"/api/settings/savings-products/{created.Id}", created);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.Problem(statusCode: StatusCodes.Status409Conflict, detail: error.Message);
    }
}).RequireAuthorization();

app.MapPut("/api/settings/savings-products/{id:guid}", async (HttpContext context, Guid id, [FromBody] SavingsProductRequest input, [FromServices] SavingsProductService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        await service.UpdateAsync(user.InstitutionId, id, input, cancellationToken);
        return Results.NoContent();
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.NotFound(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapDelete("/api/settings/savings-products/{id:guid}", async (HttpContext context, Guid id, [FromServices] SavingsProductService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.delete", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        await service.DeleteAsync(user.InstitutionId, id, cancellationToken);
        return Results.NoContent();
    }
    catch (InvalidOperationException error)
    {
        return Results.NotFound(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapGet("/api/settings/interest-rates", async (HttpContext context, [FromServices] InterestRateService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.ListAsync(user.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/settings/interest-rates/{id:guid}", async (HttpContext context, Guid id, [FromServices] InterestRateService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var item = await service.GetByIdAsync(user.InstitutionId, id, cancellationToken);
    return item is null ? Results.NotFound() : Results.Ok(item);
}).RequireAuthorization();

app.MapPost("/api/settings/interest-rates", async (HttpContext context, [FromBody] InterestRate input, [FromServices] InterestRateService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, [FromServices] FieldPermissionService fieldPermissions, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.create", cancellationToken);
    if (user is null) return Results.Forbid();
    if (!await fieldPermissions.IsAllowedAsync(user.Id, "interest-rate", "write", cancellationToken))
    {
        return Results.Forbid();
    }
    var created = await service.CreateAsync(user.InstitutionId, input, cancellationToken);
    return Results.Created($"/api/settings/interest-rates/{created.Id}", created);
}).RequireAuthorization();

app.MapPut("/api/settings/interest-rates/{id:guid}", async (HttpContext context, Guid id, [FromBody] InterestRate input, [FromServices] InterestRateService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, [FromServices] FieldPermissionService fieldPermissions, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    if (!await fieldPermissions.IsAllowedAsync(user.Id, "interest-rate", "write", cancellationToken))
    {
        return Results.Forbid();
    }
    try
    {
        await service.UpdateAsync(user.InstitutionId, id, input, cancellationToken);
        return Results.NoContent();
    }
    catch (InvalidOperationException error)
    {
        return Results.NotFound(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapDelete("/api/settings/interest-rates/{id:guid}", async (HttpContext context, Guid id, [FromServices] InterestRateService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.product.delete", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        await service.DeleteAsync(user.InstitutionId, id, cancellationToken);
        return Results.NoContent();
    }
    catch (InvalidOperationException error)
    {
        return Results.NotFound(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapGet("/api/settings/roles", async (HttpContext context, [FromServices] RoleManagementService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveInstitutionAdminAsync(context, users, grants, "settings.user.view", cancellationToken)
        ?? await ResolveInstitutionAdminAsync(context, users, grants, "settings.role.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var list = await service.ListRoleNamesAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(list);
}).RequireAuthorization();

// The role management screen needs ids, names and permission counts. The
// names-only endpoint above stays for the user editor's role picker.
app.MapGet("/api/settings/roles/details", async (HttpContext context, [FromServices] RoleManagementService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveInstitutionAdminAsync(context, users, grants, "settings.role.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var list = await service.ListAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(list);
}).RequireAuthorization();

app.MapGet("/api/settings/roles/{id:guid}", async (HttpContext context, Guid id, [FromServices] RoleManagementService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveInstitutionAdminAsync(context, users, grants, "settings.role.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var detail = await service.GetByIdAsync(user.InstitutionId, id, cancellationToken);
    return detail is null ? Results.NotFound() : Results.Ok(detail);
}).RequireAuthorization();

app.MapPost("/api/settings/roles", async (HttpContext context, [FromBody] CreateRoleInput input, [FromServices] RoleManagementService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveInstitutionAdminAsync(context, users, grants, "settings.role.create", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var created = await service.CreateAsync(user.InstitutionId, input, cancellationToken);
        return Results.Created($"/api/settings/roles/{created.Id}", created);
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.Conflict(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapPut("/api/settings/roles/{id:guid}", async (HttpContext context, Guid id, [FromBody] CreateRoleInput input, [FromServices] RoleManagementService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveInstitutionAdminAsync(context, users, grants, "settings.role.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        await service.UpdateAsync(user.InstitutionId, id, input, cancellationToken);
        return Results.NoContent();
    }
    catch (ArgumentException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
    catch (InvalidOperationException error)
    {
        return Results.NotFound(new { error = error.Message });
    }
}).RequireAuthorization();

app.MapDelete("/api/settings/roles/{id:guid}", async (HttpContext context, Guid id, [FromServices] RoleManagementService service, [FromServices] UserManager<StaffUser> users, [FromServices] RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveInstitutionAdminAsync(context, users, grants, "settings.role.delete", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        await service.DeleteAsync(user.InstitutionId, id, cancellationToken);
        return Results.NoContent();
    }
    catch (InvalidOperationException error)
    {
        return Results.BadRequest(new { error = error.Message });
    }
}).RequireAuthorization();


app.MapGet("/api/loans", async (HttpContext context, Guid? clientId, string? status, LoanService loans, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var list = await loans.ListAsync(user.InstitutionId, clientId, status, cancellationToken);
    return Results.Ok(list);
}).RequireAuthorization();

app.MapGet("/api/loans/{id:guid}", async (HttpContext context, Guid id, LoanService loans, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var loan = await loans.GetByIdAsync(user.InstitutionId, id, cancellationToken);
    return loan is null ? Results.NotFound() : Results.Ok(loan);
}).RequireAuthorization();

app.MapPost("/api/loans", async (HttpContext context, Loan loan, LoanService loans, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "loans.create", cancellationToken);
    if (user is null) return Results.Forbid();
    loan.InstitutionId = user.InstitutionId;
    var created = await loans.CreateAsync(loan, cancellationToken);
    return Results.Created($"/api/loans/{created.Id}", created);
}).RequireAuthorization();

app.MapPost("/api/auth/otp/resend", async (ResendOtpRequest request, EnterpriseDbContext db, UserManager<StaffUser> users, EmailChallengeIssuer issuer, TimeProvider clock, CancellationToken cancellationToken) =>
{
    var original = await db.EmailChallenges.FindAsync([request.ChallengeId], cancellationToken);
    if (original is null)
    {
        return Results.Unauthorized();
    }

    var user = await users.FindByIdAsync(original.UserId.ToString());
    if (user is null)
    {
        return Results.Unauthorized();
    }

    var issued = await issuer.IssueAsync(user, original.Purpose, clock.GetUtcNow(), cancellationToken);
    if (issued.RateLimited)
    {
        return Results.StatusCode(StatusCodes.Status429TooManyRequests);
    }

    if (issued.DeliveryFailed || issued.Challenge is null)
    {
        return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
    }

    return Results.Ok(new { challengeId = issued.Challenge.Id });
}).AllowAnonymous().RequireRateLimiting("auth").AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapPost("/api/auth/session/unlock", async (UnlockSessionRequest request, AuthenticationSessionService sessions, AccountSecurityService security, UserManager<StaffUser> users, TimeProvider clock, CancellationToken cancellationToken) =>
{
    var session = await sessions.CurrentAsync(cancellationToken);
    if (session is null)
    {
        return Results.Unauthorized();
    }

    var now = clock.GetUtcNow();
    if (session.Evaluate(now) != SessionState.Locked)
    {
        return Results.BadRequest(new { code = "not-locked", message = "Session is not locked." });
    }

    var user = await users.FindByIdAsync(session.UserId.ToString());
    if (user is null)
    {
        return Results.Unauthorized();
    }

    if (!await users.CheckPasswordAsync(user, request.Password ?? ""))
    {
        await security.RegisterFailureAsync(user.Id, AuthFactor.Password, now, cancellationToken);
        var remaining = await sessions.RegisterFailedUnlockAsync(session, cancellationToken);
        if (!remaining)
        {
            await sessions.LogoutAsync(cancellationToken);
            return Results.Json(
                new { code = "session-invalidated", message = "Session invalidated." },
                statusCode: StatusCodes.Status401Unauthorized);
        }

        return Results.Json(
            new { code = "invalid-password", message = "Incorrect password." },
            statusCode: StatusCodes.Status401Unauthorized);
    }

    await security.RegisterSuccessAsync(user.Id, AuthFactor.Password, now, cancellationToken);
    await sessions.UnlockAsync(session, now, cancellationToken);
    return Results.Ok(new { unlocked = true });
}).RequireAuthorization().AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapPost("/api/auth/session/reauth", async (ReauthStartRequest request, AuthenticationSessionService sessions, AccountSecurityService security, UserManager<StaffUser> users, EmailChallengeIssuer issuer, TimeProvider clock, CancellationToken cancellationToken) =>
{
    var session = await sessions.CurrentAsync(cancellationToken);
    if (session is null)
    {
        return Results.Unauthorized();
    }

    var now = clock.GetUtcNow();
    var state = session.Evaluate(now);
    if (state is not (SessionState.Locked or SessionState.ReauthenticationRequired))
    {
        return Results.BadRequest(new { code = "not-required", message = "Reauthentication is not required." });
    }

    var user = await users.FindByIdAsync(session.UserId.ToString());
    if (user is null)
    {
        return Results.Unauthorized();
    }

    var lockout = await security.ReadAsync(user.Id, now, cancellationToken);
    if (lockout.IsLocked)
    {
        return Results.Json(
            new { code = "locked", message = "Account locked.", lockedUntil = lockout.LockedUntil, retryAfterSeconds = lockout.RetryAfterSeconds(now) },
            statusCode: StatusCodes.Status423Locked);
    }

    if (!await users.CheckPasswordAsync(user, request.Password ?? ""))
    {
        var failure = await security.RegisterFailureAsync(user.Id, AuthFactor.Password, now, cancellationToken);
        if (failure.IsLocked)
        {
            return Results.Json(
                new { code = "locked", message = "Account locked.", lockedUntil = failure.LockedUntil, retryAfterSeconds = failure.RetryAfterSeconds(now) },
                statusCode: StatusCodes.Status423Locked);
        }

        return Results.Json(
            new { code = "invalid-password", message = "Incorrect password." },
            statusCode: StatusCodes.Status401Unauthorized);
    }

    await security.RegisterSuccessAsync(user.Id, AuthFactor.Password, now, cancellationToken);

    var issued = await issuer.IssueAsync(user, "sign-in", now, cancellationToken);
    if (issued.RateLimited)
    {
        return Results.StatusCode(StatusCodes.Status429TooManyRequests);
    }

    if (issued.DeliveryFailed || issued.Challenge is null)
    {
        return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
    }

    return Results.Ok(new { challengeId = issued.Challenge.Id });
}).RequireAuthorization().AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapPost("/api/auth/password-reset/start", async (PasswordResetStartRequest request, PasswordResetService service, CancellationToken cancellationToken) =>
{
    var result = await service.StartAsync(request.Email, cancellationToken);
    // Keep the response identical for unknown, ineligible, throttled and
    // delivery-failed addresses so the endpoint cannot be used to enumerate accounts.
    var opaqueChallengeId = result.ChallengeId == Guid.Empty ? Guid.NewGuid() : result.ChallengeId;
    return Results.Ok(new { accepted = true, challengeId = opaqueChallengeId });
}).AllowAnonymous().RequireRateLimiting("auth").AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapPost("/api/auth/password-reset/verify", async (PasswordResetVerifyRequest request, PasswordResetService service, CancellationToken cancellationToken) =>
{
    var result = await service.VerifyAsync(request.ChallengeId, request.Code, cancellationToken);
    if (result.LockedUntil is not null && !result.Accepted)
    {
        return Results.Json(
            new { code = "locked", message = "Account locked.", lockedUntil = result.LockedUntil, retryAfterSeconds = result.RetryAfterSeconds },
            statusCode: StatusCodes.Status423Locked);
    }

    if (!result.Accepted || result.Token is null)
    {
        return Results.Unauthorized();
    }

    return Results.Ok(new { resetToken = result.Token });
}).AllowAnonymous().RequireRateLimiting("auth").AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapPost("/api/auth/password-reset/complete", async (PasswordResetCompleteRequest request, PasswordResetService service, CancellationToken cancellationToken) =>
{
    var result = await service.CompleteAsync(request.ResetToken, request.NewPassword, cancellationToken);
    if (result.LockedUntil is not null)
    {
        return Results.Json(
            new { code = "locked", message = "Account locked.", lockedUntil = result.LockedUntil, retryAfterSeconds = result.RetryAfterSeconds },
            statusCode: StatusCodes.Status423Locked);
    }

    if (!result.Accepted)
    {
        return Results.BadRequest(new { message = result.Error ?? "Unable to reset the password." });
    }

    return Results.Ok(new { passwordReset = true });
}).AllowAnonymous().RequireRateLimiting("auth").AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapGet("/api/auth/session", async (AuthenticationSessionService sessions, CancellationToken cancellationToken) =>
{
    var snapshot = await sessions.SnapshotAsync(cancellationToken);
    if (snapshot is null)
    {
        return Results.Unauthorized();
    }

    return Results.Ok(snapshot);
}).RequireAuthorization();

app.MapGet("/api/transactions/posting-options", async (HttpContext context, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.View, cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await posting.GetPostingOptionsAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/transactions/loan-early-settlement-quote", async (HttpContext context, Guid loanAccountId, DateOnly valueDate, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var loan = await db.LoanAccounts.AsNoTracking().FirstOrDefaultAsync(l => l.Id == loanAccountId && l.InstitutionId == scope.InstitutionId, cancellationToken);
    if (loan is null) return Results.NotFound();
    var outstandingPrincipal = loan.DisbursedPrincipalMinorUnits - loan.RepaidPrincipalMinorUnits;
    var accruedInterest = loan.AccruedInterestMinorUnits;
    var schedules = await db.LoanScheduleInstallments.AsNoTracking()
        .Where(s => s.InstitutionId == scope.InstitutionId && s.LoanAccountId == loanAccountId && s.DueDate <= valueDate)
        .ToListAsync(cancellationToken);
    var scheduledUnpaid = schedules.Sum(s => s.InterestDueMinorUnits - s.InterestPaidMinorUnits);
    var additional = scheduledUnpaid - loan.AccruedInterestMinorUnits - loan.SuspendedInterestMinorUnits;
    if (additional > 0) accruedInterest = checked(accruedInterest + additional);
    return Results.Ok(new { outstandingPrincipal, accruedInterest, totalPayoff = outstandingPrincipal + accruedInterest, valueDate });
}).RequireAuthorization();

app.MapGet("/api/transactions/loan-repayment-quote", async (HttpContext context, Guid loanAccountId, long amountMinorUnits, DateOnly valueDate, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.Create, cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await posting.GetLoanRepaymentQuoteAsync(scope, loanAccountId, amountMinorUnits, valueDate, cancellationToken);
    return result.Quote is null ? Results.BadRequest(new { message = result.Error }) : Results.Ok(result.Quote);
}).RequireAuthorization();

app.MapPost("/api/transactions", async (HttpContext context, CreateTransactionRequest input, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.Create, cancellationToken);
    if (scope is null) return Results.Forbid();
    var branchId = await GetAssignedBranchAsync(db, scope, cancellationToken);
    if (!scope.Allows(branchId)) return Results.Forbid();
    var result = await posting.CreateAsync(scope, branchId!.Value, input, cancellationToken);
    return result.Transaction is null
        ? Results.Json(new { message = result.Error }, statusCode: result.StatusCode)
        : Results.Created($"/api/transactions/{result.Transaction.Id}", TransactionView.From(result.Transaction));
}).RequireAuthorization().RequireRateLimiting("financial");

app.MapPost("/api/transactions/{id:guid}/submit", async (HttpContext context, Guid id, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.Create, cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await posting.SubmitAsync(scope, id, cancellationToken);
    return result.Transaction is null
        ? Results.Json(new { message = result.Error }, statusCode: result.StatusCode)
        : Results.Ok(TransactionView.From(result.Transaction));
}).RequireAuthorization().RequireRateLimiting("financial").AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapPost("/api/transactions/{id:guid}/approve", async (HttpContext context, Guid id, ApproveTransactionRequest input, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.Approve, cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await posting.ApproveAsync(scope, id, input.Reason, cancellationToken);
    return result.Transaction is null
        ? Results.Json(new { message = result.Error }, statusCode: result.StatusCode)
        : Results.Ok(TransactionView.From(result.Transaction));
}).RequireAuthorization().RequireRateLimiting("financial").AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapPost("/api/transactions/{id:guid}/reject", async (HttpContext context, Guid id, ApproveTransactionRequest input, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.Approve, cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await posting.RejectAsync(scope, id, input.Reason, cancellationToken);
    return result.Transaction is null
        ? Results.Json(new { message = result.Error }, statusCode: result.StatusCode)
        : Results.Ok(TransactionView.From(result.Transaction));
}).RequireAuthorization().RequireRateLimiting("financial").AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapPost("/api/transactions/{id:guid}/reverse", async (HttpContext context, Guid id, ReverseTransactionRequest input, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.Reverse, cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await posting.ReverseAsync(scope, id, input.Reason, input.IdempotencyKey, cancellationToken);
    return result.Transaction is null
        ? Results.Json(new { message = result.Error }, statusCode: result.StatusCode)
        : Results.Ok(TransactionView.From(result.Transaction));
}).RequireAuthorization().RequireRateLimiting("financial").AddEndpointFilter<DataAnnotationsEndpointFilter>();

app.MapGet("/api/reports/loan-disbursements", async (HttpContext context, DateOnly? from, DateOnly? to, int? page, int? pageSize, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var reportScope = await ResolveBranchScopeAsync(context, users, grants, "reports.view", cancellationToken);
    var transactionScope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.View, cancellationToken);
    if (reportScope is null || transactionScope is null || reportScope.InstitutionId != transactionScope.InstitutionId)
        return Results.Forbid();
    if (from is null || to is null || from > to || (page ?? 1) < 1 || (pageSize ?? 100) is < 1 or > 500 ||
        (long)((page ?? 1) - 1) * (pageSize ?? 100) > int.MaxValue)
        return Results.BadRequest(new { message = "Enter a valid date range, page and page size." });

    var institutionWide = reportScope.InstitutionWide && transactionScope.InstitutionWide;
    var branches = reportScope.InstitutionWide ? transactionScope.BranchIds :
        transactionScope.InstitutionWide ? reportScope.BranchIds :
        reportScope.BranchIds.Intersect(transactionScope.BranchIds).ToArray();
    var scope = new BranchScope(reportScope.InstitutionId, reportScope.UserId, institutionWide, branches);
    var result = await posting.GetLoanDisbursementsAsync(scope, from.Value, to.Value, page ?? 1, pageSize ?? 100, cancellationToken);
    context.Response.Headers.CacheControl = "no-store";
    return Results.Ok(new
    {
        rows = result.Rows.Select(row => new
        {
            row.Id,
            row.TransactionNumber,
            row.LoanAccountId,
            row.ValueDate,
            row.Currency,
            principalMinorUnits = row.PrincipalMinorUnits.ToString(System.Globalization.CultureInfo.InvariantCulture),
            managementFeeMinorUnits = row.ManagementFeeMinorUnits.ToString(System.Globalization.CultureInfo.InvariantCulture)
        }),
        result.Total,
        result.Page,
        result.PageSize
    });
}).RequireAuthorization();

app.MapGet("/api/transactions", async (HttpContext context, string? status, string? type, string? search, Guid? clientId, Guid? loanAccountId, DateOnly? fromDate, DateOnly? toDate, int? skip, int? take, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.View, cancellationToken);
    if (scope is null) return Results.Forbid();
    if (fromDate.HasValue && toDate.HasValue && fromDate.Value > toDate.Value)
        return Results.BadRequest(new { message = "Start date must be on or before end date." });
    return Results.Ok(await posting.ListAsync(scope, status, type, search, clientId, loanAccountId, fromDate, toDate, skip ?? 0, take ?? 200, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/transactions/requests", async (HttpContext context, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.View, cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await posting.ListAsync(scope, TransactionStatus.PendingApproval, null, null, null, null, null, null, 0, 200, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/journal-lines", async (HttpContext context, Guid? ledgerId, Guid? transactionId, DateOnly? from, DateOnly? to, int? take, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await posting.GetJournalLinesAsync(scope, ledgerId, transactionId, from, to, take ?? 500, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/ledger-statement", async (HttpContext context, Guid? ledgerId, Guid? transactionId, string? groupCode, DateOnly? from, DateOnly? to, DateOnly? postingDate, string? entryType, DateOnly? asOf, int? take, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    if (from.HasValue && to.HasValue && from.Value > to.Value)
        return Results.BadRequest(new { message = "Start date must be on or before end date." });
    return Results.Ok(await posting.GetLedgerStatementAsync(scope, ledgerId, transactionId, groupCode, from, to, postingDate, entryType, asOf, take ?? 5000, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/clients/{id:guid}/audit-events", async (HttpContext context, Guid id, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "clients.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var events = await db.AuditEvents.AsNoTracking()
        .Where(a => a.InstitutionId == user.InstitutionId && a.EntityId == id.ToString())
        .OrderByDescending(a => a.OccurredAt)
        .Take(50)
        .ToListAsync(cancellationToken);
    return Results.Ok(events);
}).RequireAuthorization();

app.MapGet("/api/accounting/trial-balance", async (HttpContext context, DateOnly? fromDate, DateOnly? toDate, DateOnly? asOfDate, TrialBalanceService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null || !scope.InstitutionWide) return Results.Forbid();
    if (fromDate.HasValue && toDate.HasValue && fromDate.Value > toDate.Value)
        return Results.BadRequest(new { message = "Start date must be on or before end date." });
    return Results.Ok(await service.GetAsync(scope.InstitutionId, fromDate, toDate, asOfDate, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/cash-book", async (HttpContext context, DateOnly? fromDate, DateOnly? toDate, bool? cashOnly, CashBookService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null || !scope.InstitutionWide) return Results.Forbid();
    var to = toDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
    var from = fromDate ?? new DateOnly(to.Year, 1, 1);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, from, to, cashOnly ?? false, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/general-ledger-book", async (HttpContext context, DateOnly? fromDate, DateOnly? toDate, GeneralLedgerBookService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null || !scope.InstitutionWide) return Results.Forbid();
    var to = toDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
    var from = fromDate ?? new DateOnly(to.Year, 1, 1);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, from, to, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/cash-flow-statement", async (HttpContext context, DateOnly? fromDate, DateOnly? toDate, CashFlowStatementService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null || !scope.InstitutionWide) return Results.Forbid();
    var to = toDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
    var from = fromDate ?? new DateOnly(to.Year, 1, 1);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, from, to, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/corporate-tax-statement", async (HttpContext context, DateOnly? fromDate, DateOnly? toDate, CorporateTaxStatementService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null || !scope.InstitutionWide) return Results.Forbid();
    var to = toDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, to, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/accrued-installments/options", async (HttpContext context, EnterpriseDbContext db, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var branchesQuery = db.Branches.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId && x.IsActive);
    if (!scope.InstitutionWide) branchesQuery = branchesQuery.Where(x => scope.BranchIds.Contains(x.Id));
    var branchOptions = await branchesQuery.OrderBy(x => x.Name)
        .Select(x => new { value = x.Id.ToString(), label = x.Name }).ToListAsync(cancellationToken);
    var productOptions = await db.LoanProducts.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId)
        .OrderBy(x => x.Name).Select(x => new { value = x.Id.ToString(), label = x.Name }).ToListAsync(cancellationToken);
    var loans = await db.LoanAccounts.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId).ToListAsync(cancellationToken);
    var officerOptions = loans.Where(x => x.LoanOfficerId != Guid.Empty).GroupBy(x => x.LoanOfficerId)
        .Select(g => new { value = g.Key.ToString(), label = g.Select(x => x.LoanOfficerName).FirstOrDefault(name => !string.IsNullOrWhiteSpace(name)) ?? "Unnamed officer" })
        .OrderBy(x => x.label).ToArray();
    var groupIds = await db.Clients.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId && x.GroupId.HasValue)
        .Select(x => x.GroupId!.Value).Distinct().ToArrayAsync(cancellationToken);
    var groupOptions = await db.MemberGroups.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId &&
            (scope.InstitutionWide || (x.BranchId.HasValue && scope.BranchIds.Contains(x.BranchId.Value))))
        .OrderBy(x => x.Name).Select(x => new { value = x.Id.ToString(), label = x.Name }).ToListAsync(cancellationToken);
    var regionOptions = await branchesQuery.Where(x => x.Region != "").Select(x => x.Region).Distinct()
        .OrderBy(x => x).Select(x => new { value = x, label = x }).ToListAsync(cancellationToken);
    return Results.Ok(new { loanOfficerId = officerOptions, productId = productOptions, branchId = branchOptions, groupId = groupOptions, region = regionOptions });
}).RequireAuthorization();

app.MapGet("/api/reports/deferred-interest/options", async (HttpContext context, EnterpriseDbContext db, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var branchesQuery = db.Branches.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId && x.IsActive);
    if (!scope.InstitutionWide) branchesQuery = branchesQuery.Where(x => scope.BranchIds.Contains(x.Id));
    var branchOptions = await branchesQuery.OrderBy(x => x.Name)
        .Select(x => new { value = x.Id.ToString(), label = x.Name }).ToListAsync(cancellationToken);
    var productOptions = await db.LoanProducts.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId)
        .OrderBy(x => x.Name).Select(x => new { value = x.Id.ToString(), label = x.Name }).ToListAsync(cancellationToken);
    var loans = await db.LoanAccounts.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId).ToListAsync(cancellationToken);
    var officerOptions = loans.Where(x => x.LoanOfficerId != Guid.Empty).GroupBy(x => x.LoanOfficerId)
        .Select(g => new { value = g.Key.ToString(), label = g.Select(x => x.LoanOfficerName).FirstOrDefault(name => !string.IsNullOrWhiteSpace(name)) ?? "Unnamed officer" })
        .OrderBy(x => x.label).ToArray();
    var groupOptions = await db.MemberGroups.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId &&
            (scope.InstitutionWide || (x.BranchId.HasValue && scope.BranchIds.Contains(x.BranchId.Value))))
        .OrderBy(x => x.Name).Select(x => new { value = x.Id.ToString(), label = x.Name }).ToListAsync(cancellationToken);
    var regionOptions = await branchesQuery.Where(x => x.Region != "").Select(x => x.Region).Distinct()
        .OrderBy(x => x).Select(x => new { value = x, label = x }).ToListAsync(cancellationToken);
    return Results.Ok(new { loanOfficerId = officerOptions, productId = productOptions, branchId = branchOptions, groupId = groupOptions, region = regionOptions });
}).RequireAuthorization();

app.MapGet("/api/reports/deferred-interest", async (HttpContext context, DeferredInterestReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/expected-loan-repayments", async (HttpContext context, DateOnly? fromDate, DateOnly? toDate, ExpectedLoanRepaymentsReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var from = fromDate ?? DateOnly.FromDateTime(DateTime.Today.AddMonths(-1));
    var to = toDate ?? DateOnly.FromDateTime(DateTime.Today);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, from, to, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/expected-payment-by-date", async (HttpContext context, DateOnly? fromDate, DateOnly? toDate, ExpectedPaymentByDateReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var from = fromDate ?? DateOnly.FromDateTime(DateTime.Today.AddMonths(-1));
    var to = toDate ?? DateOnly.FromDateTime(DateTime.Today);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, from, to, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/expected-repayment", async (HttpContext context, DateOnly? fromDate, DateOnly? toDate, ExpectedRepaymentReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var from = fromDate ?? DateOnly.FromDateTime(DateTime.Today.AddMonths(-1));
    var to = toDate ?? DateOnly.FromDateTime(DateTime.Today);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, from, to, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/loan-repayment-schedule", async (HttpContext context, LoanRepaymentScheduleReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/loan-officer-income", async (HttpContext context, LoanOfficerIncomeReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/loan-insurance", async (HttpContext context, LoanInsuranceReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/fee-status", async (HttpContext context, FeeStatusReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/guarantors", async (HttpContext context, GuarantorsReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/issued-loans-and-arrears", async (HttpContext context, IssuedLoansAndArrearsReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/loan-disbursement", async (HttpContext context, LoanDisbursementReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/loan-repayment", async (HttpContext context, LoanRepaymentReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/portfolio-risk", async (HttpContext context, PortfolioRiskReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/risk-classification-of-assets", async (HttpContext context, RiskClassificationOfAssetsReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/summarized-portfolio-at-risk", async (HttpContext context, SummarizedPortfolioAtRiskReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/transaction", async (HttpContext context, string? type, string? category, bool? feeOnly, TransactionReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, type, category, feeOnly ?? false, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/paid-off-loans", async (HttpContext context, PaidOffLoansReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/written-off-loan", async (HttpContext context, WrittenOffLoanReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp01", async (HttpContext context, DateOnly? asOfDate, Msp01ReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var date = asOfDate ?? DateOnly.FromDateTime(DateTime.Today);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, date, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp02", async (HttpContext context, DateOnly? asOfDate, Msp02ReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var date = asOfDate ?? DateOnly.FromDateTime(DateTime.Today);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, date, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp03-mfi", async (HttpContext context, int? year, int? quarter, Msp03MfiReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var y = year ?? DateTime.Today.Year;
    var q = quarter ?? 4;
    return Results.Ok(await service.GetAsync(scope.InstitutionId, y, q, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp03-type1", async (HttpContext context, DateOnly? asOfDate, Msp03Type1ReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var date = asOfDate ?? DateOnly.FromDateTime(DateTime.Today);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, date, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp03-type2", async (HttpContext context, DateOnly? asOfDate, Msp03Type2ReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var date = asOfDate ?? DateOnly.FromDateTime(DateTime.Today);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, date, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp04-mfi", async (HttpContext context, int? year, int? quarter, Msp04MfiReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var y = year ?? DateTime.Today.Year;
    var q = quarter ?? 4;
    return Results.Ok(await service.GetAsync(scope.InstitutionId, y, q, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp04", async (HttpContext context, DateOnly? asOfDate, Msp04ReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var date = asOfDate ?? DateOnly.FromDateTime(DateTime.Today);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, date, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp05", async (HttpContext context, DateOnly? asOfDate, Msp05ReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var date = asOfDate ?? DateOnly.FromDateTime(DateTime.Today);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, date, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp06", async (HttpContext context, DateOnly? asOfDate, Msp06ReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var date = asOfDate ?? DateOnly.FromDateTime(DateTime.Today);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, date, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp07", async (HttpContext context, DateOnly? asOfDate, Msp07ReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var date = asOfDate ?? DateOnly.FromDateTime(DateTime.Today);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, date, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp08", async (HttpContext context, DateOnly? asOfDate, Msp08ReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var date = asOfDate ?? DateOnly.FromDateTime(DateTime.Today);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, date, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp09-mfi", async (HttpContext context, int? year, int? quarter, Msp09MfiReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var y = year ?? DateTime.Today.Year;
    var q = quarter ?? 4;
    return Results.Ok(await service.GetAsync(scope.InstitutionId, y, q, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp10-mfi", async (HttpContext context, int? year, int? quarter, Msp10MfiReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var y = year ?? DateTime.Today.Year;
    var q = quarter ?? 4;
    return Results.Ok(await service.GetAsync(scope.InstitutionId, y, q, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp09", async (HttpContext context, DateOnly? asOfDate, Msp09ReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var date = asOfDate ?? DateOnly.FromDateTime(DateTime.Today);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, date, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp10", async (HttpContext context, DateOnly? asOfDate, Msp10ReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var date = asOfDate ?? DateOnly.FromDateTime(DateTime.Today);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, date, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/msp05-mfi", async (HttpContext context, int? year, int? quarter, Msp05MfiReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var y = year ?? DateTime.Today.Year;
    var q = quarter ?? 4;
    return Results.Ok(await service.GetAsync(scope.InstitutionId, y, q, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/reports/loan-filter-options", async (HttpContext context, EnterpriseDbContext db, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var branchesQuery = db.Branches.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId && x.IsActive);
    if (!scope.InstitutionWide) branchesQuery = branchesQuery.Where(x => scope.BranchIds.Contains(x.Id));
    var branchOptions = await branchesQuery.OrderBy(x => x.Name)
        .Select(x => new { value = x.Id.ToString(), label = x.Name }).ToListAsync(cancellationToken);
    var productOptions = await db.LoanProducts.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId)
        .OrderBy(x => x.Name).Select(x => new { value = x.Id.ToString(), label = x.Name }).ToListAsync(cancellationToken);
    var loans = await db.LoanAccounts.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId).ToListAsync(cancellationToken);
    var officerOptions = loans.Where(x => x.LoanOfficerId != Guid.Empty).GroupBy(x => x.LoanOfficerId)
        .Select(g => new { value = g.Key.ToString(), label = g.Select(x => x.LoanOfficerName).FirstOrDefault(name => !string.IsNullOrWhiteSpace(name)) ?? "Unnamed officer" })
        .OrderBy(x => x.label).ToArray();
    var groupOptions = await db.MemberGroups.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId &&
            (scope.InstitutionWide || (x.BranchId.HasValue && scope.BranchIds.Contains(x.BranchId.Value))))
        .OrderBy(x => x.Name).Select(x => new { value = x.Id.ToString(), label = x.Name }).ToListAsync(cancellationToken);
    var regionOptions = await branchesQuery.Where(x => x.Region != "").Select(x => x.Region).Distinct()
        .OrderBy(x => x).Select(x => new { value = x, label = x }).ToListAsync(cancellationToken);
    return Results.Ok(new { loanOfficerId = officerOptions, productId = productOptions, branchId = branchOptions, groupId = groupOptions, region = regionOptions });
}).RequireAuthorization();

app.MapGet("/api/reports/transaction-filter-options", async (HttpContext context, EnterpriseDbContext db, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var branchesQuery = db.Branches.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId && x.IsActive);
    if (!scope.InstitutionWide) branchesQuery = branchesQuery.Where(x => scope.BranchIds.Contains(x.Id));
    var branches = await branchesQuery.OrderBy(x => x.Name).ToListAsync(cancellationToken);
    var branchOptions = branches.Select(x => new { value = x.Name, label = x.Name }).DistinctBy(x => x.value).ToList();
    var regionOptions = branches.Where(x => !string.IsNullOrWhiteSpace(x.Region)).Select(x => x.Region).Distinct().OrderBy(x => x)
        .Select(x => new { value = x, label = x }).ToList();
    var groupOptions = await db.MemberGroups.AsNoTracking()
        .Where(x => x.InstitutionId == scope.InstitutionId && (scope.InstitutionWide || (x.BranchId.HasValue && scope.BranchIds.Contains(x.BranchId.Value))))
        .OrderBy(x => x.Name).Select(x => x.Name).Distinct()
        .Select(x => new { value = x, label = x }).ToListAsync(cancellationToken);
    var loansQuery = db.LoanAccounts.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId);
    if (!scope.InstitutionWide) loansQuery = loansQuery.Where(x => x.BranchId.HasValue && scope.BranchIds.Contains(x.BranchId.Value));
    var loans = await loansQuery.Select(x => new { x.AccountNumber, x.LoanOfficerName }).ToListAsync(cancellationToken);
    var loanOfficerOptions = loans.Where(x => !string.IsNullOrWhiteSpace(x.LoanOfficerName))
        .Select(x => x.LoanOfficerName).Distinct().OrderBy(x => x)
        .Select(x => new { value = x, label = x }).ToList();
    var clientsQuery = db.Clients.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId);
    if (!scope.InstitutionWide) clientsQuery = clientsQuery.Where(x => x.BranchId.HasValue && scope.BranchIds.Contains(x.BranchId.Value));
    var clientsList = await clientsQuery.Select(x => new { x.Id, x.ReferenceNo }).ToListAsync(cancellationToken);
    var clientIds = clientsList.Select(x => x.Id).ToHashSet();
    var savingsAccounts = await db.SavingsAccounts.AsNoTracking()
        .Where(x => x.InstitutionId == scope.InstitutionId && (scope.InstitutionWide || clientIds.Contains(x.ClientId)))
        .Select(x => x.AccountNumber).ToListAsync(cancellationToken);
    var accountNumberOptions = loans.Select(x => x.AccountNumber).Concat(savingsAccounts)
        .Where(x => !string.IsNullOrWhiteSpace(x)).Distinct().OrderBy(x => x)
        .Select(x => new { value = x, label = x }).ToList();
    var memberIdOptions = clientsList.Where(x => !string.IsNullOrWhiteSpace(x.ReferenceNo))
        .Select(x => x.ReferenceNo).Distinct().OrderBy(x => x)
        .Select(x => new { value = x, label = x }).ToList();
    var feeNameOptions = await db.FinancialTransactions.AsNoTracking()
        .Where(x => x.InstitutionId == scope.InstitutionId && (scope.InstitutionWide || (x.BranchId.HasValue && scope.BranchIds.Contains(x.BranchId.Value))) && x.Channel != "")
        .Select(x => x.Channel).Distinct().OrderBy(x => x)
        .Select(x => new { value = x, label = x }).ToListAsync(cancellationToken);
    var staffUsers = await db.Users.AsNoTracking()
        .Where(u => u.InstitutionId == scope.InstitutionId)
        .Select(u => string.IsNullOrWhiteSpace(u.FullName) ? (u.UserName ?? u.Email ?? "") : u.FullName)
        .ToListAsync(cancellationToken);
    var reversalUserOptions = staffUsers.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct().OrderBy(x => x)
        .Select(x => new { value = x, label = x }).ToList();
    return Results.Ok(new
    {
        branch = branchOptions,
        region = regionOptions,
        group = groupOptions,
        loanOfficer = loanOfficerOptions,
        origin = feeNameOptions,
        reversalUser = reversalUserOptions,
        accountNumber = accountNumberOptions,
        memberId = memberIdOptions,
    });
}).RequireAuthorization();

app.MapGet("/api/reports/savings-filter-options", async (HttpContext context, EnterpriseDbContext db, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var branchesQuery = db.Branches.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId && x.IsActive);
    if (!scope.InstitutionWide) branchesQuery = branchesQuery.Where(x => scope.BranchIds.Contains(x.Id));
    var branches = await branchesQuery.OrderBy(x => x.Name).ToListAsync(cancellationToken);
    var branchOptions = branches.Select(x => new { value = x.Name, label = x.Name }).DistinctBy(x => x.value).ToList();
    var regionOptions = branches.Where(x => !string.IsNullOrWhiteSpace(x.Region)).Select(x => x.Region).Distinct().OrderBy(x => x)
        .Select(x => new { value = x, label = x }).ToList();
    var products = await db.SavingsProducts.AsNoTracking().Where(x => x.InstitutionId == scope.InstitutionId)
        .Select(x => new { x.Name, x.Type }).ToListAsync(cancellationToken);
    var productNameOptions = products.Where(x => !string.IsNullOrWhiteSpace(x.Name)).Select(x => x.Name).Distinct().OrderBy(x => x)
        .Select(x => new { value = x, label = x }).ToList();
    var savingProductTypeOptions = products.Where(x => !string.IsNullOrWhiteSpace(x.Type)).Select(x => x.Type).Distinct().OrderBy(x => x)
        .Select(x => new { value = x, label = x }).ToList();
    var groupOptions = await db.MemberGroups.AsNoTracking()
        .Where(x => x.InstitutionId == scope.InstitutionId && (scope.InstitutionWide || (x.BranchId.HasValue && scope.BranchIds.Contains(x.BranchId.Value))))
        .OrderBy(x => x.Name).Select(x => x.Name).Distinct()
        .Select(x => new { value = x, label = x }).ToListAsync(cancellationToken);
    var staffUsers = await db.Users.AsNoTracking()
        .Where(u => u.InstitutionId == scope.InstitutionId)
        .Select(u => string.IsNullOrWhiteSpace(u.FullName) ? (u.UserName ?? u.Email ?? "") : u.FullName)
        .ToListAsync(cancellationToken);
    var managerOptions = staffUsers.Where(x => !string.IsNullOrWhiteSpace(x)).Distinct().OrderBy(x => x)
        .Select(x => new { value = x, label = x }).ToList();
    return Results.Ok(new
    {
        productName = productNameOptions,
        manager = managerOptions,
        branch = branchOptions,
        type = savingProductTypeOptions,
        group = groupOptions,
        region = regionOptions,
    });
}).RequireAuthorization();

app.MapGet("/api/reports/accrued-installments", async (HttpContext context, DateOnly? fromDate, DateOnly? toDate, AccruedInstallmentsReportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var to = toDate ?? DateOnly.FromDateTime(DateTime.UtcNow);
    var from = fromDate ?? to.AddDays(-30);
    return Results.Ok(await service.GetAsync(scope.InstitutionId, from, to, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/owner-equity", async (HttpContext context, DateOnly? asOfDate, OwnerEquityService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null || !scope.InstitutionWide) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, asOfDate ?? DateOnly.FromDateTime(DateTime.UtcNow), cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/income-statement", async (HttpContext context, DateOnly? asOfDate, IncomeStatementService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null || !scope.InstitutionWide) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, asOfDate ?? DateOnly.FromDateTime(DateTime.UtcNow), cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/financial-position", async (HttpContext context, DateOnly? asOfDate, FinancialPositionService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null || !scope.InstitutionWide) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, asOfDate ?? DateOnly.FromDateTime(DateTime.UtcNow), cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/monthly-trial-balance", async (HttpContext context, int? year, int? month, MonthlyTrialBalanceService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null || !scope.InstitutionWide) return Results.Forbid();
    var now = DateTime.UtcNow;
    return Results.Ok(await service.GetAsync(scope.InstitutionId, year ?? now.Year, month ?? now.Month, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/notes-of-account", async (HttpContext context, DateOnly? asOfDate, NotesOfAccountService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null || !scope.InstitutionWide) return Results.Forbid();
    return Results.Ok(await service.GetAsync(scope.InstitutionId, asOfDate ?? DateOnly.FromDateTime(DateTime.UtcNow), cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/reconciliation", async (HttpContext context, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null || !scope.InstitutionWide) return Results.Forbid();
    return Results.Ok(await posting.GetReconciliationAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/accounting/loan-reconciliation", async (HttpContext context, TransactionPostingService posting, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.view", cancellationToken);
    if (scope is null || !scope.InstitutionWide) return Results.Forbid();
    return Results.Ok(await posting.GetLoanReconciliationAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/imports/transactions/template", async (HttpContext context, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.ImportView, cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.File(Encoding.UTF8.GetBytes(TransactionImportService.Template), "text/csv", "transaction-import-template.csv");
}).RequireAuthorization();

app.MapPost("/api/imports/transactions", async (HttpContext context, IFormFile file, TransactionImportService imports, UserManager<StaffUser> users, RoleGrantReader grants, EnterpriseDbContext db, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.ImportCreate, cancellationToken);
    if (scope is null) return Results.Forbid();
    var branchId = await GetAssignedBranchAsync(db, scope, cancellationToken);
    if (!scope.Allows(branchId)) return Results.Forbid();
    var (bytes, readError, readStatusCode) = await UploadSecurityValidator.ReadBoundedFormFileAsync(
        file, UploadSecurityValidator.MaxCsvImportSizeBytes, cancellationToken);
    if (bytes is null)
        return Results.Json(new { message = readError }, statusCode: readStatusCode);
    var validation = UploadSecurityValidator.ValidateCsvImport(file.FileName, file.ContentType, bytes);
    if (!validation.Success)
        return Results.Json(new { message = validation.Error }, statusCode: validation.StatusCode);
    var (batch, error) = await imports.PreviewAsync(scope, branchId!.Value, validation.SanitizedFileName, bytes, cancellationToken);
    return batch is null
        ? Results.BadRequest(new { message = error })
        : Results.Created($"/api/imports/transactions/{batch.Id}", await imports.GetAsync(scope, batch.Id, cancellationToken));
}).RequireAuthorization();

app.MapMethods("/api/imports/transactions/{batchId:guid}/rows/{rowId:guid}", new[] { "PATCH" }, async (HttpContext context, Guid batchId, Guid rowId, UpdateImportRowRequest? input, TransactionImportService imports, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.ImportCreate, cancellationToken);
    if (scope is null) return Results.Forbid();
    if (input is null) return Results.BadRequest(new { message = "A correction payload is required." });
    if (input.AmountMinorUnits is <= 0)
        return Results.BadRequest(new { message = "Amount must be a positive whole number of minor units." });
    if (input.ValueDate is not null && !DateOnly.TryParse(input.ValueDate, out _))
        return Results.BadRequest(new { message = "Value date is invalid." });
    var hasCorrection =
        input.SourceReference is not null || input.Type is not null || input.Category is not null ||
        input.AmountMinorUnits is not null || input.Currency is not null || input.DebitLedgerCode is not null ||
        input.CreditLedgerCode is not null || input.ValueDate is not null || input.Reference is not null ||
        input.Narration is not null || input.FeeMinorUnits is not null || input.TaxMinorUnits is not null;
    if (!hasCorrection) return Results.BadRequest(new { message = "At least one editable field is required." });

    var (batch, error, statusCode) = await imports.UpdateRowAsync(
        scope, batchId, rowId, input, cancellationToken);
    return batch is null
        ? Results.Json(new { message = error }, statusCode: statusCode)
        : Results.Ok(batch);
}).RequireAuthorization();

app.MapPost("/api/imports/transactions/{id:guid}/execute", async (HttpContext context, Guid id, TransactionImportService imports, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.ImportExecute, cancellationToken);
    if (scope is null) return Results.Forbid();
    var (batch, error) = await imports.ExecuteAsync(scope, id, cancellationToken);
    if (batch is null) return Results.Json(new { message = error }, statusCode: 404);
    if (error is not null) return Results.Json(new { message = error }, statusCode: 409);
    return Results.Ok(await imports.GetAsync(scope, batch.Id, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/imports/transactions", async (HttpContext context, string? status, int? take, TransactionImportService imports, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.ImportView, cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await imports.ListAsync(scope, status, take ?? 100, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/imports/transactions/{id:guid}", async (HttpContext context, Guid id, TransactionImportService imports, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, TransactionPermissions.ImportView, cancellationToken);
    if (scope is null) return Results.Forbid();
    var batch = await imports.GetAsync(scope, id, cancellationToken);
    return batch is null ? Results.NotFound() : Results.Ok(batch);
}).RequireAuthorization();

app.MapGet("/api/term-deposit-products", async (HttpContext context, [FromServices] TermDepositService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "savings.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.ListProductsAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/term-deposit-products", async (HttpContext context, [FromBody] TermDepositProductRequest input, [FromServices] TermDepositService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "settings.product.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.CreateProductAsync(scope, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/term-deposit-accounts", async (HttpContext context, [FromServices] TermDepositService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "savings.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.ListAccountsAsync(scope, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/term-deposit-accounts", async (HttpContext context, [FromBody] OpenTermDepositRequest input, [FromServices] TermDepositService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "savings.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.OpenAccountAsync(scope, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/term-deposit-accounts/{id:guid}/accrue", async (HttpContext context, Guid id, DateOnly? asOfDate, [FromServices] TermDepositService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "accounting.entries.create", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.AccrueDailyAsync(scope, id, asOfDate ?? DateOnly.FromDateTime(DateTime.UtcNow), cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/term-deposit-accounts/{id:guid}/mature", async (HttpContext context, Guid id, [FromBody] TermDepositSettlementRequest input, [FromServices] TermDepositService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "savings.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.MatureAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/term-deposit-accounts/{id:guid}/close-premature", async (HttpContext context, Guid id, [FromBody] TermDepositSettlementRequest input, [FromServices] TermDepositService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "savings.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.ClosePrematureAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/term-deposit-accounts/{id:guid}/installments/pay", async (HttpContext context, Guid id, [FromBody] PayRecurringInstallmentRequest input, [FromServices] TermDepositService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "savings.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.PayRecurringInstallmentAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/mobile-money/collections", async (HttpContext context, [FromBody] InitiateMobileMoneyCollectionRequest input, [FromServices] MobileMoneyOrchestrationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "transactions.create", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.InitiateCollectionAsync(scope, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Transaction, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/mobile-money/transactions", async (HttpContext context, int? limit, [FromServices] MobileMoneyOrchestrationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "transactions.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var items = await service.ListAsync(scope, limit ?? 50, cancellationToken);
    return Results.Ok(items.Select(MobileMoneyTransactionSummaryView.From).ToList());
}).RequireAuthorization();

app.MapPost("/api/mobile-money/disbursements", async (HttpContext context, [FromBody] InitiateMobileMoneyDisbursementRequest input, [FromServices] MobileMoneyOrchestrationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.disburse", cancellationToken)
        ?? await ResolveBranchScopeAsync(context, users, grants, "transactions.approve", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.InitiateDisbursementAsync(scope, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Transaction, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/mobile-money/transactions/{id:guid}/simulate-callback", async (HttpContext context, Guid id, [FromBody] SimulateMobileMoneyCallbackRequest input, [FromServices] MobileMoneyOrchestrationService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "transactions.create", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.SimulateSandboxCallbackAsync(scope, id, input.Status, cancellationToken);
    return result.Success
        ? Results.Json(new { accepted = true, alreadyProcessed = result.AlreadyProcessed, transaction = result.Transaction }, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/settings/service-providers", async (HttpContext context, string? category, [FromServices] ServiceProviderService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "settings.service.view", cancellationToken)
        ?? await ResolveBranchScopeAsync(context, users, grants, "settings.organisation.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.ListAsync(scope.InstitutionId, category, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/settings/service-providers", async (HttpContext context, [FromBody] UpsertServiceProviderRequest input, [FromServices] ServiceProviderService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "settings.service.edit", cancellationToken)
        ?? await ResolveBranchScopeAsync(context, users, grants, "settings.organisation.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.UpsertAsync(scope, null, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPut("/api/settings/service-providers/{id:guid}", async (HttpContext context, Guid id, [FromBody] UpsertServiceProviderRequest input, [FromServices] ServiceProviderService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "settings.service.edit", cancellationToken)
        ?? await ResolveBranchScopeAsync(context, users, grants, "settings.organisation.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.UpsertAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapDelete("/api/settings/service-providers/{id:guid}", async (HttpContext context, Guid id, [FromServices] ServiceProviderService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "settings.service.delete", cancellationToken)
        ?? await ResolveBranchScopeAsync(context, users, grants, "settings.organisation.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.DeleteAsync(scope, id, cancellationToken);
    return result.Success
        ? Results.Ok(new { deleted = true })
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/settings/service-providers/{id:guid}/test", async (HttpContext context, Guid id, [FromServices] ServiceProviderService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "settings.service.edit", cancellationToken)
        ?? await ResolveBranchScopeAsync(context, users, grants, "settings.organisation.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.TestConnectionAsync(scope, id, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/auto-debit/rules", async (HttpContext context, EnterpriseDbContext db, CoaContractService coaContracts, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var raw = await db.StandingInstructions.AsNoTracking()
        .Where(s => s.InstitutionId == scope.InstitutionId)
        .OrderByDescending(s => s.CreatedAt)
        .ToListAsync(cancellationToken);
    var scoped = scope.InstitutionWide ? raw : raw.Where(s => scope.Allows(s.BranchId)).ToList();
    var loanIds = scoped.Select(s => s.LoanAccountId).Distinct().ToList();
    var loans = await db.LoanAccounts.AsNoTracking()
        .Where(l => l.InstitutionId == scope.InstitutionId && loanIds.Contains(l.Id))
        .ToDictionaryAsync(l => l.Id, cancellationToken);
    var rules = scoped.Select(s =>
    {
        var loan = loans.GetValueOrDefault(s.LoanAccountId);
        return new
        {
            s.Id,
            s.LoanAccountId,
            accountNumber = loan?.AccountNumber ?? "",
            memberName = loan?.MemberName ?? "",
            s.SourceSavingsAccountId,
            s.SourceAccount,
            s.SourceProduct,
            s.Rule,
            s.AmountMinorUnits,
            s.Frequency,
            s.Interval,
            s.NextExecutionDate,
            s.ConsentReference,
            s.Status,
            s.ExecutionCount,
            s.LastExecutedAt,
            s.CreatedAt,
        };
    }).ToList();
    var principalLedgers = await coaContracts.ListEligibleLedgersAsync(scope.InstitutionId, "REPAYMENT", "Principal", cancellationToken);
    return Results.Ok(new { rules, principalLedgers });
}).RequireAuthorization();

app.MapPut("/api/auto-debit/rules/{id:guid}/status", async (HttpContext context, Guid id, [FromBody] Dictionary<string, string> body, EnterpriseDbContext db, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var si = await db.StandingInstructions.SingleOrDefaultAsync(s => s.Id == id && s.InstitutionId == scope.InstitutionId, cancellationToken);
    if (si is null) return Results.NotFound();
    if (!scope.Allows(si.BranchId)) return Results.Forbid();
    var nextStatus = (body.GetValueOrDefault("status") ?? "").Trim();
    if (nextStatus is not ("Active" or "Paused"))
        return Results.BadRequest(new { message = "Status must be Active or Paused." });
    si.Status = nextStatus;
    db.AuditEvents.Add(AuditEvent.Record(
        scope.InstitutionId, scope.UserId, "auto-debit-status-updated", "success", "auto-debit",
        DateTimeOffset.UtcNow, "StandingInstruction", si.Id.ToString(), $"status={nextStatus}"));
    await db.SaveChangesAsync(cancellationToken);
    return Results.Ok(si);
}).RequireAuthorization();

app.MapPost("/api/mobile-money/callbacks/{provider}", async (HttpContext context, string provider, [FromServices] MobileMoneyOrchestrationService service, CancellationToken cancellationToken) =>
{
    const int maxCallbackBytes = 65_536;
    if (context.Request.ContentLength is > maxCallbackBytes)
        return Results.StatusCode(StatusCodes.Status413PayloadTooLarge);

    using var ms = new MemoryStream();
    var buffer = new byte[8192];
    var totalRead = 0;
    while (true)
    {
        var remaining = maxCallbackBytes - totalRead + 1;
        var read = await context.Request.Body.ReadAsync(buffer.AsMemory(0, Math.Min(buffer.Length, remaining)), cancellationToken);
        if (read == 0) break;
        totalRead += read;
        if (totalRead > maxCallbackBytes)
            return Results.StatusCode(StatusCodes.Status413PayloadTooLarge);
        ms.Write(buffer, 0, read);
    }

    var rawBody = Encoding.UTF8.GetString(ms.ToArray());
    var signature = context.Request.Headers["X-Webhook-Signature"].FirstOrDefault();
    var result = await service.ReconcileCallbackAsync(provider, rawBody, signature, cancellationToken);
    return result.Success
        ? Results.Json(new { accepted = true, alreadyProcessed = result.AlreadyProcessed, status = result.Transaction?.Status }, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).AllowAnonymous().RequireRateLimiting("webhook");

app.MapGet("/api/accounting/outbox/messages", async (HttpContext context, string? status, int? limit, [FromServices] OutboxService outbox, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await outbox.ListAsync(user.InstitutionId, status, limit ?? 50, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/accounting/outbox/retry/{id:guid}", async (HttpContext context, Guid id, [FromServices] OutboxService outbox, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.entries.create", cancellationToken);
    if (user is null) return Results.Forbid();
    var (message, error, statusCode) = await outbox.RetryAsync(user.InstitutionId, id, cancellationToken);
    return message is not null
        ? Results.Ok(message)
        : Results.Json(new { message = error }, statusCode: statusCode);
}).RequireAuthorization();

app.MapGet("/api/collections/summary", async (HttpContext context, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.GetSummaryAsync(scope, cancellationToken));
}).RequireAuthorization();

app.MapGet("/api/collections/cases", async (HttpContext context, string? status, string? priority, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.ListCasesAsync(scope, status, priority, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/collections/cases/sync", async (HttpContext context, [FromBody] SyncDelinquentCasesRequest? input, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.SyncDelinquentCasesAsync(scope, input?.MinDaysPastDue ?? 1, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/collections/cases", async (HttpContext context, [FromBody] CreateCollectionCaseRequest input, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.CreateCaseAsync(scope, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/collections/cases/{id:guid}", async (HttpContext context, Guid id, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.GetCaseDetailAsync(scope, id, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPut("/api/collections/cases/{id:guid}", async (HttpContext context, Guid id, [FromBody] UpdateCollectionCaseRequest input, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.UpdateCaseAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/collections/cases/{id:guid}/activities", async (HttpContext context, Guid id, [FromBody] LogCollectionActivityRequest input, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.LogActivityAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/collections/cases/{id:guid}/promises", async (HttpContext context, Guid id, [FromBody] CreatePromiseToPayRequest input, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.CreatePromiseAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/collections/promises", async (HttpContext context, string? status, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.ListPromisesAsync(scope, status, cancellationToken));
}).RequireAuthorization();

app.MapPut("/api/collections/promises/{id:guid}", async (HttpContext context, Guid id, [FromBody] UpdatePromiseToPayRequest input, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.UpdatePromiseStatusAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/collections/dunning-rules", async (HttpContext context, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    return Results.Ok(await service.ListDunningRulesAsync(scope.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/collections/dunning-rules", async (HttpContext context, [FromBody] UpsertDunningRuleRequest input, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.UpsertDunningRuleAsync(scope, null, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPut("/api/collections/dunning-rules/{id:guid}", async (HttpContext context, Guid id, [FromBody] UpsertDunningRuleRequest input, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.UpsertDunningRuleAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapDelete("/api/collections/dunning-rules/{id:guid}", async (HttpContext context, Guid id, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.DeleteDunningRuleAsync(scope, id, cancellationToken);
    return result.Success
        ? Results.Ok(new { deleted = true })
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/collections/dunning/run", async (HttpContext context, [FromBody] RunDunningRequest? input, [FromServices] CollectionsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "loans.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.RunDunningAsync(scope, input?.AsOfDate, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/clients/{id:guid}/documents", async (HttpContext context, Guid id, [FromServices] ClientDocumentService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "clients.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var (rows, error, statusCode) = await service.ListDocumentsAsync(scope, id, cancellationToken);
    return rows is not null ? Results.Ok(rows) : Results.Json(new { message = error }, statusCode: statusCode);
}).RequireAuthorization();

app.MapPost("/api/clients/{id:guid}/documents", async (HttpContext context, Guid id, [FromBody] UploadClientDocumentRequest input, [FromServices] ClientDocumentService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "clients.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.UploadDocumentVersionAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapPost("/api/clients/{id:guid}/documents/{documentId:guid}/verify", async (HttpContext context, Guid id, Guid documentId, [FromBody] VerifyClientDocumentRequest input, [FromServices] ClientDocumentService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "clients.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.VerifyDocumentAsync(scope, id, documentId, input, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/clients/{id:guid}/next-of-kin", async (HttpContext context, Guid id, [FromServices] ClientDocumentService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "clients.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var (rows, error, statusCode) = await service.ListNextOfKinAsync(scope, id, cancellationToken);
    return rows is not null ? Results.Ok(rows) : Results.Json(new { message = error }, statusCode: statusCode);
}).RequireAuthorization();

app.MapPost("/api/clients/{id:guid}/next-of-kin", async (HttpContext context, Guid id, [FromBody] AddClientNextOfKinRequest input, [FromServices] ClientDocumentService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "clients.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.AddNextOfKinAsync(scope, id, input, cancellationToken);
    return result.Success
        ? Results.Json(result.Data, statusCode: result.StatusCode)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapDelete("/api/clients/{id:guid}/next-of-kin/{nokId:guid}", async (HttpContext context, Guid id, Guid nokId, [FromServices] ClientDocumentService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "clients.edit", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.RemoveNextOfKinAsync(scope, id, nokId, cancellationToken);
    return result.Success
        ? Results.Ok(result.Data)
        : Results.Json(new { message = result.Error }, statusCode: result.StatusCode);
}).RequireAuthorization();

app.MapGet("/api/reports/crb/export", async (HttpContext context, string? format, DateOnly? asOfDate, [FromServices] CrbExportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var scope = await ResolveBranchScopeAsync(context, users, grants, "reports.view", cancellationToken);
    if (scope is null) return Results.Forbid();
    var result = await service.GenerateExportAsync(
        scope, asOfDate ?? DateOnly.FromDateTime(DateTime.UtcNow), format ?? "json", cancellationToken);
    if (result.Format == "CSV" && result.CsvContent is not null)
    {
        context.Response.Headers["X-CRB-Batch-Id"] = result.BatchId.ToString();
        context.Response.Headers["X-CRB-Checksum-Sha256"] = result.Sha256Checksum;
        return Results.Text(result.CsvContent, "text/csv; charset=utf-8");
    }
    return Results.Ok(result);
}).RequireAuthorization();

app.MapGet("/api/reports/crb/history", async (HttpContext context, [FromServices] CrbExportService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "reports.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await service.GetHistoryAsync(user.InstitutionId, cancellationToken));
}).RequireAuthorization();

app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false })
    .AllowAnonymous();
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready")
}).AllowAnonymous();

app.MapGet("/api/monitoring/status", async (HttpContext context, OperationalMonitoringService monitoring, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await monitoring.GetStatusAsync(cancellationToken));
}).RequireAuthorization();

app.MapPost("/api/monitoring/backup/run", async (HttpContext context, BackupService backup, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.edit", cancellationToken);
    if (user is null) return Results.Forbid();
    var record = await backup.RunAsync(user.Id, "Manual", cancellationToken);
    return Results.Ok(record);
}).RequireAuthorization();

app.MapGet("/api/monitoring/backup/history", async (HttpContext context, BackupService backup, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    return Results.Ok(await backup.GetHistoryAsync(cancellationToken));
}).RequireAuthorization();
if (app.Environment.IsDevelopment())
{
    app.MapGet("/health/email-configuration", (HttpContext context, IConfiguration configuration) =>
    {
        if (context.Connection.RemoteIpAddress is not { } address || !System.Net.IPAddress.IsLoopback(address))
        {
            return Results.NotFound();
        }

        var report = EmailRuntimeConfiguration.Inspect(configuration);
        return Results.Json(report, statusCode: report.Ready
            ? StatusCodes.Status200OK
            : StatusCodes.Status503ServiceUnavailable);
    }).AllowAnonymous();
}
Aimscams.Enterprise.Api.Reporting.LoanAgingReportEndpoints.Map(app);
Aimscams.Enterprise.Api.Messaging.MessageEndpoints.Map(app);

app.Run();

static async Task SignOutAndRejectAsync(HttpContext context, string code)
{
    await context.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
    context.Response.StatusCode = StatusCodes.Status401Unauthorized;
    await context.Response.WriteAsJsonAsync(new { code, message = "Session expired." }, context.RequestAborted);
}

static string ReadPassword()
{
    var value = new System.Text.StringBuilder();
    while (true)
    {
        var key = Console.ReadKey(intercept: true);
        if (key.Key == ConsoleKey.Enter)
        {
            return value.ToString();
        }
        if (key.Key == ConsoleKey.Backspace && value.Length > 0)
        {
            value.Length--;
        }
        else if (!char.IsControl(key.KeyChar) && value.Length < 1024)
        {
            value.Append(key.KeyChar);
        }
    }
}

static bool HasRequiredAssurance(ClaimsPrincipal user, bool allowPasswordOnly) =>
    user.Identity is ClaimsIdentity { IsAuthenticated: true } identity &&
    (identity.HasClaim("amr", "mfa") ||
     (allowPasswordOnly && identity.HasClaim("amr", "pwd")));

static string NormalizeLoanDocumentType(string? documentType)
{
    var normalized = documentType?.Trim();
    return string.IsNullOrWhiteSpace(normalized) ? "Document" : normalized;
}

static async Task<string?> PrepareLoanApplicationSubmissionAsync(
    EnterpriseDbContext db,
    BranchScope scope,
    LoanApplication input,
    Guid? currentApplicationId,
    CancellationToken cancellationToken)
{
    if (input.ClientId == Guid.Empty || input.ProductId == Guid.Empty)
        return "Select a valid member and loan product.";
    if (input.PrincipalAmount <= 0 || input.Tenure <= 0)
        return "Enter a positive principal amount and tenure.";

    var client = await db.Clients.AsNoTracking()
        .FirstOrDefaultAsync(item => item.Id == input.ClientId && item.InstitutionId == scope.InstitutionId, cancellationToken);
    if (client is null) return "The selected member is not available in this institution.";
    if (!scope.Allows(client.BranchId)) return "The selected member is outside your branch access.";
    if (!string.Equals(client.Status, "ACTIVE", StringComparison.OrdinalIgnoreCase))
        return "Only active members can submit a loan application.";
    if (!string.Equals(client.KycStatus, "VERIFIED", StringComparison.OrdinalIgnoreCase))
        return "Loan application cannot be created until the client's KYC is approved.";

    var product = await db.LoanProducts.AsNoTracking()
        .FirstOrDefaultAsync(item => item.Id == input.ProductId && item.InstitutionId == scope.InstitutionId, cancellationToken);
    if (product is null) return "The selected loan product is not available in this institution.";
    if (!string.Equals(product.Status, "Active", StringComparison.OrdinalIgnoreCase))
        return "The loan product is not active.";
    if (input.PrincipalAmount < product.MinimumLoanAmount || input.PrincipalAmount > product.MaximumLoanAmount)
        return "The principal amount is outside the product limits.";
    if (input.Tenure < product.TenureMin || input.Tenure > product.TenureMax)
        return "The tenure is outside the product limits.";
    if (!string.IsNullOrWhiteSpace(input.TenurePeriod) &&
        !string.Equals(input.TenurePeriod.Trim(), product.TenureUnit.Trim(), StringComparison.OrdinalIgnoreCase))
        return "The tenure unit must match the saved loan product.";
    if (string.IsNullOrWhiteSpace(product.InterestRatePeriod))
        return "Configure the loan product interest rate period before submitting an application.";
    try
    {
        if (LoanScheduleCalculator.NormalizeRatePeriod(product.InterestRatePeriod) == "Year")
            return "The saved product uses an annual rate convention that the current schedule engine does not support.";
    }
    catch (InvalidOperationException)
    {
        return "The saved loan product has an unsupported interest rate period.";
    }
    if (!string.Equals(product.InterestRateType, "Fixed", StringComparison.OrdinalIgnoreCase) ||
        LoanScheduleCalculator.NormalizeCalculationMethod(product.InterestRateCalculationMethod) != "REDUCINGBALANCEEQUALINSTALLMENT")
        return "The saved loan product uses interest terms that the current schedule engine does not support.";

    if (!product.EnableMultipleLoans)
    {
        var terminalStatuses = new[] { "CLOSED", "CLOSED_OBLIGATIONS_MET", "CLOSED_WRITTEN_OFF", "CLOSED_RESCHEDULED", "CLOSED_RESCHEULED", "WITHDRAWN", "WITHDRAWN_BY_CLIENT", "REJECTED" };
        var hasOpenLoan = await db.LoanAccounts.AsNoTracking().AnyAsync(account =>
            account.InstitutionId == scope.InstitutionId && account.ClientId == client.Id &&
            account.ProductId == product.Id && !terminalStatuses.Contains(account.Status.ToUpper()), cancellationToken);
        var hasOtherOpenApplication = await db.LoanApplications.AsNoTracking().AnyAsync(application =>
            application.InstitutionId == scope.InstitutionId && application.ClientId == client.Id &&
            application.ProductId == product.Id && application.Id != currentApplicationId &&
            (application.Status.ToUpper() == "PENDING" || application.Status.ToUpper() == "APPROVED"), cancellationToken);
        if (hasOpenLoan || hasOtherOpenApplication)
            return "This loan product does not allow another open application or loan for the member.";
    }

    input.MemberName = client.FullName;
    input.MemberNo = client.MemberNo;
    input.ProductName = product.Name;
    input.TenurePeriod = product.TenureUnit;
    input.InterestRate = product.InterestRate;
    input.InterestRatePeriod = LoanScheduleCalculator.NormalizeRatePeriod(product.InterestRatePeriod);
    input.InterestCalculationMethod = product.InterestRateCalculationMethod;
    input.GracePeriod = product.GracePeriod;
    input.InterestOnGrace = product.InterestOnGracePeriod;
    return null;
}

static async Task<StaffUser?> ResolveInstitutionAdminAsync(
    HttpContext context,
    UserManager<StaffUser> users,
    RoleGrantReader grants,
    string permission,
    CancellationToken cancellationToken)
{
    if (context.User.Identity is not ClaimsIdentity { IsAuthenticated: true } identity ||
        !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return null;
    }

    var access = await grants.GetGrantsAsync(userId, permission, cancellationToken);
    if (!access.Any(grant => grant.InstitutionWide && grant.BranchId == null))
        return null;

    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null || user.IsDisabled || user.InstitutionId == Guid.Empty)
        return null;

    return user;
}

static async Task<StaffUser?> ResolveAuthorizedUserAsync(
    HttpContext context,
    UserManager<StaffUser> users,
    RoleGrantReader grants,
    string permission,
    CancellationToken cancellationToken)
{
    if (context.User.Identity is not ClaimsIdentity { IsAuthenticated: true } identity ||
        !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return null;
    }

    var access = await grants.GetGrantsAsync(userId, permission, cancellationToken);
    if (access.Count == 0) return null;
    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null) return null;

    // Every application child resource inherits the parent application's branch boundary.
    if (context.Request.Path.StartsWithSegments("/api/access/loan-applications") &&
        context.Request.RouteValues.TryGetValue("id", out var routeId) &&
        Guid.TryParse(routeId?.ToString(), out var applicationId))
    {
        var scope = BranchScope.From(user.InstitutionId, user.Id, access);
        var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
        var applicationScope = await (from application in db.LoanApplications.AsNoTracking()
                                      join client in db.Clients.AsNoTracking()
                                          on new { application.ClientId, application.InstitutionId } equals new { ClientId = client.Id, client.InstitutionId }
                                      where application.Id == applicationId && application.InstitutionId == user.InstitutionId
                                      select new { BranchId = client.BranchId, application.Status }).SingleOrDefaultAsync(cancellationToken);
        if (applicationScope is null || !scope.Allows(applicationScope.BranchId)) return null;

        var isMutation = HttpMethods.IsPost(context.Request.Method) ||
            HttpMethods.IsPut(context.Request.Method) ||
            HttpMethods.IsPatch(context.Request.Method) ||
            HttpMethods.IsDelete(context.Request.Method);
        var isAppendOnlyNote = context.Request.Path.Value?.EndsWith("/notes", StringComparison.OrdinalIgnoreCase) == true;
        if (isMutation && !isAppendOnlyNote &&
            !string.Equals(applicationScope.Status, "Pending", StringComparison.OrdinalIgnoreCase))
            return null;
    }

    // Every client child action inherits the parent client's branch boundary.
    if (context.Request.Path.StartsWithSegments("/api/clients") &&
        context.Request.RouteValues.TryGetValue("id", out var clientRouteId) &&
        Guid.TryParse(clientRouteId?.ToString(), out var clientId))
    {
        var branchScopes = context.RequestServices.GetRequiredService<ClientBranchScopeService>();
        var clientScope = await branchScopes.GetAsync(user, permission, cancellationToken);
        if (clientScope is null) return null;
        var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
        var clientRecord = await db.Clients.AsNoTracking()
            .Where(c => c.Id == clientId && c.InstitutionId == user.InstitutionId)
            .Select(c => new { c.BranchId })
            .SingleOrDefaultAsync(cancellationToken);
        if (clientRecord is not null && !clientScope.Allows(clientRecord.BranchId))
            return null;
    }

    // Every loan-account child resource inherits the parent loan's branch boundary.
    if (context.Request.Path.StartsWithSegments("/api/access/loan-accounts") &&
        context.Request.RouteValues.TryGetValue("id", out var loanRouteId) &&
        Guid.TryParse(loanRouteId?.ToString(), out var loanAccountId))
    {
        var scope = BranchScope.From(user.InstitutionId, user.Id, access);
        if (!scope.InstitutionWide)
        {
            var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
            var loanRecord = await db.LoanAccounts.AsNoTracking()
                .Where(l => l.Id == loanAccountId && l.InstitutionId == user.InstitutionId)
                .Select(l => new { l.BranchId })
                .SingleOrDefaultAsync(cancellationToken);
            if (loanRecord is not null && !scope.Allows(loanRecord.BranchId))
                return null;
        }
    }

    return user;
}

static async Task<BranchScope?> ResolveBranchScopeAsync(
    HttpContext context,
    UserManager<StaffUser> users,
    RoleGrantReader grants,
    string permission,
    CancellationToken cancellationToken)
{
    if (context.User.Identity is not ClaimsIdentity { IsAuthenticated: true } identity ||
        !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return null;
    }

    var access = await grants.GetGrantsAsync(userId, permission, cancellationToken);
    if (access.Count == 0) return null;
    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null || user.InstitutionId == Guid.Empty ||
        access.Any(grant => grant.InstitutionId != user.InstitutionId))
    {
        return null;
    }

    return BranchScope.From(user.InstitutionId, user.Id, access);
}

static async Task<Guid?> GetAssignedBranchAsync(
    EnterpriseDbContext db, BranchScope scope, CancellationToken cancellationToken) =>
    await db.TellerInfos.AsNoTracking()
        .Where(teller => teller.UserId == scope.UserId && teller.InstitutionId == scope.InstitutionId)
        .Select(teller => (Guid?)teller.BranchId)
        .FirstOrDefaultAsync(cancellationToken);

public sealed record LoginRequest(
    [property: System.ComponentModel.DataAnnotations.Required]
    [property: System.ComponentModel.DataAnnotations.EmailAddress]
    [property: System.ComponentModel.DataAnnotations.StringLength(256)]
    string Email,
    [property: System.ComponentModel.DataAnnotations.Required]
    [property: System.ComponentModel.DataAnnotations.MinLength(1)]
    [property: System.ComponentModel.DataAnnotations.StringLength(128)]
    string Password);
public sealed record VerifyOtpRequest(
    [property: System.ComponentModel.DataAnnotations.Required]
    Guid ChallengeId,
    [property: System.ComponentModel.DataAnnotations.Required]
    [property: System.ComponentModel.DataAnnotations.StringLength(6, MinimumLength = 6)]
    string Code);
public sealed record UnlockSessionRequest(
    [property: System.ComponentModel.DataAnnotations.Required]
    [property: System.ComponentModel.DataAnnotations.StringLength(128, MinimumLength = 1)]
    string Password);
public sealed record ConsentGrantRequest(
    [property: System.ComponentModel.DataAnnotations.Required]
    [property: System.ComponentModel.DataAnnotations.StringLength(64)]
    string ConsentType,
    [property: System.ComponentModel.DataAnnotations.StringLength(16)]
    string? Version);
public sealed record ConsentRevokeRequest(
    [property: System.ComponentModel.DataAnnotations.Required]
    Guid ConsentId);
public sealed record ReauthStartRequest(
    [property: System.ComponentModel.DataAnnotations.Required]
    [property: System.ComponentModel.DataAnnotations.StringLength(128, MinimumLength = 1)]
    string Password);
public sealed record ResendOtpRequest(
    [property: System.ComponentModel.DataAnnotations.Required]
    Guid ChallengeId);
public sealed record PasswordResetStartRequest(
    [property: System.ComponentModel.DataAnnotations.Required]
    [property: System.ComponentModel.DataAnnotations.EmailAddress]
    [property: System.ComponentModel.DataAnnotations.StringLength(256)]
    string Email);
public sealed record PasswordResetVerifyRequest(
    [property: System.ComponentModel.DataAnnotations.Required]
    Guid ChallengeId,
    [property: System.ComponentModel.DataAnnotations.Required]
    [property: System.ComponentModel.DataAnnotations.StringLength(6, MinimumLength = 6)]
    string Code);
public sealed record PasswordResetCompleteRequest(
    [property: System.ComponentModel.DataAnnotations.Required]
    [property: System.ComponentModel.DataAnnotations.StringLength(512)]
    string ResetToken,
    [property: System.ComponentModel.DataAnnotations.Required]
    [property: System.ComponentModel.DataAnnotations.MinLength(12)]
    [property: System.ComponentModel.DataAnnotations.StringLength(128)]
    string NewPassword);
public sealed record ApproveTransactionRequest(
    [property: System.ComponentModel.DataAnnotations.Required]
    [property: System.ComponentModel.DataAnnotations.StringLength(500)]
    string Reason);
public sealed record ReverseTransactionRequest(
    [property: System.ComponentModel.DataAnnotations.Required]
    [property: System.ComponentModel.DataAnnotations.StringLength(500)]
    string Reason,
    [property: System.ComponentModel.DataAnnotations.Required]
    [property: System.ComponentModel.DataAnnotations.StringLength(128)]
    string IdempotencyKey);
public sealed record SaveInstitutionRegulatoryFactInput(
    string? Value,
    string? EvidenceTitle,
    string? EvidenceReference,
    DateOnly? EffectiveFrom);
public sealed record VerifyInstitutionRegulatoryFactInput(string? Note);
public sealed record DocumentAuditRequest(
    [property: System.ComponentModel.DataAnnotations.StringLength(64)]
    string? Action,
    [property: System.ComponentModel.DataAnnotations.StringLength(64)]
    string? EntityType,
    [property: System.ComponentModel.DataAnnotations.StringLength(128)]
    string? EntityId);

public partial class Program;



