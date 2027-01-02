using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Security;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Protocols;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;

namespace Aimscams.Enterprise.Api.Access;

public sealed record OidcTokenResponse(string? IdToken, string? Error);

public interface IOidcDiscoveryProvider
{
    Task<OpenIdConnectConfiguration> GetConfigurationAsync(
        OidcSsoOptions options, CancellationToken cancellationToken);
}

public interface IOidcTokenExchanger
{
    Task<OidcTokenResponse?> ExchangeCodeAsync(
        Uri tokenEndpoint,
        Dictionary<string, string> formFields,
        bool bypassSsrfInDev,
        CancellationToken cancellationToken);
}

public sealed class OidcDiscoveryProvider(
    IHttpClientFactory httpClientFactory,
    IWebHostEnvironment env) : IOidcDiscoveryProvider
{
    private readonly ConcurrentDictionary<string, ConfigurationManager<OpenIdConnectConfiguration>> _managers = new(StringComparer.OrdinalIgnoreCase);

    public async Task<OpenIdConnectConfiguration> GetConfigurationAsync(
        OidcSsoOptions options, CancellationToken cancellationToken)
    {
        var metadataAddress = BuildDiscoveryUrl(options.Authority);
        var bypassSsrfInDev = env.IsDevelopment() && options.AllowInsecureAuthorityInDevelopment;

        if (!bypassSsrfInDev)
        {
            var ssrf = await OutboundUrlValidator.ValidateOutboundUriAsync(
                new Uri(metadataAddress, UriKind.Absolute), cancellationToken);
            if (!ssrf.IsValid)
            {
                throw new InvalidOperationException($"OIDC discovery URL rejected: {ssrf.Error}");
            }
        }

        var manager = _managers.GetOrAdd(metadataAddress, address =>
        {
            var client = httpClientFactory.CreateClient("OidcSso");
            var retriever = new HttpDocumentRetriever(client)
            {
                RequireHttps = !bypassSsrfInDev
            };
            return new ConfigurationManager<OpenIdConnectConfiguration>(
                address,
                new OpenIdConnectConfigurationRetriever(),
                retriever);
        });

        return await manager.GetConfigurationAsync(cancellationToken);
    }

    public static string BuildDiscoveryUrl(string authority)
    {
        var trimmed = (authority ?? "").Trim().TrimEnd('/');
        if (trimmed.EndsWith("/.well-known/openid-configuration", StringComparison.OrdinalIgnoreCase))
        {
            return trimmed;
        }
        return $"{trimmed}/.well-known/openid-configuration";
    }
}

public sealed class HttpOidcTokenExchanger(
    IHttpClientFactory httpClientFactory) : IOidcTokenExchanger
{
    private const int MaxResponseBytes = 128 * 1024;

    public async Task<OidcTokenResponse?> ExchangeCodeAsync(
        Uri tokenEndpoint,
        Dictionary<string, string> formFields,
        bool bypassSsrfInDev,
        CancellationToken cancellationToken)
    {
        if (!bypassSsrfInDev)
        {
            var ssrf = await OutboundUrlValidator.ValidateOutboundUriAsync(tokenEndpoint, cancellationToken);
            if (!ssrf.IsValid)
            {
                throw new InvalidOperationException($"OIDC token endpoint rejected: {ssrf.Error}");
            }
        }

        var client = httpClientFactory.CreateClient("OidcSso");
        using var content = new FormUrlEncodedContent(formFields);
        using var response = await client.PostAsync(tokenEndpoint, content, cancellationToken);

        var bodyBytes = await ReadBoundedAsync(response.Content, MaxResponseBytes, cancellationToken);
        if (bodyBytes is null || bodyBytes.Length == 0)
        {
            return null;
        }

        try
        {
            using var doc = JsonDocument.Parse(bodyBytes);
            var root = doc.RootElement;
            string? idToken = null;
            string? error = null;

            if (root.TryGetProperty("id_token", out var idTokenProp) &&
                idTokenProp.ValueKind == JsonValueKind.String)
            {
                idToken = idTokenProp.GetString();
            }

            if (root.TryGetProperty("error", out var errorProp) &&
                errorProp.ValueKind == JsonValueKind.String)
            {
                error = errorProp.GetString();
            }

            if (!response.IsSuccessStatusCode)
            {
                return new OidcTokenResponse(null, error ?? $"http_{(int)response.StatusCode}");
            }

            return new OidcTokenResponse(idToken, error);
        }
        catch (JsonException)
        {
            return null;
        }
    }

    private static async Task<byte[]?> ReadBoundedAsync(
        HttpContent content, int maxBytes, CancellationToken cancellationToken)
    {
        if (content.Headers.ContentLength is { } len && len > maxBytes)
        {
            return null;
        }

        await using var stream = await content.ReadAsStreamAsync(cancellationToken);
        using var ms = new MemoryStream();
        var buffer = new byte[8192];
        var total = 0;
        int read;
        while ((read = await stream.ReadAsync(buffer, cancellationToken)) > 0)
        {
            total += read;
            if (total > maxBytes)
            {
                return null;
            }
            ms.Write(buffer, 0, read);
        }
        return ms.ToArray();
    }
}

public enum OidcCallbackStatus
{
    SignedIn,
    OtpRequired,
    Failed
}

public sealed record OidcCallbackOutcome(
    OidcCallbackStatus Status,
    string ReturnUrl = "/dashboard",
    Guid ChallengeId = default,
    string? ErrorCode = null)
{
    public static OidcCallbackOutcome SignedIn(string returnUrl) =>
        new(OidcCallbackStatus.SignedIn, returnUrl);

    public static OidcCallbackOutcome OtpRequired(Guid challengeId, string returnUrl) =>
        new(OidcCallbackStatus.OtpRequired, returnUrl, ChallengeId: challengeId);

    public static OidcCallbackOutcome Fail(string errorCode) =>
        new(OidcCallbackStatus.Failed, ErrorCode: errorCode);
}

public sealed class OidcSsoService(
    IOptions<OidcSsoOptions> optionsAccessor,
    IDataProtectionProvider dataProtectionProvider,
    IOidcDiscoveryProvider discoveryProvider,
    IOidcTokenExchanger tokenExchanger,
    UserManager<StaffUser> users,
    AccountSecurityService security,
    EmailChallengeIssuer otpIssuer,
    AuthenticationSessionService sessions,
    EnterpriseDbContext db,
    TimeProvider clock,
    IWebHostEnvironment env,
    ILogger<OidcSsoService> logger)
{
    private const string ProtectorPurpose = "Aimscams.OidcSso.State.v1";
    private static readonly TimeSpan StateLifetime = TimeSpan.FromMinutes(10);
    private static readonly TimeSpan FutureClockTolerance = TimeSpan.FromMinutes(1);

    private static readonly HashSet<string> AllowedSigningAlgorithms = new(StringComparer.Ordinal)
    {
        SecurityAlgorithms.RsaSha256,
        SecurityAlgorithms.RsaSha384,
        SecurityAlgorithms.RsaSha512,
        SecurityAlgorithms.RsaSsaPssSha256,
        SecurityAlgorithms.RsaSsaPssSha384,
        SecurityAlgorithms.RsaSsaPssSha512,
        SecurityAlgorithms.EcdsaSha256,
        SecurityAlgorithms.EcdsaSha384,
        SecurityAlgorithms.EcdsaSha512
    };

    private static readonly HashSet<string> MfaAmrValues = new(StringComparer.OrdinalIgnoreCase)
    {
        "mfa", "hwk", "otp", "sms", "fido", "swk"
    };

    private sealed record OidcStatePayload(
        string State,
        string Nonce,
        string CodeVerifier,
        string ReturnUrl,
        DateTimeOffset IssuedAtUtc);

    public string StateCookieName =>
        env.IsDevelopment() ? "aimscams-oidc-state" : "__Host-aimscams-oidc-state";

    private IDataProtector Protector => dataProtectionProvider.CreateProtector(ProtectorPurpose);

    public static string SanitizeReturnUrl(string? returnUrl)
    {
        if (string.IsNullOrWhiteSpace(returnUrl))
        {
            return "/dashboard";
        }

        var trimmed = returnUrl.Trim();
        if (trimmed.Length > 512 ||
            !trimmed.StartsWith("/", StringComparison.Ordinal) ||
            trimmed.StartsWith("//", StringComparison.Ordinal) ||
            trimmed.Contains('\\', StringComparison.Ordinal) ||
            trimmed.Contains('\r', StringComparison.Ordinal) ||
            trimmed.Contains('\n', StringComparison.Ordinal) ||
            trimmed.Contains("://", StringComparison.Ordinal))
        {
            return "/dashboard";
        }

        if (string.Equals(trimmed, "/access", StringComparison.OrdinalIgnoreCase) ||
            trimmed.StartsWith("/access?", StringComparison.OrdinalIgnoreCase))
        {
            return "/dashboard";
        }

        return trimmed;
    }

    public string BuildRedirectUri(HttpContext context, OidcSsoOptions options)
    {
        if (!string.IsNullOrWhiteSpace(options.PublicBaseUrl))
        {
            return $"{options.PublicBaseUrl.Trim().TrimEnd('/')}{options.CallbackPath}";
        }

        var scheme = env.IsDevelopment()
            ? (string.IsNullOrWhiteSpace(context.Request.Scheme) ? "http" : context.Request.Scheme)
            : "https";
        return $"{scheme}://{context.Request.Host}{options.CallbackPath}";
    }

    public async Task<string> StartChallengeAsync(
        HttpContext context, string? returnUrl, CancellationToken cancellationToken)
    {
        var options = optionsAccessor.Value;
        if (!options.Enabled)
        {
            throw new InvalidOperationException("OIDC Single Sign-On is not enabled.");
        }

        var validation = options.Validate(env.IsDevelopment());
        if (!validation.IsValid)
        {
            throw new InvalidOperationException(validation.Error ?? "OIDC configuration is invalid.");
        }

        var discovery = await discoveryProvider.GetConfigurationAsync(options, cancellationToken);
        if (string.IsNullOrWhiteSpace(discovery.AuthorizationEndpoint) ||
            !Uri.TryCreate(discovery.AuthorizationEndpoint, UriKind.Absolute, out var authEndpoint))
        {
            throw new InvalidOperationException("OIDC authorization endpoint is missing or invalid.");
        }

        var bypassSsrfInDev = env.IsDevelopment() && options.AllowInsecureAuthorityInDevelopment;
        if (!bypassSsrfInDev)
        {
            var check = OutboundUrlValidator.ValidateProviderBaseUrl(authEndpoint.AbsoluteUri, requireHttps: true);
            if (!check.IsValid)
            {
                throw new InvalidOperationException($"OIDC authorization endpoint rejected: {check.Error}");
            }
        }

        var state = CreateCryptoToken();
        var nonce = CreateCryptoToken();
        var codeVerifier = CreateCryptoToken();
        var codeChallenge = Base64UrlEncoder.Encode(
            SHA256.HashData(Encoding.ASCII.GetBytes(codeVerifier)));

        var payload = new OidcStatePayload(
            state,
            nonce,
            codeVerifier,
            SanitizeReturnUrl(returnUrl),
            clock.GetUtcNow());

        var protectedState = Protector.Protect(JsonSerializer.Serialize(payload));
        context.Response.Cookies.Append(
            StateCookieName,
            protectedState,
            BuildStateCookieOptions(includeMaxAge: true));

        var scopeSet = (options.Scopes ?? "openid email profile")
            .Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .ToList();
        if (!scopeSet.Contains("openid", StringComparer.Ordinal))
        {
            scopeSet.Insert(0, "openid");
        }
        if (!scopeSet.Contains("email", StringComparer.Ordinal))
        {
            scopeSet.Add("email");
        }

        var redirectUri = BuildRedirectUri(context, options);
        var query = new Dictionary<string, string?>
        {
            ["response_type"] = "code",
            ["client_id"] = options.ClientId.Trim(),
            ["redirect_uri"] = redirectUri,
            ["scope"] = string.Join(' ', scopeSet),
            ["state"] = state,
            ["nonce"] = nonce,
            ["code_challenge"] = codeChallenge,
            ["code_challenge_method"] = "S256"
        };

        if (!string.IsNullOrWhiteSpace(options.HostedDomainHint) &&
            Uri.TryCreate(options.Authority.Trim(), UriKind.Absolute, out var authorityUri))
        {
            var hint = options.HostedDomainHint.Trim().TrimStart('@');
            var host = authorityUri.DnsSafeHost;
            if (host.EndsWith("google.com", StringComparison.OrdinalIgnoreCase))
            {
                query["hd"] = hint;
            }
            else if (host.EndsWith("microsoftonline.com", StringComparison.OrdinalIgnoreCase))
            {
                query["domain_hint"] = hint;
            }
        }

        return QueryHelpers.AddQueryString(authEndpoint.AbsoluteUri, query);
    }

    public async Task<OidcCallbackOutcome> CompleteCallbackAsync(
        HttpContext context,
        string? code,
        string? state,
        string? idpError,
        CancellationToken cancellationToken)
    {
        // Always delete the one-time state cookie first to prevent replay attacks.
        var cookieValue = context.Request.Cookies[StateCookieName];
        context.Response.Cookies.Delete(StateCookieName, BuildStateCookieOptions(includeMaxAge: false));

        if (!string.IsNullOrWhiteSpace(idpError))
        {
            var mapped = string.Equals(idpError, "access_denied", StringComparison.OrdinalIgnoreCase)
                ? "sso_cancelled"
                : "sso_provider_error";
            logger.LogInformation("OIDC callback returned provider error code {ErrorCode}.", mapped);
            return OidcCallbackOutcome.Fail(mapped);
        }

        if (string.IsNullOrWhiteSpace(code) ||
            string.IsNullOrWhiteSpace(state) ||
            string.IsNullOrWhiteSpace(cookieValue))
        {
            return OidcCallbackOutcome.Fail("sso_state_invalid");
        }

        OidcStatePayload? payload;
        try
        {
            var unprotected = Protector.Unprotect(cookieValue);
            payload = JsonSerializer.Deserialize<OidcStatePayload>(unprotected);
        }
        catch (Exception ex) when (ex is CryptographicException or JsonException or FormatException)
        {
            logger.LogWarning("OIDC state cookie failed validation or decryption.");
            return OidcCallbackOutcome.Fail("sso_state_invalid");
        }

        var now = clock.GetUtcNow();
        if (payload is null ||
            string.IsNullOrWhiteSpace(payload.State) ||
            string.IsNullOrWhiteSpace(payload.Nonce) ||
            string.IsNullOrWhiteSpace(payload.CodeVerifier) ||
            !FixedTimeEquals(state, payload.State) ||
            now - payload.IssuedAtUtc > StateLifetime ||
            payload.IssuedAtUtc > now + FutureClockTolerance)
        {
            return OidcCallbackOutcome.Fail("sso_state_invalid");
        }

        var options = optionsAccessor.Value;
        var validationConfig = options.Validate(env.IsDevelopment());
        if (!options.Enabled || !validationConfig.IsValid)
        {
            return OidcCallbackOutcome.Fail("sso_disabled");
        }

        var bypassSsrfInDev = env.IsDevelopment() && options.AllowInsecureAuthorityInDevelopment;
        OpenIdConnectConfiguration discovery;
        try
        {
            discovery = await discoveryProvider.GetConfigurationAsync(options, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "OIDC discovery failed during callback.");
            return OidcCallbackOutcome.Fail("sso_unavailable");
        }

        if (string.IsNullOrWhiteSpace(discovery.Issuer) ||
            string.IsNullOrWhiteSpace(discovery.TokenEndpoint) ||
            !Uri.TryCreate(discovery.TokenEndpoint, UriKind.Absolute, out var tokenEndpoint))
        {
            return OidcCallbackOutcome.Fail("sso_unavailable");
        }

        var redirectUri = BuildRedirectUri(context, options);
        var formFields = new Dictionary<string, string>
        {
            ["grant_type"] = "authorization_code",
            ["code"] = code,
            ["redirect_uri"] = redirectUri,
            ["client_id"] = options.ClientId.Trim(),
            ["code_verifier"] = payload.CodeVerifier
        };
        if (!string.IsNullOrWhiteSpace(options.ClientSecret))
        {
            formFields["client_secret"] = options.ClientSecret;
        }

        OidcTokenResponse? tokenResponse;
        try
        {
            tokenResponse = await tokenExchanger.ExchangeCodeAsync(
                tokenEndpoint, formFields, bypassSsrfInDev, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "OIDC token exchange failed.");
            return OidcCallbackOutcome.Fail("sso_unavailable");
        }

        if (tokenResponse is null || string.IsNullOrWhiteSpace(tokenResponse.IdToken))
        {
            return OidcCallbackOutcome.Fail("sso_token_invalid");
        }

        var handler = new JsonWebTokenHandler();
        JsonWebToken parsed;
        try
        {
            parsed = handler.ReadJsonWebToken(tokenResponse.IdToken);
        }
        catch (Exception)
        {
            return OidcCallbackOutcome.Fail("sso_token_invalid");
        }

        if (string.IsNullOrEmpty(parsed.Alg) || !AllowedSigningAlgorithms.Contains(parsed.Alg))
        {
            logger.LogWarning("OIDC ID token rejected due to disallowed signing algorithm.");
            return OidcCallbackOutcome.Fail("sso_token_invalid");
        }

        var tokenValidation = await handler.ValidateTokenAsync(
            tokenResponse.IdToken,
            new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidIssuer = discovery.Issuer,
                ValidateAudience = true,
                ValidAudience = options.ClientId.Trim(),
                ValidateIssuerSigningKey = true,
                IssuerSigningKeys = discovery.SigningKeys,
                ValidateLifetime = true,
                RequireSignedTokens = true,
                RequireExpirationTime = true,
                ClockSkew = TimeSpan.FromMinutes(2)
            });

        if (!tokenValidation.IsValid || tokenValidation.ClaimsIdentity is null)
        {
            logger.LogWarning("OIDC ID token signature or claim validation failed.");
            return OidcCallbackOutcome.Fail("sso_token_invalid");
        }

        var identity = tokenValidation.ClaimsIdentity;
        var tokenNonce = identity.FindFirst("nonce")?.Value;
        if (string.IsNullOrWhiteSpace(tokenNonce) || !FixedTimeEquals(tokenNonce, payload.Nonce))
        {
            return OidcCallbackOutcome.Fail("sso_state_invalid");
        }

        var subject = identity.FindFirst("sub")?.Value;
        if (string.IsNullOrWhiteSpace(subject))
        {
            return OidcCallbackOutcome.Fail("sso_token_invalid");
        }

        var email = identity.FindFirst("email")?.Value?.Trim();
        if (string.IsNullOrWhiteSpace(email))
        {
            var preferred = identity.FindFirst("preferred_username")?.Value?.Trim();
            if (!string.IsNullOrWhiteSpace(preferred) && preferred.Contains('@', StringComparison.Ordinal))
            {
                email = preferred;
            }
        }

        if (string.IsNullOrWhiteSpace(email) || !TryExtractDomain(email, out var emailDomain))
        {
            return OidcCallbackOutcome.Fail("sso_email_missing");
        }

        if (options.RequireVerifiedEmail)
        {
            var verifiedClaim = identity.FindFirst("email_verified")?.Value;
            if (!string.Equals(verifiedClaim, "true", StringComparison.OrdinalIgnoreCase))
            {
                return OidcCallbackOutcome.Fail("sso_email_unverified");
            }
        }

        var allowedDomains = options.GetNormalizedAllowedDomains();
        if (allowedDomains.Count > 0 &&
            !allowedDomains.Contains(emailDomain, StringComparer.OrdinalIgnoreCase))
        {
            return OidcCallbackOutcome.Fail("sso_domain_not_allowed");
        }

        if (options.RequireIdpMfaClaim && !HasMfaAmrClaim(identity.Claims))
        {
            return OidcCallbackOutcome.Fail("sso_mfa_required");
        }

        // Strict pre-invited staff account matching (zero auto-provisioning).
        var user = await users.FindByEmailAsync(email);
        if (user is null || user.IsDisabled || !user.EmailConfirmed || !user.LockoutEnabled)
        {
            if (user is not null)
            {
                db.AuditEvents.Add(AuditEvent.Record(
                    user.InstitutionId,
                    user.Id,
                    "sso-sign-in",
                    "denied",
                    "oidc-sso",
                    now,
                    entityType: "StaffUser",
                    entityId: user.Id.ToString()));
                await db.SaveChangesAsync(cancellationToken);
            }
            return OidcCallbackOutcome.Fail("sso_account_not_authorized");
        }

        var lockout = await security.ReadAsync(user.Id, now, cancellationToken);
        if (lockout.IsLocked)
        {
            db.AuditEvents.Add(AuditEvent.Record(
                user.InstitutionId,
                user.Id,
                "sso-sign-in",
                "denied",
                "oidc-sso",
                now,
                entityType: "StaffUser",
                entityId: user.Id.ToString()));
            await db.SaveChangesAsync(cancellationToken);
            return OidcCallbackOutcome.Fail("sso_account_locked");
        }

        var safeReturnUrl = SanitizeReturnUrl(payload.ReturnUrl);

        if (options.RequireLocalOtp)
        {
            var issued = await otpIssuer.IssueAsync(user, "sign-in", now, cancellationToken);
            if (issued.RateLimited || issued.DeliveryFailed || issued.Challenge is null)
            {
                return OidcCallbackOutcome.Fail("sso_otp_unavailable");
            }

            db.AuditEvents.Add(AuditEvent.Record(
                user.InstitutionId,
                user.Id,
                "sso-sign-in-otp-issued",
                "success",
                "oidc-sso",
                now,
                entityType: "StaffUser",
                entityId: user.Id.ToString()));
            await db.SaveChangesAsync(cancellationToken);
            return OidcCallbackOutcome.OtpRequired(issued.Challenge.Id, safeReturnUrl);
        }

        await sessions.IssueAsync(user, mfaAssured: true, cancellationToken);
        db.AuditEvents.Add(AuditEvent.Record(
            user.InstitutionId,
            user.Id,
            "sso-sign-in",
            "success",
            "oidc-sso",
            now,
            entityType: "StaffUser",
            entityId: user.Id.ToString()));
        await db.SaveChangesAsync(cancellationToken);
        return OidcCallbackOutcome.SignedIn(safeReturnUrl);
    }

    private CookieOptions BuildStateCookieOptions(bool includeMaxAge)
    {
        var opts = new CookieOptions
        {
            HttpOnly = true,
            Secure = !env.IsDevelopment(),
            SameSite = SameSiteMode.Lax,
            Path = "/",
            IsEssential = true
        };
        if (includeMaxAge)
        {
            opts.MaxAge = StateLifetime;
        }
        return opts;
    }

    private static string CreateCryptoToken() =>
        Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(32));

    private static bool FixedTimeEquals(string left, string right)
    {
        var a = Encoding.UTF8.GetBytes(left);
        var b = Encoding.UTF8.GetBytes(right);
        return CryptographicOperations.FixedTimeEquals(a, b);
    }

    private static bool TryExtractDomain(string email, out string domain)
    {
        domain = "";
        var atIndex = email.IndexOf('@', StringComparison.Ordinal);
        if (atIndex <= 0 || atIndex != email.LastIndexOf('@') || atIndex == email.Length - 1)
        {
            return false;
        }
        domain = email[(atIndex + 1)..].Trim().ToLowerInvariant();
        return domain.Length > 0 && domain.Contains('.', StringComparison.Ordinal);
    }

    private static bool HasMfaAmrClaim(IEnumerable<System.Security.Claims.Claim> claims)
    {
        foreach (var claim in claims)
        {
            if (!string.Equals(claim.Type, "amr", StringComparison.OrdinalIgnoreCase))
            {
                continue;
            }

            var value = claim.Value?.Trim();
            if (string.IsNullOrEmpty(value))
            {
                continue;
            }

            if (MfaAmrValues.Contains(value))
            {
                return true;
            }

            if (value.StartsWith('[') && value.EndsWith(']'))
            {
                try
                {
                    var array = JsonSerializer.Deserialize<string[]>(value);
                    if (array is not null && array.Any(item => MfaAmrValues.Contains(item)))
                    {
                        return true;
                    }
                }
                catch (JsonException)
                {
                    // Ignore malformed amr claim JSON.
                }
            }
        }
        return false;
    }
}
