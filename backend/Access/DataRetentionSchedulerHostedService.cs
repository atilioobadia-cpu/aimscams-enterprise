using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Aimscams.Enterprise.Api.Access;

public sealed class DataRetentionSchedulerOptions
{
    public bool Enabled { get; set; }
    public string TimeZoneId { get; set; } = "Africa/Dar_es_Salaam";
    public string RunAtLocalTime { get; set; } = "03:00";
}

public sealed class DataRetentionSchedulerHostedService(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    TimeProvider clock,
    ILogger<DataRetentionSchedulerHostedService> logger) : BackgroundService
{
    private readonly DataRetentionSchedulerOptions options = ReadOptions(configuration);

    public static DataRetentionSchedulerOptions ReadOptions(IConfiguration configuration)
    {
        var section = configuration.GetSection("DataRetention");
        return new DataRetentionSchedulerOptions
        {
            Enabled = section.GetValue("Enabled", false),
            TimeZoneId = section.GetValue("TimeZoneId", "Africa/Dar_es_Salaam") ?? "Africa/Dar_es_Salaam",
            RunAtLocalTime = section.GetValue("RunAtLocalTime", "03:00") ?? "03:00"
        };
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.Enabled)
        {
            logger.LogInformation("Data retention scheduler is disabled.");
            return;
        }

        var timeZone = TimeZoneInfo.FindSystemTimeZoneById(options.TimeZoneId);
        while (!stoppingToken.IsCancellationRequested)
        {
            var now = clock.GetUtcNow();
            var nextRun = CalculateNextRun(now, timeZone, options.RunAtLocalTime);
            var delay = nextRun - now;
            if (delay > TimeSpan.Zero)
            {
                await Task.Delay(delay, stoppingToken);
            }

            if (stoppingToken.IsCancellationRequested) break;

            try
            {
                using var scope = scopeFactory.CreateScope();
                var service = scope.ServiceProvider.GetRequiredService<DataRetentionService>();
                await service.CleanupAsync(stoppingToken);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Data retention cleanup failed.");
            }
        }
    }

    private static DateTimeOffset CalculateNextRun(DateTimeOffset now, TimeZoneInfo timeZone, string runAtLocalTime)
    {
        var parts = runAtLocalTime.Split(':');
        var hour = int.Parse(parts[0]);
        var minute = int.Parse(parts[1]);
        var localNow = TimeZoneInfo.ConvertTime(now, timeZone);
        var nextLocal = new DateTimeOffset(localNow.Year, localNow.Month, localNow.Day, hour, minute, 0, timeZone.BaseUtcOffset);
        if (nextLocal <= localNow)
            nextLocal = nextLocal.AddDays(1);
        return nextLocal;
    }
}