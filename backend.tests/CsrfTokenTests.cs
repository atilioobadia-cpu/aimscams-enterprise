using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Aimscams.Enterprise.Api.Access;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace Aimscams.Enterprise.Api.Tests;

public class CsrfTokenTests
{
    [Fact]
    public async Task Token_endpoint_returns_token_cookie_and_no_store()
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.GetAsync("/api/antiforgery/token");
        var body = await response.Content.ReadFromJsonAsync<TokenResponse>();

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.False(string.IsNullOrWhiteSpace(body?.Token));
        Assert.Contains("token", await response.Content.ReadAsStringAsync(), StringComparison.Ordinal);
        Assert.True(response.Headers.TryGetValues("Set-Cookie", out var cookies));
        Assert.Contains(cookies!, value => value.Contains(".AimscamsCsrf"));
    }

    [Fact]
    public async Task Unsafe_request_with_auth_cookie_and_no_token_is_rejected()
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        await SignInAsync(client);

        var response = await client.PostAsync("/api/test-csrf/protected", content: null);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<ErrorResponse>();
        Assert.Equal("csrf-token-invalid", body?.Code);
    }

    [Fact]
    public async Task Unsafe_request_with_auth_cookie_and_valid_token_succeeds()
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        await SignInAsync(client);
        var token = await GetTokenAsync(client);

        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/test-csrf/protected");
        request.Headers.Add("RequestVerificationToken", token);
        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    [Fact]
    public async Task Token_from_another_cookie_jar_is_rejected()
    {
        await using var app = CreateTestApp();
        using var first = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        using var second = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        await SignInAsync(first);
        await SignInAsync(second);
        var firstToken = await GetTokenAsync(first);

        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/test-csrf/protected");
        request.Headers.Add("RequestVerificationToken", firstToken);
        var response = await second.SendAsync(request);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Form_upload_with_auth_cookie_and_no_token_is_rejected()
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        await SignInAsync(client);
        using var content = new MultipartFormDataContent();
        content.Add(new ByteArrayContent([0x61, 0x62, 0x63]), "file", "synthetic.csv");

        var response = await client.PostAsync("/api/test-csrf/protected-form", content);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<ErrorResponse>();
        Assert.Equal("csrf-token-invalid", body?.Code);
    }

    [Fact]
    public async Task Form_upload_with_auth_cookie_and_valid_token_succeeds()
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        await SignInAsync(client);
        var token = await GetTokenAsync(client);
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/test-csrf/protected-form");
        request.Headers.Add("RequestVerificationToken", token);
        using var content = new MultipartFormDataContent();
        content.Add(new ByteArrayContent([0x61, 0x62, 0x63]), "file", "synthetic.csv");
        request.Content = content;

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    [Fact]
    public async Task Import_upload_with_auth_cookie_and_no_token_is_rejected()
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        await SignInAsync(client);
        using var content = new MultipartFormDataContent();
        content.Add(new ByteArrayContent([0x61, 0x62, 0x63]), "file", "synthetic.csv");

        var response = await client.PostAsync("/api/imports/transactions", content);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<ErrorResponse>();
        Assert.Equal("csrf-token-invalid", body?.Code);
    }

    [Fact]
    public async Task Import_upload_with_auth_cookie_and_valid_token_reaches_authorization()
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        await SignInAsync(client);
        var token = await GetTokenAsync(client);
        using var request = new HttpRequestMessage(HttpMethod.Post, "/api/imports/transactions");
        request.Headers.Add("RequestVerificationToken", token);
        using var content = new MultipartFormDataContent();
        content.Add(new ByteArrayContent([0x61, 0x62, 0x63]), "file", "synthetic.csv");
        request.Content = content;

        var response = await client.SendAsync(request);

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Safe_request_with_auth_cookie_does_not_need_token()
    {
        await using var app = CreateTestApp();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        await SignInAsync(client);

        var response = await client.GetAsync("/api/test-csrf/safe");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("safe", await response.Content.ReadAsStringAsync());
    }

    private static async Task SignInAsync(HttpClient client)
    {
        var response = await client.PostAsync("/test-csrf/sign-in", content: null);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
    }

    private static async Task<string> GetTokenAsync(HttpClient client)
    {
        var response = await client.GetAsync("/api/antiforgery/token");
        response.EnsureSuccessStatusCode();
        var body = await response.Content.ReadFromJsonAsync<TokenResponse>();
        Assert.False(string.IsNullOrWhiteSpace(body?.Token));
        return body!.Token!;
    }

    private static WebApplicationFactory<Program> CreateTestApp()
    {
        var dbName = $"csrf-{Guid.NewGuid():N}";
        return new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
                services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(dbName));
                services.AddDataProtection().UseEphemeralDataProtectionProvider();
                services.AddTransient<IStartupFilter, CsrfTestEndpointFilter>();
                services.Configure<CookieAuthenticationOptions>(
                    CookieAuthenticationDefaults.AuthenticationScheme,
                    options => options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest);
            });
        });
    }

    private sealed record TokenResponse(string Token);
    private sealed record ErrorResponse(string Code);

    private sealed class CsrfTestEndpointFilter : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.UseRouting();
            app.Use(async (context, nextMiddleware) =>
            {
                if (context.Request.Path == "/test-csrf/sign-in")
                {
                    var db = context.RequestServices.GetRequiredService<EnterpriseDbContext>();
                    var userId = Guid.NewGuid();
                    var session = StaffSession.Create(userId, DateTimeOffset.UtcNow);
                    db.StaffSessions.Add(session);
                    await db.SaveChangesAsync();

                    var claims = new[]
                    {
                        new Claim(ClaimTypes.NameIdentifier, userId.ToString()),
                        new Claim(ClaimTypes.Name, "CSRF synthetic staff"),
                        new Claim("sid", session.Id.ToString()),
                        new Claim("amr", "mfa"),
                    };
                    var principal = new ClaimsPrincipal(new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme));
                    await context.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);
                    context.Response.StatusCode = StatusCodes.Status204NoContent;
                    return;
                }
                await nextMiddleware();
            });
            next(app);
            app.UseEndpoints(endpoints =>
            {
                endpoints.MapGet("/api/test-csrf/safe", () => "safe").RequireAuthorization();
                endpoints.MapPost("/api/test-csrf/protected", () => Results.NoContent()).RequireAuthorization();
                endpoints.MapPost("/api/test-csrf/protected-form", (IFormFile file) => Results.NoContent()).RequireAuthorization();
            });
        };
    }
}
