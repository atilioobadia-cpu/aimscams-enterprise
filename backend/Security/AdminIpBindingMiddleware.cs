using System.Net;
using Microsoft.AspNetCore.Http;

namespace Aimscams.Enterprise.Api.Security;

/// <summary>
/// Restricts access to administrative endpoints/users to a configured allow-list
/// of client IP addresses (or CIDR ranges). When the allow-list is empty the
/// middleware is a no-op so development is not blocked. Trusted-proxy handling
/// mirrors the rate limiter.
/// </summary>
public sealed class AdminIpBindingMiddleware(
    RequestDelegate next,
    IConfiguration configuration,
    ILogger<AdminIpBindingMiddleware> logger)
{
    private int _emptyAllowListWarned;

    public async Task InvokeAsync(HttpContext context)
    {
        var allowList = configuration.GetSection("Security:AdminIpAllowList").Get<string[]>() ?? [];
        if (allowList.Length == 0)
        {
            if (!context.RequestServices.GetRequiredService<IWebHostEnvironment>().IsDevelopment() &&
                Interlocked.Exchange(ref _emptyAllowListWarned, 1) == 0)
            {
                logger.LogWarning("AdminIpBindingMiddleware: Security:AdminIpAllowList is empty in production. " +
                    "Admin endpoints are accessible from any IP. Configure Security:AdminIpAllowList for defense-in-depth.");
            }
            await next(context);
            return;
        }

        var path = context.Request.Path.Value ?? "";
        var adminPrefixes = configuration.GetSection("Security:AdminPathPrefixes").Get<string[]>()
            ?? ["/api/admin", "/api/users", "/api/roles", "/api/settings", "/api/branches"];
        var isAdminPath = adminPrefixes.Any(p =>
            path.StartsWith(p, StringComparison.OrdinalIgnoreCase));

        var adminRoles = configuration.GetSection("Security:AdminRoles").Get<string[]>()
            ?? ["Administrator", "SystemAdmin", "Admin"];
        var isAdminUser = context.User?.Identity?.IsAuthenticated == true &&
            adminRoles.Any(r => context.User.IsInRole(r));

        if (!isAdminPath && !isAdminUser)
        {
            await next(context);
            return;
        }

        var clientIp = ResolveClientIp(context, configuration);
        if (clientIp is null || !IsAllowed(clientIp, allowList))
        {
            logger.LogWarning("Admin IP binding rejected request from {ClientIp} to {Path}.", clientIp, path);
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            await context.Response.WriteAsJsonAsync(
                new { error = "Access denied: client IP is not allowed for administrative operations." },
                context.RequestAborted);
            return;
        }

        await next(context);
    }

    private static string? ResolveClientIp(HttpContext context, IConfiguration configuration)
    {
        var remote = context.Connection.RemoteIpAddress;
        var trustedProxies = configuration.GetSection("Security:TrustedProxies").Get<string[]>() ?? [];
        if (remote is not null && trustedProxies.Contains(remote.ToString()))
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
        return remote?.ToString();
    }

    private static bool IsAllowed(string clientIp, string[] allowList)
    {
        if (!IPAddress.TryParse(clientIp, out var address))
        {
            return false;
        }

        foreach (var entry in allowList)
        {
            if (string.IsNullOrWhiteSpace(entry)) continue;
            var trimmed = entry.Trim();

            // CIDR support
            if (trimmed.Contains('/'))
            {
                var parts = trimmed.Split('/', 2);
                if (IPAddress.TryParse(parts[0], out var network) &&
                    int.TryParse(parts[1], out var prefix) &&
                    IsInCidr(address, network, prefix))
                {
                    return true;
                }
                continue;
            }

            if (IPAddress.TryParse(trimmed, out var allowed) && allowed.Equals(address))
            {
                return true;
            }
        }

        return false;
    }

    private static bool IsInCidr(IPAddress address, IPAddress network, int prefixLength)
    {
        if (address.AddressFamily != network.AddressFamily) return false;
        var addressBytes = address.GetAddressBytes();
        var networkBytes = network.GetAddressBytes();
        if (addressBytes.Length != networkBytes.Length) return false;

        var fullBytes = prefixLength / 8;
        var remainingBits = prefixLength % 8;

        for (var i = 0; i < fullBytes; i++)
        {
            if (addressBytes[i] != networkBytes[i]) return false;
        }

        if (remainingBits > 0 && fullBytes < addressBytes.Length)
        {
            var mask = (byte)(0xFF << (8 - remainingBits));
            if ((addressBytes[fullBytes] & mask) != (networkBytes[fullBytes] & mask))
            {
                return false;
            }
        }

        return true;
    }
}