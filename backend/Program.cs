using Aimscams.Enterprise.Api;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Messaging;
using Aimscams.Enterprise.Api.Reporting;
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
builder.Services.AddDbContext<EnterpriseDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("Enterprise")));
builder.Services.AddIdentityCore<StaffUser>()
    .AddRoles<IdentityRole<Guid>>()
    .AddEntityFrameworkStores<EnterpriseDbContext>();
builder.Services.AddScoped<FirstAdministrator>();
builder.Services.AddScoped<EmailChallengeVerifier>();
builder.Services.AddScoped<LoginService>();
builder.Services.AddScoped<OtpVerificationService>();
builder.Services.AddScoped<AuthenticationSessionService>();
builder.Services.AddScoped<ClientService>();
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
    return result.Accepted
        ? Results.Ok(new { challengeId = result.ChallengeId })
        : Results.Unauthorized();
}).AllowAnonymous();

app.MapPost("/api/auth/verify-otp", async (VerifyOtpRequest request, OtpVerificationService verification, UserManager<StaffUser> users, AuthenticationSessionService sessions, CancellationToken cancellationToken) =>
{
    var result = await verification.VerifyAsync(request.ChallengeId, request.Code, cancellationToken);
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
app.MapGet("/api/auth/me", (HttpContext context) =>
{
    context.Response.Headers.CacheControl = "no-store";
    var identity = context.User.Identity as ClaimsIdentity;
    return Results.Ok(new
    {
        userId = identity?.FindFirst(ClaimTypes.NameIdentifier)?.Value,
        authenticated = identity?.IsAuthenticated ?? false,
        name = identity?.FindFirst(ClaimTypes.Name)?.Value,
        email = identity?.FindFirst(ClaimTypes.Email)?.Value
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
        activeMembers = totals.ActiveMembers.ToString(System.Globalization.CultureInfo.InvariantCulture)
    });
}).RequireAuthorization();

app.MapGet("/api/clients", async (Guid institutionId, ClientService clients, CancellationToken cancellationToken) =>
{
    var list = await clients.ListAsync(institutionId, null, null, cancellationToken);
    return Results.Ok(list);
}).RequireAuthorization("ClientAccessPending");

app.MapGet("/api/clients/{id:guid}", async (Guid institutionId, Guid id, ClientService clients, CancellationToken cancellationToken) =>
{
    var client = await clients.GetByIdAsync(institutionId, id, cancellationToken);
    return client is null ? Results.NotFound() : Results.Ok(client);
}).RequireAuthorization("ClientAccessPending");

app.MapPost("/api/clients", async (Client client, ClientService clients, CancellationToken cancellationToken) =>
{
    var created = await clients.CreateAsync(client, cancellationToken);
    return Results.Created($"/api/clients/{created.Id}", created);
}).RequireAuthorization("ClientAccessPending");

app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false })
    .AllowAnonymous();
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = check => check.Tags.Contains("ready")
}).AllowAnonymous();
app.Run();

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

public sealed record LoginRequest(string Email, string Password);
public sealed record VerifyOtpRequest(Guid ChallengeId, string Code);

public partial class Program;
