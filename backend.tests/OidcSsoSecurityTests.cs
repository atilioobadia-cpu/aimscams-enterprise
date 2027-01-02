using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Messaging;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using IEmailSender = Aimscams.Enterprise.Api.Messaging.IEmailSender;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class OidcSsoSecurityTests
{
    private const string TestIssuer = "https://accounts.google.com";
    private const string TestClientId = "test-aimscams-client-id";
    private const string TestClientSecret = "test-aimscams-super-secret";
    private const string TestPublicBaseUrl = "https://app.mfsl.co.tz";

    [Fact]
    public async Task Disabled_by_default_config_reports_disabled_and_start_returns_404()
    {
        await using var app = CreateTestApp(options => options.Enabled = false);
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var configResp = await client.GetAsync("/api/auth/sso/config");
        Assert.Equal(HttpStatusCode.OK, configResp.StatusCode);
        Assert.True(configResp.Headers.CacheControl?.NoStore);
        var configJson = await configResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.False(configJson.GetProperty("enabled").GetBoolean());

        var startResp = await client.GetAsync("/api/auth/sso/start");
        Assert.Equal(HttpStatusCode.NotFound, startResp.StatusCode);
    }

    [Fact]
    public async Task Enabled_config_exposes_safe_metadata_and_never_leaks_secrets()
    {
        await using var app = CreateTestApp(options =>
        {
            options.Enabled = true;
            options.ProviderLabel = "Google";
            options.AllowedEmailDomains = ["mfsl.co.tz"];
            options.AllowLocalPasswordFallback = true;
            options.RequireLocalOtp = true;
        });
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });

        var resp = await client.GetAsync("/api/auth/sso/config");
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        var raw = await resp.Content.ReadAsStringAsync();
        Assert.DoesNotContain(TestClientId, raw, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(TestClientSecret, raw, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(TestIssuer, raw, StringComparison.OrdinalIgnoreCase);

        using var doc = JsonDocument.Parse(raw);
        Assert.True(doc.RootElement.GetProperty("enabled").GetBoolean());
        Assert.Equal("Google", doc.RootElement.GetProperty("providerLabel").GetString());
        Assert.True(doc.RootElement.GetProperty("allowLocalPasswordFallback").GetBoolean());
        Assert.True(doc.RootElement.GetProperty("requireLocalOtp").GetBoolean());
        Assert.Equal("mfsl.co.tz", doc.RootElement.GetProperty("allowedDomains")[0].GetString());
    }

    [Fact]
    public async Task Start_sets_httponly_lax_state_cookie_and_redirects_with_pkce_s256_and_hd()
    {
        using var keys = new EphemeralRsaKeyPair();
        await using var app = CreateTestApp(options =>
        {
            options.Enabled = true;
            options.HostedDomainHint = "mfsl.co.tz";
        }, keys);
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });

        var resp = await client.GetAsync("/api/auth/sso/start?returnUrl=%2Fclients");
        Assert.Equal(HttpStatusCode.Redirect, resp.StatusCode);
        Assert.NotNull(resp.Headers.Location);

        var query = QueryHelpers.ParseQuery(resp.Headers.Location!.Query);
        Assert.Equal("code", query["response_type"].ToString());
        Assert.Equal(TestClientId, query["client_id"].ToString());
        Assert.Equal("S256", query["code_challenge_method"].ToString());
        Assert.False(string.IsNullOrWhiteSpace(query["code_challenge"].ToString()));
        Assert.False(string.IsNullOrWhiteSpace(query["state"].ToString()));
        Assert.False(string.IsNullOrWhiteSpace(query["nonce"].ToString()));
        Assert.Equal("mfsl.co.tz", query["hd"].ToString());

        Assert.True(resp.Headers.TryGetValues("Set-Cookie", out var cookies));
        var stateCookie = cookies!.Single(c => c.Contains("oidc-state", StringComparison.OrdinalIgnoreCase));
        Assert.Contains("httponly", stateCookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=lax", stateCookie, StringComparison.OrdinalIgnoreCase);
    }

    [Theory]
    [InlineData("https://evil.example/phish", "/dashboard")]
    [InlineData("//evil.example/phish", "/dashboard")]
    [InlineData("/\\evil", "/dashboard")]
    [InlineData("/access?ssoError=foo", "/dashboard")]
    [InlineData("/clients", "/clients")]
    [InlineData("/reports/msp?year=2027", "/reports/msp?year=2027")]
    public void SanitizeReturnUrl_blocks_open_redirects_and_preserves_safe_paths(string input, string expected)
    {
        Assert.Equal(expected, OidcSsoService.SanitizeReturnUrl(input));
    }

    [Fact]
    public async Task Happy_path_callback_mints_session_cookie_audits_login_and_authenticates_me()
    {
        using var keys = new EphemeralRsaKeyPair();
        var exchanger = new FakeOidcTokenExchanger();
        var mailer = new FakeEmailSender();
        await using var app = CreateTestApp(options => options.Enabled = true, keys, exchanger, mailer);
        var user = await SeedStaffUserAsync(app, "officer@mfsl.co.tz");
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });

        var (state, nonce) = await StartAndReadParamsAsync(client, "/clients");
        var codeChallenge = LastCodeChallenge;
        exchanger.Handler = fields =>
        {
            var expectedChallenge = Base64UrlEncoder.Encode(
                SHA256.HashData(Encoding.ASCII.GetBytes(fields["code_verifier"])));
            Assert.Equal(codeChallenge, expectedChallenge);
            var idToken = keys.SignIdToken(TestIssuer, TestClientId, nonce, "officer@mfsl.co.tz", emailVerified: true);
            return Task.FromResult<OidcTokenResponse?>(new OidcTokenResponse(idToken, null));
        };

        var callbackResp = await client.GetAsync($"/api/auth/sso/callback?code=auth-code-1&state={Uri.EscapeDataString(state)}");
        Assert.Equal(HttpStatusCode.Redirect, callbackResp.StatusCode);
        Assert.Equal("/access?sso=complete&returnUrl=%2Fclients", callbackResp.Headers.Location?.ToString());

        // State cookie must be cleared immediately.
        Assert.True(callbackResp.Headers.TryGetValues("Set-Cookie", out var setCookies));
        Assert.Contains(setCookies!, c => c.Contains("oidc-state", StringComparison.OrdinalIgnoreCase) && c.Contains("expires=Thu, 01 Jan 1970", StringComparison.OrdinalIgnoreCase));

        // Authenticated /api/auth/me works using the minted StaffSession + cookie.
        var meResp = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.OK, meResp.StatusCode);
        var meJson = await meResp.Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(meJson.GetProperty("authenticated").GetBoolean());
        Assert.Equal(user.Id.ToString(), meJson.GetProperty("userId").GetString());

        // AuditEvent recorded.
        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.Contains(await db.AuditEvents.ToListAsync(),
            e => e.TargetUserId == user.Id && e.Action == "sso-sign-in" && e.Outcome == "success");
    }

    [Fact]
    public async Task Callback_rejects_missing_or_tampered_state_and_clears_cookie()
    {
        using var keys = new EphemeralRsaKeyPair();
        await using var app = CreateTestApp(options => options.Enabled = true, keys);
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });

        _ = await StartAndReadParamsAsync(client, "/dashboard");
        var resp = await client.GetAsync("/api/auth/sso/callback?code=auth-code&state=tampered-state");
        Assert.Equal(HttpStatusCode.Redirect, resp.StatusCode);
        Assert.Equal("/access?ssoError=sso_state_invalid", resp.Headers.Location?.ToString());
        Assert.True(resp.Headers.TryGetValues("Set-Cookie", out var setCookies));
        Assert.Contains(setCookies!, c => c.Contains("oidc-state", StringComparison.OrdinalIgnoreCase) && c.Contains("expires=Thu, 01 Jan 1970", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public async Task Callback_rejects_invalid_rsa_signature_and_alg_none_token()
    {
        using var trustedKeys = new EphemeralRsaKeyPair();
        using var attackerKeys = new EphemeralRsaKeyPair();
        var exchanger = new FakeOidcTokenExchanger();
        await using var app = CreateTestApp(options => options.Enabled = true, trustedKeys, exchanger);
        await SeedStaffUserAsync(app, "officer@mfsl.co.tz");
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });

        // Wrong signing key
        var (state1, nonce1) = await StartAndReadParamsAsync(client, "/dashboard");
        exchanger.Handler = _ => Task.FromResult<OidcTokenResponse?>(
            new OidcTokenResponse(attackerKeys.SignIdToken(TestIssuer, TestClientId, nonce1, "officer@mfsl.co.tz", true), null));
        var resp1 = await client.GetAsync($"/api/auth/sso/callback?code=c1&state={Uri.EscapeDataString(state1)}");
        Assert.Equal("/access?ssoError=sso_token_invalid", resp1.Headers.Location?.ToString());

        // Unsigned alg=none token
        var (state2, nonce2) = await StartAndReadParamsAsync(client, "/dashboard");
        var unsignedHeader = Base64UrlEncoder.Encode("""{"alg":"none","typ":"JWT"}""");
        var unsignedPayload = Base64UrlEncoder.Encode(JsonSerializer.Serialize(new
        {
            iss = TestIssuer,
            aud = TestClientId,
            sub = "user-1",
            email = "officer@mfsl.co.tz",
            email_verified = true,
            nonce = nonce2,
            exp = DateTimeOffset.UtcNow.AddMinutes(10).ToUnixTimeSeconds()
        }));
        exchanger.Handler = _ => Task.FromResult<OidcTokenResponse?>(
            new OidcTokenResponse($"{unsignedHeader}.{unsignedPayload}.", null));
        var resp2 = await client.GetAsync($"/api/auth/sso/callback?code=c2&state={Uri.EscapeDataString(state2)}");
        Assert.Equal("/access?ssoError=sso_token_invalid", resp2.Headers.Location?.ToString());
    }

    [Fact]
    public async Task Callback_rejects_mismatched_nonce()
    {
        using var keys = new EphemeralRsaKeyPair();
        var exchanger = new FakeOidcTokenExchanger();
        await using var app = CreateTestApp(options => options.Enabled = true, keys, exchanger);
        await SeedStaffUserAsync(app, "officer@mfsl.co.tz");
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });

        var (state, _) = await StartAndReadParamsAsync(client, "/dashboard");
        exchanger.Handler = _ => Task.FromResult<OidcTokenResponse?>(
            new OidcTokenResponse(keys.SignIdToken(TestIssuer, TestClientId, "wrong-nonce", "officer@mfsl.co.tz", true), null));

        var resp = await client.GetAsync($"/api/auth/sso/callback?code=c1&state={Uri.EscapeDataString(state)}");
        Assert.Equal("/access?ssoError=sso_state_invalid", resp.Headers.Location?.ToString());
    }

    [Fact]
    public async Task Callback_rejects_disallowed_email_domain()
    {
        using var keys = new EphemeralRsaKeyPair();
        var exchanger = new FakeOidcTokenExchanger();
        await using var app = CreateTestApp(options =>
        {
            options.Enabled = true;
            options.AllowedEmailDomains = ["mfsl.co.tz"];
        }, keys, exchanger);
        await SeedStaffUserAsync(app, "outsider@gmail.com");
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });

        var (state, nonce) = await StartAndReadParamsAsync(client, "/dashboard");
        exchanger.Handler = _ => Task.FromResult<OidcTokenResponse?>(
            new OidcTokenResponse(keys.SignIdToken(TestIssuer, TestClientId, nonce, "outsider@gmail.com", true), null));

        var resp = await client.GetAsync($"/api/auth/sso/callback?code=c1&state={Uri.EscapeDataString(state)}");
        Assert.Equal("/access?ssoError=sso_domain_not_allowed", resp.Headers.Location?.ToString());
    }

    [Fact]
    public async Task Callback_rejects_unverified_email()
    {
        using var keys = new EphemeralRsaKeyPair();
        var exchanger = new FakeOidcTokenExchanger();
        await using var app = CreateTestApp(options =>
        {
            options.Enabled = true;
            options.RequireVerifiedEmail = true;
        }, keys, exchanger);
        await SeedStaffUserAsync(app, "officer@mfsl.co.tz");
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });

        var (state, nonce) = await StartAndReadParamsAsync(client, "/dashboard");
        exchanger.Handler = _ => Task.FromResult<OidcTokenResponse?>(
            new OidcTokenResponse(keys.SignIdToken(TestIssuer, TestClientId, nonce, "officer@mfsl.co.tz", emailVerified: false), null));

        var resp = await client.GetAsync($"/api/auth/sso/callback?code=c1&state={Uri.EscapeDataString(state)}");
        Assert.Equal("/access?ssoError=sso_email_unverified", resp.Headers.Location?.ToString());
    }

    [Fact]
    public async Task Callback_rejects_uninvited_and_disabled_users_without_auto_provisioning()
    {
        using var keys = new EphemeralRsaKeyPair();
        var exchanger = new FakeOidcTokenExchanger();
        await using var app = CreateTestApp(options => options.Enabled = true, keys, exchanger);
        await SeedStaffUserAsync(app, "disabled@mfsl.co.tz", isDisabled: true);
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });

        var (state1, nonce1) = await StartAndReadParamsAsync(client, "/dashboard");
        exchanger.Handler = _ => Task.FromResult<OidcTokenResponse?>(
            new OidcTokenResponse(keys.SignIdToken(TestIssuer, TestClientId, nonce1, "ghost@mfsl.co.tz", true), null));
        var resp1 = await client.GetAsync($"/api/auth/sso/callback?code=c1&state={Uri.EscapeDataString(state1)}");
        Assert.Equal("/access?ssoError=sso_account_not_authorized", resp1.Headers.Location?.ToString());

        var (state2, nonce2) = await StartAndReadParamsAsync(client, "/dashboard");
        exchanger.Handler = _ => Task.FromResult<OidcTokenResponse?>(
            new OidcTokenResponse(keys.SignIdToken(TestIssuer, TestClientId, nonce2, "disabled@mfsl.co.tz", true), null));
        var resp2 = await client.GetAsync($"/api/auth/sso/callback?code=c2&state={Uri.EscapeDataString(state2)}");
        Assert.Equal("/access?ssoError=sso_account_not_authorized", resp2.Headers.Location?.ToString());

        using var scope = app.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        Assert.DoesNotContain(await db.Users.ToListAsync(), u => u.Email == "ghost@mfsl.co.tz");
    }

    [Fact]
    public async Task Callback_rejects_locked_out_user()
    {
        using var keys = new EphemeralRsaKeyPair();
        var exchanger = new FakeOidcTokenExchanger();
        await using var app = CreateTestApp(options => options.Enabled = true, keys, exchanger);
        var user = await SeedStaffUserAsync(app, "locked@mfsl.co.tz");
        using (var scope = app.Services.CreateScope())
        {
            var security = scope.ServiceProvider.GetRequiredService<AccountSecurityService>();
            var now = DateTimeOffset.UtcNow;
            for (var i = 0; i < 6; i++)
            {
                await security.RegisterFailureAsync(user.Id, AuthFactor.Password, now);
            }
        }

        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });
        var (state, nonce) = await StartAndReadParamsAsync(client, "/dashboard");
        exchanger.Handler = _ => Task.FromResult<OidcTokenResponse?>(
            new OidcTokenResponse(keys.SignIdToken(TestIssuer, TestClientId, nonce, "locked@mfsl.co.tz", true), null));

        var resp = await client.GetAsync($"/api/auth/sso/callback?code=c1&state={Uri.EscapeDataString(state)}");
        Assert.Equal("/access?ssoError=sso_account_locked", resp.Headers.Location?.ToString());
    }

    [Fact]
    public async Task RequireLocalOtp_issues_email_challenge_without_minting_auth_cookie()
    {
        using var keys = new EphemeralRsaKeyPair();
        var exchanger = new FakeOidcTokenExchanger();
        var mailer = new FakeEmailSender();
        await using var app = CreateTestApp(options =>
        {
            options.Enabled = true;
            options.RequireLocalOtp = true;
        }, keys, exchanger, mailer);
        await SeedStaffUserAsync(app, "otpuser@mfsl.co.tz");
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });

        var (state, nonce) = await StartAndReadParamsAsync(client, "/clients");
        exchanger.Handler = _ => Task.FromResult<OidcTokenResponse?>(
            new OidcTokenResponse(keys.SignIdToken(TestIssuer, TestClientId, nonce, "otpuser@mfsl.co.tz", true), null));

        var resp = await client.GetAsync($"/api/auth/sso/callback?code=c1&state={Uri.EscapeDataString(state)}");
        Assert.Equal(HttpStatusCode.Redirect, resp.StatusCode);
        var location = resp.Headers.Location!.ToString();
        Assert.StartsWith("/access?ssoChallenge=", location, StringComparison.Ordinal);
        Assert.Contains("returnUrl=%2Fclients", location, StringComparison.Ordinal);
        Assert.Equal(1, mailer.SentCount);

        var meResp = await client.GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, meResp.StatusCode);
    }

    [Fact]
    public async Task RequireIdpMfaClaim_rejects_missing_mfa_and_accepts_mfa_amr()
    {
        using var keys = new EphemeralRsaKeyPair();
        var exchanger = new FakeOidcTokenExchanger();
        await using var app = CreateTestApp(options =>
        {
            options.Enabled = true;
            options.RequireIdpMfaClaim = true;
        }, keys, exchanger);
        await SeedStaffUserAsync(app, "mfauser@mfsl.co.tz");
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, HandleCookies = true });

        // Missing MFA amr -> rejected
        var (state1, nonce1) = await StartAndReadParamsAsync(client, "/dashboard");
        exchanger.Handler = _ => Task.FromResult<OidcTokenResponse?>(
            new OidcTokenResponse(keys.SignIdToken(TestIssuer, TestClientId, nonce1, "mfauser@mfsl.co.tz", true, amr: ["pwd"]), null));
        var resp1 = await client.GetAsync($"/api/auth/sso/callback?code=c1&state={Uri.EscapeDataString(state1)}");
        Assert.Equal("/access?ssoError=sso_mfa_required", resp1.Headers.Location?.ToString());

        // Contains mfa amr -> accepted
        var (state2, nonce2) = await StartAndReadParamsAsync(client, "/dashboard");
        exchanger.Handler = _ => Task.FromResult<OidcTokenResponse?>(
            new OidcTokenResponse(keys.SignIdToken(TestIssuer, TestClientId, nonce2, "mfauser@mfsl.co.tz", true, amr: ["pwd", "mfa"]), null));
        var resp2 = await client.GetAsync($"/api/auth/sso/callback?code=c2&state={Uri.EscapeDataString(state2)}");
        Assert.Equal("/access?sso=complete&returnUrl=%2Fdashboard", resp2.Headers.Location?.ToString());
    }

    [Theory]
    [InlineData("http://accounts.google.com")]
    [InlineData("https://127.0.0.1/oidc")]
    [InlineData("https://10.0.0.5/oidc")]
    [InlineData("https://user:pass@accounts.google.com")]
    [InlineData("https://localhost/oidc")]
    public void Options_validate_rejects_insecure_private_or_credentialed_authorities_in_production(string authority)
    {
        var opts = new OidcSsoOptions
        {
            Enabled = true,
            Authority = authority,
            ClientId = "client-1",
            AllowInsecureAuthorityInDevelopment = true // must be ignored outside Development
        };

        var result = opts.Validate(isDevelopment: false);
        Assert.False(result.IsValid);
    }

    private string LastCodeChallenge = "";

    private async Task<(string State, string Nonce)> StartAndReadParamsAsync(HttpClient client, string returnUrl)
    {
        var resp = await client.GetAsync($"/api/auth/sso/start?returnUrl={Uri.EscapeDataString(returnUrl)}");
        Assert.Equal(HttpStatusCode.Redirect, resp.StatusCode);
        var query = QueryHelpers.ParseQuery(resp.Headers.Location!.Query);
        LastCodeChallenge = query["code_challenge"].ToString();
        return (query["state"].ToString(), query["nonce"].ToString());
    }

    private static async Task<StaffUser> SeedStaffUserAsync(
        WebApplicationFactory<Program> app, string email, bool isDisabled = false)
    {
        using var scope = app.Services.CreateScope();
        var users = scope.ServiceProvider.GetRequiredService<UserManager<StaffUser>>();
        var user = new StaffUser
        {
            Id = Guid.NewGuid(),
            InstitutionId = Guid.NewGuid(),
            UserName = email,
            Email = email,
            EmailConfirmed = true,
            LockoutEnabled = true,
            IsDisabled = isDisabled,
            FullName = "Test Staff"
        };
        var result = await users.CreateAsync(user, "Strong-P@ssw0rd!2027");
        Assert.True(result.Succeeded, string.Join(", ", result.Errors.Select(e => e.Description)));
        return user;
    }

    private static WebApplicationFactory<Program> CreateTestApp(
        Action<OidcSsoOptions> configureOidc,
        EphemeralRsaKeyPair? keys = null,
        FakeOidcTokenExchanger? exchanger = null,
        FakeEmailSender? mailer = null)
    {
        var dbName = $"oidc-{Guid.NewGuid():N}";
        return new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<EnterpriseDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<EnterpriseDbContext>>();
                services.AddDbContext<EnterpriseDbContext>(options => options.UseInMemoryDatabase(dbName));
                services.AddDataProtection().UseEphemeralDataProtectionProvider();
                services.Configure<CookieAuthenticationOptions>(
                    CookieAuthenticationDefaults.AuthenticationScheme,
                    options => options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest);

                services.PostConfigure<OidcSsoOptions>(options =>
                {
                    options.Authority = TestIssuer;
                    options.ClientId = TestClientId;
                    options.ClientSecret = TestClientSecret;
                    options.PublicBaseUrl = TestPublicBaseUrl;
                    options.AllowedEmailDomains = ["mfsl.co.tz"];
                    options.RequireVerifiedEmail = true;
                    options.AllowLocalPasswordFallback = true;
                    configureOidc(options);
                });

                services.RemoveAll<IOidcDiscoveryProvider>();
                services.AddSingleton<IOidcDiscoveryProvider>(
                    new FakeOidcDiscoveryProvider(keys ?? new EphemeralRsaKeyPair()));

                services.RemoveAll<IOidcTokenExchanger>();
                services.AddSingleton<IOidcTokenExchanger>(exchanger ?? new FakeOidcTokenExchanger());

                services.RemoveAll<EmailChallengeKey>();
                services.AddSingleton(new EmailChallengeKey(RandomNumberGenerator.GetBytes(32)));

                services.RemoveAll<IEmailSender>();
                services.AddSingleton<IEmailSender>(mailer ?? new FakeEmailSender());
            });
        });
    }

    private sealed class EphemeralRsaKeyPair : IDisposable
    {
        private readonly RSA _rsa = RSA.Create(2048);
        public RsaSecurityKey SecurityKey { get; }

        public EphemeralRsaKeyPair()
        {
            SecurityKey = new RsaSecurityKey(_rsa) { KeyId = Guid.NewGuid().ToString("N") };
        }

        public string SignIdToken(
            string issuer,
            string audience,
            string nonce,
            string email,
            bool emailVerified,
            string[]? amr = null)
        {
            var claims = new Dictionary<string, object>
            {
                ["sub"] = $"sub-{email}",
                ["email"] = email,
                ["email_verified"] = emailVerified,
                ["nonce"] = nonce
            };
            if (amr is not null)
            {
                claims["amr"] = amr;
            }

            var handler = new JsonWebTokenHandler();
            return handler.CreateToken(new SecurityTokenDescriptor
            {
                Issuer = issuer,
                Audience = audience,
                Claims = claims,
                Expires = DateTime.UtcNow.AddMinutes(10),
                NotBefore = DateTime.UtcNow.AddMinutes(-1),
                IssuedAt = DateTime.UtcNow,
                SigningCredentials = new SigningCredentials(SecurityKey, SecurityAlgorithms.RsaSha256)
            });
        }

        public void Dispose() => _rsa.Dispose();
    }

    private sealed class FakeOidcDiscoveryProvider(EphemeralRsaKeyPair keyPair) : IOidcDiscoveryProvider
    {
        public Task<OpenIdConnectConfiguration> GetConfigurationAsync(
            OidcSsoOptions options, CancellationToken cancellationToken)
        {
            var config = new OpenIdConnectConfiguration
            {
                Issuer = TestIssuer,
                AuthorizationEndpoint = $"{TestIssuer}/o/oauth2/v2/auth",
                TokenEndpoint = $"{TestIssuer}/token"
            };
            config.SigningKeys.Add(keyPair.SecurityKey);
            return Task.FromResult(config);
        }
    }

    private sealed class FakeOidcTokenExchanger : IOidcTokenExchanger
    {
        public Func<Dictionary<string, string>, Task<OidcTokenResponse?>> Handler { get; set; } =
            _ => Task.FromResult<OidcTokenResponse?>(null);

        public Task<OidcTokenResponse?> ExchangeCodeAsync(
            Uri tokenEndpoint,
            Dictionary<string, string> formFields,
            bool bypassSsrfInDev,
            CancellationToken cancellationToken) => Handler(formFields);
    }

    private sealed class FakeEmailSender : IEmailSender
    {
        public int SentCount { get; private set; }

        public Task SendAsync(
            string to, string subject, string textBody, CancellationToken cancellationToken, string? htmlBody = null)
        {
            SentCount++;
            return Task.CompletedTask;
        }
    }
}
