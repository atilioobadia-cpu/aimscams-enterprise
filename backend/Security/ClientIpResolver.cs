using Microsoft.AspNetCore.Http;

namespace Aimscams.Enterprise.Api.Security;

/// <summary>
/// Resolves the effective client IP address while resisting spoofed
/// X-Forwarded-For headers. Forwarded headers are honored only when the
/// direct peer address matches a configured trusted proxy, and hops are
/// walked right-to-left to pick the first untrusted address.
/// </summary>
public static class ClientIpResolver
{
    public static string Resolve(
        HttpContext context,
        IConfiguration configuration,
        string trustedProxiesConfigKey = "RateLimiting:TrustedProxies")
    {
        var remote = context.Connection.RemoteIpAddress?.ToString();
        var trustedProxies = configuration.GetSection(trustedProxiesConfigKey).Get<string[]>() ?? [];

        if (!string.IsNullOrEmpty(remote) && trustedProxies.Contains(remote))
        {
            var forwarded = context.Request.Headers["X-Forwarded-For"].FirstOrDefault();
            if (!string.IsNullOrWhiteSpace(forwarded))
            {
                var hops = forwarded.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
                for (var i = hops.Length - 1; i >= 0; i--)
                {
                    if (!trustedProxies.Contains(hops[i]))
                    {
                        return hops[i];
                    }
                }
                if (hops.Length > 0)
                {
                    return hops[0];
                }
            }
        }

        return string.IsNullOrEmpty(remote) ? "unknown" : remote;
    }
}
