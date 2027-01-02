using System.Net;
using System.Net.Http.Json;
using Aimscams.Enterprise.Api.Security;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class Wave4ApiSecurityTests
{
    private static WebApplicationFactory<Program> CreateApp(string database, IDictionary<string, string?>? configOverrides = null) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            if (configOverrides is not null)
            {
                builder.ConfigureAppConfiguration((_, cfg) => cfg.AddInMemoryCollection(configOverrides));
            }
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
                services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(database));
                services.AddSingleton(new Aimscams.Enterprise.Api.Access.PasswordResetTimingOptions(0, 0));
                services.AddSingleton(new Aimscams.Enterprise.Api.Access.EmailChallengeKey(Enumerable.Repeat((byte)0x42, 32).ToArray()));
            });
        });

    [Fact]
    public void ClientIpResolver_walks_trusted_proxies_right_to_left_and_ignores_untrusted_xff()
    {
        var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
        {
            ["RateLimiting:TrustedProxies:0"] = "127.0.0.1",
            ["RateLimiting:TrustedProxies:1"] = "10.0.0.1",
        }).Build();

        var trustedCtx = new DefaultHttpContext();
        trustedCtx.Connection.RemoteIpAddress = IPAddress.Loopback;
        trustedCtx.Request.Headers["X-Forwarded-For"] = "198.51.100.99, 203.0.113.5, 10.0.0.1";
        Assert.Equal("203.0.113.5", ClientIpResolver.Resolve(trustedCtx, config));

        var untrustedCtx = new DefaultHttpContext();
        untrustedCtx.Connection.RemoteIpAddress = IPAddress.Parse("198.51.100.42");
        untrustedCtx.Request.Headers["X-Forwarded-For"] = "127.0.0.1";
        Assert.Equal("198.51.100.42", ClientIpResolver.Resolve(untrustedCtx, config));
    }

    [Fact]
    public async Task Auth_rate_limiter_partitions_by_client_ip()
    {
        await using var app = CreateApp(Guid.NewGuid().ToString(), new Dictionary<string, string?>
        {
            ["RateLimiting:TrustedProxies:0"] = "unknown",
        });
        // Direct peer in TestServer is null ("unknown"); configure remote IP via middleware on a dedicated factory.
        await using var ipApp = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.ConfigureAppConfiguration((_, cfg) => cfg.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["RateLimiting:TrustedProxies:0"] = "127.0.0.1",
            }));
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
                services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(Guid.NewGuid().ToString()));
                services.AddTransient<IStartupFilter, LoopbackPeerFilter>();
                services.AddSingleton(new Aimscams.Enterprise.Api.Access.PasswordResetTimingOptions(0, 0));
            });
        });

        using var client = ipApp.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
        HttpStatusCode lastStatus = HttpStatusCode.OK;
        for (var i = 0; i < 21; i++)
        {
            using var req = new HttpRequestMessage(HttpMethod.Post, "/api/auth/password-reset/start")
            {
                Content = JsonContent.Create(new { email = "rate-limit-a@example.invalid" })
            };
            req.Headers.Add("X-Forwarded-For", "203.0.113.10");
            using var res = await client.SendAsync(req);
            lastStatus = res.StatusCode;
        }
        Assert.Equal(HttpStatusCode.TooManyRequests, lastStatus);

        using var otherCaller = new HttpRequestMessage(HttpMethod.Post, "/api/auth/password-reset/start")
        {
            Content = JsonContent.Create(new { email = "rate-limit-b@example.invalid" })
        };
        otherCaller.Headers.Add("X-Forwarded-For", "203.0.113.11");
        using var otherRes = await client.SendAsync(otherCaller);
        Assert.NotEqual(HttpStatusCode.TooManyRequests, otherRes.StatusCode);
    }

    [Fact]
    public async Task Minimal_api_data_annotations_are_enforced_at_runtime()
    {
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var badEmail = await client.PostAsJsonAsync("/api/auth/login", new { email = "not-an-email", password = "Valid-Password1!" });
        var badEmailBody = await badEmail.Content.ReadAsStringAsync();
        Assert.True(badEmail.StatusCode == HttpStatusCode.BadRequest, $"Expected 400, got {(int)badEmail.StatusCode}: {badEmailBody}");

        var badOtp = await client.PostAsJsonAsync("/api/auth/verify-otp", new { challengeId = Guid.NewGuid(), code = "123" });
        var badOtpBody = await badOtp.Content.ReadAsStringAsync();
        Assert.True(badOtp.StatusCode == HttpStatusCode.BadRequest, $"Expected 400, got {(int)badOtp.StatusCode}: {badOtpBody}");

        var shortPassword = await client.PostAsJsonAsync("/api/auth/password-reset/complete", new { resetToken = "tok", newPassword = "short" });
        var shortPwBody = await shortPassword.Content.ReadAsStringAsync();
        Assert.True(shortPassword.StatusCode == HttpStatusCode.BadRequest, $"Expected 400, got {(int)shortPassword.StatusCode}: {shortPwBody}");
    }

    [Fact]
    public async Task Api_responses_emit_security_headers_without_deprecated_xss_header()
    {
        await using var app = CreateApp(Guid.NewGuid().ToString());
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var response = await client.GetAsync("/api/auth/me");
        Assert.True(response.Headers.Contains("Content-Security-Policy"));
        Assert.Equal("nosniff", string.Join(",", response.Headers.GetValues("X-Content-Type-Options")));
        Assert.Equal("DENY", string.Join(",", response.Headers.GetValues("X-Frame-Options")));
        Assert.Contains("no-store", string.Join(",", response.Headers.GetValues("Cache-Control")));
        Assert.False(response.Headers.Contains("X-XSS-Protection"));
    }

    private sealed class LoopbackPeerFilter : IStartupFilter
    {
        public Action<Microsoft.AspNetCore.Builder.IApplicationBuilder> Configure(
            Action<Microsoft.AspNetCore.Builder.IApplicationBuilder> next) => app =>
        {
            app.Use((ctx, nxt) =>
            {
                ctx.Connection.RemoteIpAddress ??= IPAddress.Loopback;
                return nxt(ctx);
            });
            next(app);
        };
    }
}
