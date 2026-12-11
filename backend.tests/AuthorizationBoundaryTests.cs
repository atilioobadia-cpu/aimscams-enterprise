using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Aimscams.Enterprise.Api.Tests;

public class AuthorizationBoundaryTests
{
    [Fact]
    public async Task User_creation_is_unavailable_until_secure_provisioning_is_implemented()
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-Identity", "mfa");

        var response = await client.PostAsJsonAsync("/api/settings/users", new
        {
            Email = "synthetic@example.invalid",
            RoleNames = new[] { "Administrator" }
        });

        Assert.Equal(HttpStatusCode.MethodNotAllowed, response.StatusCode);
    }

    [Fact]
    public async Task Unannotated_application_endpoint_rejects_anonymous_requests()
    {
        await using var app = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            builder.ConfigureServices(services =>
                services.AddTransient<IStartupFilter, TestEndpointFilter>()));
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false
        });

        var response = await client.GetAsync("/test-protected");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData("/test-protected")]
    [InlineData("/test-authorized")]
    [InlineData("/test-custom-policy")]
    [InlineData("/test-alternative-scheme")]
    [InlineData("/api/dashboard/members")]
    [InlineData("/api/dashboard/reports")]
    public async Task Password_only_identity_is_forbidden(string route)
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-Identity", "password");

        var response = await client.GetAsync(route);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Theory]
    [InlineData("/test-protected", "split")]
    [InlineData("/test-custom-policy", "split")]
    [InlineData("/test-protected", "split-authenticated")]
    [InlineData("/test-custom-policy", "split-authenticated")]
    public async Task Mfa_claim_on_another_identity_is_not_accepted(string route, string testIdentity)
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-Identity", testIdentity);

        var response = await client.GetAsync(route);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Theory]
    [InlineData("/test-protected")]
    [InlineData("/test-authorized")]
    [InlineData("/test-custom-policy")]
    [InlineData("/test-alternative-scheme")]
    public async Task Mfa_verified_identity_passes_authentication_boundary(string route)
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-Identity", "mfa");

        var response = await client.GetAsync(route);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Theory]
    [InlineData("list")]
    [InlineData("detail")]
    [InlineData("create")]
    public async Task Client_endpoints_deny_mfa_user_without_persisted_scoped_grants(string operation)
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-Identity", "mfa");
        var institution = Guid.NewGuid();
        var response = operation switch
        {
            "list" => await client.GetAsync($"/api/clients?institutionId={institution}"),
            "detail" => await client.GetAsync($"/api/clients/{Guid.NewGuid()}?institutionId={institution}"),
            "create" => await client.PostAsJsonAsync("/api/clients", new
            {
                InstitutionId = institution,
                FullName = "Synthetic client",
                ReferenceNo = "synthetic"
            }),
            _ => throw new ArgumentOutOfRangeException(nameof(operation))
        };

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Client_list_rejects_anonymous_user()
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.GetAsync($"/api/clients?institutionId={Guid.NewGuid()}");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Dashboard_rejects_mfa_identity_without_valid_user_id()
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-Identity", "mfa");

        var response = await client.GetAsync("/api/dashboard/members");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync("/api/dashboard/reports")).StatusCode);
    }

    [Fact]
    public async Task Session_identity_is_returned_without_cache()
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        client.DefaultRequestHeaders.Add("X-Test-Identity", "mfa");

        var response = await client.GetAsync("/api/auth/me");
        var body = await response.Content.ReadFromJsonAsync<SessionResponse>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.NotNull(body);
        Assert.True(body.Authenticated);
        Assert.Equal("synthetic", body.UserId);
        Assert.Equal("Synthetic staff", body.Name);
        Assert.Equal("staff@example.invalid", body.Email);
    }

    private sealed record SessionResponse(string UserId, bool Authenticated, string? Name, string? Email);

    private static WebApplicationFactory<Program> CreateTestApp() =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
            builder.ConfigureServices(services =>
            {
                services.AddTransient<IStartupFilter, TestEndpointFilter>();
                services.AddAuthentication().AddScheme<AuthenticationSchemeOptions, TestAlternativeHandler>(
                    "TestAlternative", _ => { });
            }));

    private sealed class TestAlternativeHandler(
        IOptionsMonitor<AuthenticationSchemeOptions> options,
        ILoggerFactory logger,
        UrlEncoder encoder) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
    {
        protected override Task<AuthenticateResult> HandleAuthenticateAsync()
        {
            var claims = new List<Claim> { new(ClaimTypes.NameIdentifier, "synthetic") };
            if (Request.Headers["X-Test-Identity"] == "mfa") claims.Add(new Claim("amr", "mfa"));
            var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, Scheme.Name));
            return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(principal, Scheme.Name)));
        }
    }

    private sealed class TestEndpointFilter : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.UseRouting();
            app.Use(async (context, nextMiddleware) =>
            {
                var value = context.Request.Headers["X-Test-Identity"].ToString();
                if (value is "password" or "mfa" or "split" or "split-authenticated")
                {
                    var claims = new List<Claim>
                    {
                        new(ClaimTypes.NameIdentifier, "synthetic"),
                        new(ClaimTypes.Name, "Synthetic staff"),
                        new(ClaimTypes.Email, "staff@example.invalid")
                    };
                    if (value == "mfa") claims.Add(new Claim("amr", "mfa"));
                    context.User = new ClaimsPrincipal(new ClaimsIdentity(claims, "test"));
                    if (value is "split" or "split-authenticated")
                    {
                        var authenticationType = value == "split-authenticated" ? "other-user" : null;
                        context.User.AddIdentity(new ClaimsIdentity([new Claim("amr", "mfa")], authenticationType));
                    }
                }
                await nextMiddleware();
            });
            next(app);
            app.UseEndpoints(endpoints =>
            {
                endpoints.MapGet("/test-protected", () => "protected");
                endpoints.MapGet("/test-authorized", () => "protected").RequireAuthorization();
                endpoints.MapGet("/test-custom-policy", () => "protected")
                    .RequireAuthorization(new AuthorizationPolicyBuilder().RequireAuthenticatedUser().Build());
                endpoints.MapGet("/test-alternative-scheme", () => "protected")
                    .RequireAuthorization(new AuthorizationPolicyBuilder("TestAlternative")
                        .RequireAuthenticatedUser().Build());
            });
        };
    }
}
