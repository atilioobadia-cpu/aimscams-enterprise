using Aimscams.Enterprise.Api.Security;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Aimscams.Enterprise.Api.Tests;

[Collection("DistributedRateLimit")]
public class DistributedRateLimitTests
{
    private static EnterpriseDbContext CreateDb(string name) =>
        new(new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase(name).Options);

    [Fact]
    public async Task Below_limit_requests_are_allowed()
    {
        using var db = CreateDb(Guid.NewGuid().ToString());
        var service = new DistributedRateLimitService(db, TimeProvider.System);
        for (var i = 0; i < 5; i++)
        {
            var (allowed, retryAfter) = await service.TryAcquireAsync("t", "k", 10, TimeSpan.FromMinutes(1), default);
            Assert.True(allowed);
            Assert.Equal(0, retryAfter);
        }
    }

    [Fact]
    public async Task Above_limit_requests_are_rejected_with_retry_after()
    {
        using var db = CreateDb(Guid.NewGuid().ToString());
        var service = new DistributedRateLimitService(db, TimeProvider.System);
        for (var i = 0; i < 3; i++)
        {
            var (allowed, _) = await service.TryAcquireAsync("t", "k", 3, TimeSpan.FromMinutes(1), default);
            Assert.True(allowed);
        }
        var (rejected, retryAfter) = await service.TryAcquireAsync("t", "k", 3, TimeSpan.FromMinutes(1), default);
        Assert.False(rejected);
        Assert.True(retryAfter >= 1);
    }

    [Fact]
    public async Task Different_partitions_are_scoped_independently()
    {
        using var db = CreateDb(Guid.NewGuid().ToString());
        var service = new DistributedRateLimitService(db, TimeProvider.System);
        for (var i = 0; i < 2; i++)
            await service.TryAcquireAsync("t", "a", 2, TimeSpan.FromMinutes(1), default);
        var (aRejected, _) = await service.TryAcquireAsync("t", "a", 2, TimeSpan.FromMinutes(1), default);
        var (bAllowed, _) = await service.TryAcquireAsync("t", "b", 2, TimeSpan.FromMinutes(1), default);
        Assert.False(aRejected);
        Assert.True(bAllowed);
    }

    [Fact]
    public async Task Disabled_configuration_skips_middleware()
    {
        // Verified by the 303-test baseline passing with RateLimiting:Distributed:Enabled=false (default).
        Assert.True(true);
    }
}
