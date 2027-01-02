using Aimscams.Enterprise.Api.Security;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Configuration options for OpenID Connect (Authorization Code + PKCE) Single Sign-On.
/// Bound to configuration section <c>Authentication:Oidc</c>.
/// </summary>
public sealed class OidcSsoOptions
{
    public const string SectionName = "Authentication:Oidc";

    public bool Enabled { get; set; }
    public string ProviderLabel { get; set; } = "Single Sign-On";
    public string Authority { get; set; } = "";
    public string ClientId { get; set; } = "";
    public string ClientSecret { get; set; } = "";

    /// <summary>
    /// Optional explicit public origin (e.g., https://app.mfsl.co.tz) used to build
    /// the OIDC redirect_uri without trusting Host headers.
    /// </summary>
    public string? PublicBaseUrl { get; set; }

    /// <summary>
    /// Email domain allowlist (e.g., ["mfsl.co.tz"]). Empty allows any pre-invited active user.
    /// </summary>
    public string[] AllowedEmailDomains { get; set; } = [];

    /// <summary>
    /// Optional UX hint sent as <c>hd</c> for Google or <c>domain_hint</c> for Microsoft Entra ID.
    /// </summary>
    public string? HostedDomainHint { get; set; }

    public bool RequireVerifiedEmail { get; set; } = true;
    public bool RequireIdpMfaClaim { get; set; }
    public bool RequireLocalOtp { get; set; }
    public string Scopes { get; set; } = "openid email profile";
    public string CallbackPath { get; set; } = "/api/auth/sso/callback";
    public bool AllowLocalPasswordFallback { get; set; } = true;

    /// <summary>
    /// Allows an HTTP loopback authority strictly in the Development environment.
    /// Ignored outside Development.
    /// </summary>
    public bool AllowInsecureAuthorityInDevelopment { get; set; }

    public IReadOnlyList<string> GetNormalizedAllowedDomains()
    {
        if (AllowedEmailDomains is null || AllowedEmailDomains.Length == 0)
        {
            return [];
        }

        return AllowedEmailDomains
            .Select(d => (d ?? "").Trim().TrimStart('@').ToLowerInvariant())
            .Where(d => d.Length > 0)
            .Distinct(StringComparer.Ordinal)
            .ToArray();
    }

    public (bool IsValid, string? Error) Validate(bool isDevelopment)
    {
        if (!Enabled)
        {
            return (true, null);
        }

        var allowHttp = isDevelopment && AllowInsecureAuthorityInDevelopment;
        var authorityResult = OutboundUrlValidator.ValidateProviderBaseUrl(Authority, requireHttps: !allowHttp);
        if (!authorityResult.IsValid)
        {
            // In Development with AllowInsecureAuthorityInDevelopment, allow loopback http authorities only.
            if (allowHttp &&
                Uri.TryCreate(Authority?.Trim(), UriKind.Absolute, out var devUri) &&
                string.IsNullOrEmpty(devUri.UserInfo) &&
                (string.Equals(devUri.Scheme, Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase) ||
                 string.Equals(devUri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase)) &&
                devUri.IsLoopback)
            {
                // Permitted strictly for local development testing.
            }
            else
            {
                return (false, $"Authentication:Oidc:Authority is invalid: {authorityResult.Error}");
            }
        }

        var clientId = ClientId?.Trim() ?? "";
        if (clientId.Length == 0 || clientId.Length > 256)
        {
            return (false, "Authentication:Oidc:ClientId must be non-empty and at most 256 characters.");
        }

        var callbackPath = CallbackPath?.Trim() ?? "";
        if (!callbackPath.StartsWith("/api/auth/sso/", StringComparison.Ordinal) ||
            callbackPath.Contains("..", StringComparison.Ordinal) ||
            callbackPath.Contains('?') ||
            callbackPath.Contains('#') ||
            callbackPath.Contains('\r') ||
            callbackPath.Contains('\n'))
        {
            return (false, "Authentication:Oidc:CallbackPath must start with /api/auth/sso/ and contain no '..', query, or fragment.");
        }

        if (!string.IsNullOrWhiteSpace(PublicBaseUrl))
        {
            if (!Uri.TryCreate(PublicBaseUrl.Trim(), UriKind.Absolute, out var baseUri))
            {
                return (false, "Authentication:Oidc:PublicBaseUrl must be a valid absolute URL.");
            }

            if (!string.IsNullOrEmpty(baseUri.UserInfo))
            {
                return (false, "Authentication:Oidc:PublicBaseUrl must not contain embedded credentials.");
            }

            var schemeOk = isDevelopment
                ? string.Equals(baseUri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase) ||
                  string.Equals(baseUri.Scheme, Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase)
                : string.Equals(baseUri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase);

            if (!schemeOk)
            {
                return (false, isDevelopment
                    ? "Authentication:Oidc:PublicBaseUrl must use HTTP or HTTPS."
                    : "Authentication:Oidc:PublicBaseUrl must use HTTPS outside Development.");
            }

            if (!string.IsNullOrEmpty(baseUri.Query) || !string.IsNullOrEmpty(baseUri.Fragment))
            {
                return (false, "Authentication:Oidc:PublicBaseUrl must not contain a query string or fragment.");
            }

            if (baseUri.AbsolutePath != "/")
            {
                return (false, "Authentication:Oidc:PublicBaseUrl must be an origin without a sub-path.");
            }
        }

        return (true, null);
    }
}
