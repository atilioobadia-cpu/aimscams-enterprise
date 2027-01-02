using System.Net;
using System.Net.Sockets;

namespace Aimscams.Enterprise.Api.Security;

/// <summary>
/// Validates outbound provider URLs and mobile-money callback URLs to block SSRF,
/// embedded credentials, non-HTTPS endpoints, loopback/RFC1918/link-local/metadata
/// destinations, and untrusted callback origins.
/// </summary>
public static class OutboundUrlValidator
{
    public static (bool IsValid, string? Error) ValidateProviderBaseUrl(string? url, bool requireHttps = true)
    {
        if (string.IsNullOrWhiteSpace(url))
            return (false, "Base URL is required.");

        if (!Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri))
            return (false, "Base URL must be a valid absolute URL.");

        if (!string.IsNullOrEmpty(uri.UserInfo))
            return (false, "Base URL must not contain embedded credentials.");

        if (requireHttps)
        {
            if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
                return (false, "Base URL must use HTTPS.");
        }
        else if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase) &&
                 !string.Equals(uri.Scheme, Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase))
        {
            return (false, "Base URL must use HTTP or HTTPS.");
        }

        if (IsBlockedHostName(uri.DnsSafeHost))
            return (false, "Base URL host is not allowed (localhost, internal, or metadata hosts are blocked).");

        if (IPAddress.TryParse(uri.DnsSafeHost.Trim('[', ']'), out var literalIp) && !IsPublicIp(literalIp))
            return (false, "Base URL must not target private, loopback, link-local, or reserved IP addresses.");

        return (true, null);
    }

    public static async Task<(bool IsValid, string? Error)> ValidateOutboundUriAsync(
        Uri uri, CancellationToken cancellationToken)
    {
        var staticCheck = ValidateProviderBaseUrl(uri.AbsoluteUri, requireHttps: true);
        if (!staticCheck.IsValid)
            return staticCheck;

        var host = uri.DnsSafeHost.Trim('[', ']');
        if (IPAddress.TryParse(host, out var literalIp))
        {
            return IsPublicIp(literalIp)
                ? (true, null)
                : (false, "Destination IP address is not a public routable address.");
        }

        try
        {
            var addresses = await Dns.GetHostAddressesAsync(host, cancellationToken);
            if (addresses.Length == 0)
                return (false, "Provider host did not resolve to any IP address.");

            foreach (var addr in addresses)
            {
                if (!IsPublicIp(addr))
                    return (false, "Provider host resolved to a non-public IP address.");
            }
            return (true, null);
        }
        catch (SocketException)
        {
            return (false, "Unable to resolve provider host.");
        }
    }

    public static (bool IsValid, string? NormalizedUrl, string? Error) ValidateCallbackUrl(
        string? callbackUrl, string? configuredOrigin)
    {
        if (string.IsNullOrWhiteSpace(callbackUrl))
            return (true, null, null);

        var trimmed = callbackUrl.Trim();
        if (trimmed.Contains('\r') || trimmed.Contains('\n'))
            return (false, null, "CallbackUrl must not contain control characters.");

        // Allow safe relative mobile-money callback paths only.
        if (trimmed.StartsWith("/", StringComparison.Ordinal))
        {
            if (trimmed.StartsWith("//", StringComparison.Ordinal) ||
                trimmed.Contains("..", StringComparison.Ordinal) ||
                !trimmed.StartsWith("/api/mobile-money/callbacks/", StringComparison.OrdinalIgnoreCase))
            {
                return (false, null, "CallbackUrl must be a relative /api/mobile-money/callbacks/... path or match the configured institution origin.");
            }
            return (true, trimmed, null);
        }

        if (!Uri.TryCreate(trimmed, UriKind.Absolute, out var uri))
            return (false, null, "CallbackUrl must be a valid URL or a relative /api/mobile-money/callbacks/... path.");

        if (!string.IsNullOrEmpty(uri.UserInfo))
            return (false, null, "CallbackUrl must not contain embedded credentials.");

        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
            return (false, null, "Absolute CallbackUrl must use HTTPS.");

        if (IsBlockedHostName(uri.DnsSafeHost) ||
            (IPAddress.TryParse(uri.DnsSafeHost.Trim('[', ']'), out var literalIp) && !IsPublicIp(literalIp)))
        {
            return (false, null, "CallbackUrl host is not allowed.");
        }

        if (string.IsNullOrWhiteSpace(configuredOrigin) ||
            !Uri.TryCreate(configuredOrigin.Trim(), UriKind.Absolute, out var allowedOrigin))
        {
            return (false, null, "CallbackUrl must be a relative /api/mobile-money/callbacks/... path when no public institution origin is configured.");
        }

        var sameOrigin =
            string.Equals(uri.Scheme, allowedOrigin.Scheme, StringComparison.OrdinalIgnoreCase) &&
            string.Equals(uri.Host, allowedOrigin.Host, StringComparison.OrdinalIgnoreCase) &&
            uri.Port == allowedOrigin.Port;

        if (!sameOrigin || !uri.AbsolutePath.StartsWith("/api/mobile-money/callbacks/", StringComparison.OrdinalIgnoreCase))
            return (false, null, "CallbackUrl must be a relative /api/mobile-money/callbacks/... path or match the configured institution origin.");

        return (true, uri.AbsoluteUri, null);
    }

    public static bool IsBlockedHostName(string? host)
    {
        if (string.IsNullOrWhiteSpace(host))
            return true;

        var normalized = host.Trim().TrimEnd('.').Trim('[', ']').ToLowerInvariant();
        return normalized is "localhost" or "0.0.0.0" or "::" or "::1" or "metadata.google.internal" or "metadata" or "169.254.169.254"
            || normalized.EndsWith(".localhost", StringComparison.Ordinal)
            || normalized.EndsWith(".local", StringComparison.Ordinal)
            || normalized.EndsWith(".internal", StringComparison.Ordinal);
    }

    public static bool IsPublicIp(IPAddress address)
    {
        if (address.IsIPv4MappedToIPv6)
            address = address.MapToIPv4();

        if (IPAddress.IsLoopback(address))
            return false;

        if (address.AddressFamily == AddressFamily.InterNetwork)
        {
            var bytes = address.GetAddressBytes();
            var b0 = bytes[0];
            var b1 = bytes[1];
            // 0.0.0.0/8 (this network)
            if (b0 == 0) return false;
            // 10.0.0.0/8 (RFC1918)
            if (b0 == 10) return false;
            // 100.64.0.0/10 (CGNAT / RFC6598)
            if (b0 == 100 && b1 >= 64 && b1 <= 127) return false;
            // 127.0.0.0/8 (loopback)
            if (b0 == 127) return false;
            // 169.254.0.0/16 (link-local & cloud metadata)
            if (b0 == 169 && b1 == 254) return false;
            // 172.16.0.0/12 (RFC1918)
            if (b0 == 172 && b1 >= 16 && b1 <= 31) return false;
            // 192.0.0.0/24 (IETF protocol assignments)
            if (b0 == 192 && b1 == 0 && bytes[2] == 0) return false;
            // 192.0.2.0/24 (TEST-NET-1)
            if (b0 == 192 && b1 == 0 && bytes[2] == 2) return false;
            // 192.168.0.0/16 (RFC1918)
            if (b0 == 192 && b1 == 168) return false;
            // 198.18.0.0/15 (benchmarking)
            if (b0 == 198 && (b1 == 18 || b1 == 19)) return false;
            // 224.0.0.0/4 (multicast) and 240.0.0.0/4 (reserved)
            if (b0 >= 224) return false;
            return true;
        }

        if (address.AddressFamily == AddressFamily.InterNetworkV6)
        {
            if (address.Equals(IPAddress.IPv6None) || address.Equals(IPAddress.IPv6Any))
                return false;
            if (address.IsIPv6LinkLocal || address.IsIPv6Multicast || address.IsIPv6SiteLocal)
                return false;
            var bytes = address.GetAddressBytes();
            // fc00::/7 (unique local addresses)
            if ((bytes[0] & 0xfe) == 0xfc)
                return false;
            return true;
        }

        return false;
    }
}
