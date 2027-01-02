using Microsoft.AspNetCore.Http;

namespace Aimscams.Enterprise.Api.Security;

/// <summary>
/// ASP.NET middleware that enforces the shared (PostgreSQL-backed) rate limit
/// for protected endpoints. Health/infrastructure endpoints are excluded.
/// </summary>
public sealed class DistributedRateLimitMiddleware(
    RequestDelegate next,
    IConfiguration configuration,
    ILogger<DistributedRateLimitMiddleware> logger)
{
    private static readonly (string Prefix, string Policy, int Limit, TimeSpan Window)[] Policies =
    [
        ("/api/mobile-money/callbacks", "webhook", 60, TimeSpan.FromMinutes(1)),
        ("/api/auth", "auth", 20, TimeSpan.FromMinutes(1)),
        ("/api/accounting/interest-accrual/run", "financial", 120, TimeSpan.FromMinutes(1)),
        ("/api/transactions", "financial", 120, TimeSpan.FromMinutes(1)),
        ("/api/loans", "financial", 120, TimeSpan.FromMinutes(1)),
        ("/api/savings", "financial", 120, TimeSpan.FromMinutes(1)),
        ("/api/clients", "api", 300, TimeSpan.FromMinutes(1)),
        ("/api/settings", "api", 120, TimeSpan.FromMinutes(1)),
        ("/api/accounting", "api", 300, TimeSpan.FromMinutes(1)),
        ("/api/reports", "api", 300, TimeSpan.FromMinutes(1)),
        ("/api", "api", 300, TimeSpan.FromMinutes(1)),
    ];

    private static readonly string[] ExcludedPrefixes = ["/health", "/api/antiforgery"];

    public async Task InvokeAsync(HttpContext context)
    {
        if (!configuration.GetValue("RateLimiting:Distributed:Enabled", false))
        {
            await next(context);
            return;
        }

        var path = context.Request.Path.Value ?? "";

        if (ExcludedPrefixes.Any(prefix => path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)))
        {
            await next(context);
            return;
        }

        var policy = Policies.FirstOrDefault(p =>
            path.StartsWith(p.Prefix, StringComparison.OrdinalIgnoreCase));
        if (policy == default)
        {
            await next(context);
            return;
        }

        var clientIp = ClientIpResolver.Resolve(context, configuration, "RateLimiting:TrustedProxies");
        var partitionKey = $"{clientIp}:{context.User?.Identity?.Name ?? "anonymous"}";

        var service = context.RequestServices.GetRequiredService<DistributedRateLimitService>();

        try
        {
            var (allowed, retryAfter) = await service.TryAcquireAsync(
                policy.Policy, partitionKey, policy.Limit, policy.Window, context.RequestAborted);

            if (!allowed)
            {
                context.Response.StatusCode = StatusCodes.Status429TooManyRequests;
                if (retryAfter > 0)
                {
                    context.Response.Headers["Retry-After"] = retryAfter.ToString();
                }
                await context.Response.WriteAsJsonAsync(
                    new { error = "Rate limit exceeded.", retryAfterSeconds = retryAfter },
                    context.RequestAborted);
                return;
            }
        }
        catch (Exception exception)
        {
            // Fail closed: a storage failure must not silently disable security.
            logger.LogError(exception, "Distributed rate-limit check failed; rejecting request.");
            context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
            await context.Response.WriteAsJsonAsync(
                new { error = "Rate-limit service unavailable." }, context.RequestAborted);
            return;
        }

        await next(context);
    }
}
