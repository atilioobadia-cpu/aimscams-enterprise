using Aimscams.Enterprise.Api;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Messaging;
using Aimscams.Enterprise.Api.Reporting;
using Aimscams.Enterprise.Api.Accounting;
using Aimscams.Enterprise.Api.Settings;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

if (args.Contains("--provision-first-administrator") && args.Length != 1)
{
    throw new ArgumentException("The provisioning command does not accept additional arguments.");
}

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.HttpOnly = true;
        options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
        options.Cookie.SameSite = SameSiteMode.Strict;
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
        .RequireAssertion(context => HasMfaAssurance(context.User))
        .Build();
    options.DefaultPolicy = authenticatedWithMfa;
    options.FallbackPolicy = authenticatedWithMfa;
    options.AddPolicy("ClientAccessPending", policy => policy
        .RequireAuthenticatedUser()
        .RequireAssertion(_ => false));
});
builder.Services.AddSingleton(TimeProvider.System);
builder.Services.AddDbContext<EnterpriseDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("Enterprise"))
        .ConfigureWarnings(warnings => warnings.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.RelationalEventId.PendingModelChangesWarning)));
builder.Services.AddIdentityCore<StaffUser>()
    .AddRoles<IdentityRole<Guid>>()
    .AddEntityFrameworkStores<EnterpriseDbContext>()
    .AddDefaultTokenProviders();
builder.Services.AddScoped<FirstAdministrator>();
builder.Services.AddScoped<EmailChallengeVerifier>();
builder.Services.AddScoped<LoginService>();
builder.Services.AddScoped<OtpVerificationService>();
builder.Services.AddScoped<AuthenticationSessionService>();
builder.Services.AddScoped<AccountSecurityService>();
builder.Services.AddScoped<PasswordResetService>();
builder.Services.AddScoped<UserManagementService>();
builder.Services.AddScoped<EmailChallengeIssuer>();
builder.Services.AddScoped<ClientService>();
builder.Services.AddScoped<BranchService>();
builder.Services.AddScoped<OrganisationSettingsService>();
builder.Services.AddScoped<CoaService>();
builder.Services.AddScoped<FinancialYearService>();
builder.Services.AddScoped<AccountingCategoryService>();
builder.Services.AddScoped<CashBankAccountService>();
builder.Services.AddScoped<TaxRateService>();
builder.Services.AddScoped<AccountingSettingsService>();
builder.Services.AddScoped<LoanService>();
builder.Services.AddScoped<RoleGrantReader>();
builder.Services.AddScoped<DashboardMembers>();
builder.Services.AddHttpContextAccessor();
builder.Services.AddSingleton(serviceProvider =>
{
    var encodedKey = serviceProvider.GetRequiredService<IConfiguration>()["EmailChallenge:VerifierKey"];
    byte[] key;
    try
    {
        key = Convert.FromBase64String(encodedKey ?? "");
    }
    catch (FormatException)
    {
        throw new InvalidOperationException("Email challenge verifier key configuration is invalid.");
    }
    if (key.Length < 32 || key.All(value => value == 0))
    {
        throw new InvalidOperationException("Email challenge verifier key configuration is invalid.");
    }
    return new EmailChallengeKey(key);
});
builder.Services.AddTransient<IEmailSender, SmtpEmailSender>();
builder.Services.AddHealthChecks()
    .AddCheck<DatabaseHealthCheck>("database", tags: ["ready"]);

var app = builder.Build();
if (args.Length == 1 && args[0] == "--migrate")
{
    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>().Database.MigrateAsync();
    Console.WriteLine("Enterprise database migrations applied.");
    return;
}
if (args.Length == 1 && args[0] == "--provision-first-administrator")
{
    if (!app.Environment.IsDevelopment())
    {
        throw new InvalidOperationException("Provisioning is restricted to development pending security verification.");
    }
    if (Console.IsInputRedirected || Console.IsOutputRedirected)
    {
        throw new InvalidOperationException("Provisioning requires an interactive terminal.");
    }

    Console.Write("Institution ID: ");
    if (!Guid.TryParse(Console.ReadLine(), out var institutionId) || institutionId == Guid.Empty)
    {
        throw new ArgumentException("A valid institution ID is required.");
    }
    Console.Write("Administrator email: ");
    var email = Console.ReadLine() ?? "";
    Console.Write("Password: ");
    var password = ReadPassword();
    Console.Write("\nConfirm password: ");
    var confirmation = ReadPassword();
    Console.WriteLine();
    if (password != confirmation)
    {
        throw new InvalidOperationException("Passwords do not match.");
    }

    await using var scope = app.Services.CreateAsyncScope();
    await scope.ServiceProvider.GetRequiredService<FirstAdministrator>()
        .CreateAsync(institutionId, email, password);
    Console.WriteLine("Initial administrator provisioned. MFA enrollment is required before sign-in.");
    return;
}
app.UseAuthentication();
app.Use(async (context, next) =>
{
    if (context.User.Identity?.IsAuthenticated != true)
    {
        await next();
        return;
    }

    var path = context.Request.Path.Value ?? "";
    var allowedWhenLocked = path.StartsWith("/api/auth/session", StringComparison.Ordinal) ||
        path == "/api/auth/logout" || path == "/api/auth/me";
    var allowedWhenReauth = allowedWhenLocked ||
        path.StartsWith("/api/auth/password-reset", StringComparison.Ordinal);

    var sidText = context.User.FindFirst("sid")?.Value;
    if (string.IsNullOrWhiteSpace(sidText))
    {
        // Identities without a server-side session (for example test identities)
        // are not subject to idle tracking.
        await next();
        return;
    }

    if (!Guid.TryParse(sidText, out var sessionId) || sessionId == Guid.Empty)
    {
        await SignOutAndRejectAsync(context, "session-expired");
        return;
    }

    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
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

        if (state == SessionState.Locked && !allowedWhenLocked)
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            await context.Response.WriteAsJsonAsync(
                new { code = "locked", message = "Session locked." }, context.RequestAborted);
            return;
        }

        if (state == SessionState.ReauthenticationRequired && !allowedWhenReauth)
        {
            context.Response.StatusCode = StatusCodes.Status401Unauthorized;
            await context.Response.WriteAsJsonAsync(
                new { code = "reauth-required", message = "Reauthentication required." }, context.RequestAborted);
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

        await next();
    }
    catch
    {
        context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
        await context.Response.WriteAsJsonAsync(
            new { code = "database-unavailable" }, context.RequestAborted);
    }
});
app.UseAuthorization();
app.Use(async (context, next) =>
{
    var isAnonymousEndpoint = context.GetEndpoint()?.Metadata.GetMetadata<IAllowAnonymous>() is not null;
    if (!isAnonymousEndpoint && context.User.Identities.Any(identity => identity.IsAuthenticated) &&
        !HasMfaAssurance(context.User))
    {
        context.Response.StatusCode = StatusCodes.Status403Forbidden;
        return;
    }
    await next();
});
app.MapPost("/api/auth/login", async (LoginRequest request, LoginService login, CancellationToken cancellationToken) =>
{
    var result = await login.StartAsync(request.Email, request.Password, cancellationToken);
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
}).AllowAnonymous();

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

    await sessions.IssueAsync(user, cancellationToken);
    return Results.Ok(new { userId = user.Id, purpose = result.Purpose });
}).AllowAnonymous();

app.MapPost("/api/auth/logout", async (AuthenticationSessionService sessions, CancellationToken cancellationToken) =>
{
    await sessions.LogoutAsync(cancellationToken);
    return Results.Ok();
}).RequireAuthorization();
app.MapGet("/api/auth/me", async (HttpContext context, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    context.Response.Headers.CacheControl = "no-store";
    var identity = context.User.Identity as ClaimsIdentity;
    var userIdText = identity?.FindFirst(ClaimTypes.NameIdentifier)?.Value;
    Guid.TryParse(userIdText, out var userId);
    var permissions = userId == Guid.Empty
        ? (IReadOnlyList<string>)[]
        : await grants.GetPermissionCodesAsync(userId, cancellationToken);
    return Results.Ok(new
    {
        userId = userIdText,
        authenticated = identity?.IsAuthenticated ?? false,
        name = identity?.FindFirst(ClaimTypes.Name)?.Value,
        email = identity?.FindFirst(ClaimTypes.Email)?.Value,
        permissions
    });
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

app.MapGet("/api/clients", async (HttpContext context, ClientService clients, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var identity = context.User.Identity as ClaimsIdentity;
    if (identity is null || !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return Results.Forbid();
    }

    var access = await grants.GetGrantsAsync(userId, "clients.view", cancellationToken);
    if (access.Count == 0)
    {
        return Results.Forbid();
    }

    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null)
    {
        return Results.Forbid();
    }

    var list = await clients.ListAsync(user.InstitutionId, null, null, cancellationToken);
    return Results.Ok(list);
}).RequireAuthorization();

app.MapGet("/api/clients/{id:guid}", async (HttpContext context, Guid id, ClientService clients, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var identity = context.User.Identity as ClaimsIdentity;
    if (identity is null || !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return Results.Forbid();
    }

    var access = await grants.GetGrantsAsync(userId, "clients.view", cancellationToken);
    if (access.Count == 0)
    {
        return Results.Forbid();
    }

    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null)
    {
        return Results.Forbid();
    }

    var client = await clients.GetByIdAsync(user.InstitutionId, id, cancellationToken);
    return client is null ? Results.NotFound() : Results.Ok(client);
}).RequireAuthorization();

app.MapPost("/api/clients", async (HttpContext context, Client client, ClientService clients, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var identity = context.User.Identity as ClaimsIdentity;
    if (identity is null || !Guid.TryParse(identity.FindFirst(ClaimTypes.NameIdentifier)?.Value, out var userId))
    {
        return Results.Forbid();
    }

    var access = await grants.GetGrantsAsync(userId, "clients.view", cancellationToken);
    if (access.Count == 0)
    {
        return Results.Forbid();
    }

    var user = await users.FindByIdAsync(userId.ToString());
    if (user is null)
    {
        return Results.Forbid();
    }

    client.InstitutionId = user.InstitutionId;
    var created = await clients.CreateAsync(client, cancellationToken);
    return Results.Created($"/api/clients/{created.Id}", created);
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

app.MapGet("/api/settings/account", async (HttpContext context, OrganisationSettingsService settings, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.organisation.view", cancellationToken);
    if (user is null)
    {
        return Results.Forbid();
    }

    var organisation = await settings.GetAsync(user.InstitutionId, cancellationToken);
    return organisation is null ? Results.NotFound() : Results.Ok(organisation);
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

app.MapGet("/api/accounting/financial-years", async (HttpContext context, FinancialYearService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var years = await service.ListAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(years);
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

app.MapPut("/api/accounting/cash-bank-accounts/{id:guid}", async (HttpContext context, Guid id, CashBankAccountInput input, CashBankAccountService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var updated = await service.UpdateAsync(user.InstitutionId, id, input, cancellationToken);
    return updated is null ? Results.NotFound() : Results.Ok(updated);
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
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var created = await service.CreateAsync(user.InstitutionId, input, cancellationToken);
    return Results.Created($"/api/accounting/tax-rates/{created.Id}", created);
}).RequireAuthorization();

app.MapGet("/api/accounting/settings", async (HttpContext context, AccountingSettingsService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.accounting.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var settings = await service.GetAsync(user.InstitutionId, cancellationToken);
    return settings is null ? Results.NotFound() : Results.Ok(settings);
}).RequireAuthorization();

app.MapGet("/api/settings/users", async (HttpContext context, UserManagementService service, UserManager<StaffUser> users, RoleManager<IdentityRole<Guid>> roles, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.user.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var list = await service.ListAsync(user.InstitutionId, cancellationToken);
    return Results.Ok(list);
}).RequireAuthorization();

app.MapPost("/api/settings/users", async (HttpContext context, CreateUserInput input, UserManagementService service, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.user.view", cancellationToken);
    if (user is null) return Results.Forbid();
    try
    {
        var created = await service.CreateAsync(user.InstitutionId, input, cancellationToken);
        return Results.Created($"/api/settings/users/{created.Id}", created);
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

app.MapGet("/api/settings/roles", async (HttpContext context, RoleManager<IdentityRole<Guid>> roles, UserManager<StaffUser> users, RoleGrantReader grants, CancellationToken cancellationToken) =>
{
    var user = await ResolveAuthorizedUserAsync(context, users, grants, "settings.user.view", cancellationToken);
    if (user is null) return Results.Forbid();
    var list = await roles.Roles.OrderBy(r => r.Name).Select(r => r.Name).ToListAsync(cancellationToken);
    return Results.Ok(list);
}).RequireAuthorization();

app.MapGet("/api/loans", async (Guid institutionId, Guid? clientId, string? status, LoanService loans, CancellationToken cancellationToken) =>
{
    var list = await loans.ListAsync(institutionId, clientId, status, cancellationToken);
    return Results.Ok(list);
}).RequireAuthorization();

app.MapGet("/api/loans/{id:guid}", async (Guid institutionId, Guid id, LoanService loans, CancellationToken cancellationToken) =>
{
    var loan = await loans.GetByIdAsync(institutionId, id, cancellationToken);
    return loan is null ? Results.NotFound() : Results.Ok(loan);
}).RequireAuthorization();

app.MapPost("/api/loans", async (Loan loan, LoanService loans, CancellationToken cancellationToken) =>
{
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
}).AllowAnonymous();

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
}).RequireAuthorization();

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
}).RequireAuthorization();

app.MapPost("/api/auth/password-reset/start", async (PasswordResetStartRequest request, PasswordResetService service, CancellationToken cancellationToken) =>
{
    var result = await service.StartAsync(request.Email, cancellationToken);
    if (result.RateLimited)
    {
        return Results.StatusCode(StatusCodes.Status429TooManyRequests);
    }

    if (result.DeliveryFailed)
    {
        return Results.StatusCode(StatusCodes.Status503ServiceUnavailable);
    }

    return Results.Ok(new { accepted = true, challengeId = result.ChallengeId });
}).AllowAnonymous();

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
}).AllowAnonymous();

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
}).AllowAnonymous();

app.MapGet("/api/auth/session", async (AuthenticationSessionService sessions, CancellationToken cancellationToken) =>
{
    var snapshot = await sessions.SnapshotAsync(cancellationToken);
    if (snapshot is null)
    {
        return Results.Unauthorized();
    }

    return Results.Ok(snapshot);
}).RequireAuthorization();

app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false })
    .AllowAnonymous();
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready")
}).AllowAnonymous();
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

static bool HasMfaAssurance(ClaimsPrincipal user) =>
    user.Identity is ClaimsIdentity { IsAuthenticated: true } identity &&
    identity.HasClaim("amr", "mfa");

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
    return access.Count == 0 ? null : await users.FindByIdAsync(userId.ToString());
}

public sealed record LoginRequest(string Email, string Password);
public sealed record VerifyOtpRequest(Guid ChallengeId, string Code);
public sealed record UnlockSessionRequest(string Password);
public sealed record ReauthStartRequest(string Password);
public sealed record ResendOtpRequest(Guid ChallengeId);
public sealed record PasswordResetStartRequest(string Email);
public sealed record PasswordResetVerifyRequest(Guid ChallengeId, string Code);
public sealed record PasswordResetCompleteRequest(string ResetToken, string NewPassword);

public partial class Program;
