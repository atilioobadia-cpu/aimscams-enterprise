using Microsoft.Extensions.DependencyInjection;

namespace Aimscams.Enterprise.Api.Backup;

public sealed class BackupSchedulerOptions
{
    public bool Enabled { get; set; }
    public string TimeZoneId { get; set; } = "Africa/Dar_es_Salaam";
    public string RunAtLocalTime { get; set; } = "02:00";
    public int MaxRetries { get; set; } = 3;
    public int RetryDelaySeconds { get; set; } = 60;
}

public sealed class BackupSchedulerHostedService(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    TimeProvider clock,
    ILogger<BackupSchedulerHostedService> logger) : BackgroundService
{
    private readonly BackupSchedulerOptions options = ReadOptions(configuration);

    public static BackupSchedulerOptions ReadOptions(IConfiguration configuration)
    {
        var section = configuration.GetSection("Backup:Schedule");
        return new BackupSchedulerOptions
        {
            Enabled = section.GetValue("Enabled", false),
            TimeZoneId = section.GetValue("TimeZoneId", "Africa/Dar_es_Salaam") ?? "Africa/Dar_es_Salaam",
            RunAtLocalTime = section.GetValue("RunAtLocalTime", "02:00") ?? "02:00",
            MaxRetries = section.GetValue("MaxRetries", 3),
            RetryDelaySeconds = section.GetValue("RetryDelaySeconds", 60)
        };
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.Enabled)
        {
            logger.LogInformation("Backup scheduler is disabled by configuration.");
            return;
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                var zone = TimeZoneInfo.FindSystemTimeZoneById(options.TimeZoneId);
                var nowLocal = TimeZoneInfo.ConvertTime(clock.GetUtcNow(), zone);
                var runAt = TimeOnly.ParseExact(options.RunAtLocalTime, "HH:mm");
                var candidate = nowLocal.Date.Add(runAt.ToTimeSpan());
                if (candidate <= nowLocal.DateTime) candidate = candidate.AddDays(1);
                var delay = candidate - nowLocal.DateTime;
                if (delay < TimeSpan.Zero) delay = TimeSpan.Zero;
                await Task.Delay(delay, clock, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }

            try
            {
                using var scope = scopeFactory.CreateScope();
                var backup = scope.ServiceProvider.GetRequiredService<BackupService>();
                var record = await backup.RunAsync(null, "Scheduled", stoppingToken);
                if (record.Status == "Succeeded")
                    logger.LogInformation("Scheduled backup succeeded: {File}", record.FilePath);
                else
                    logger.LogError("Scheduled backup failed: {Error}", record.Error);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Scheduled backup execution failed.");
            }
        }
    }
}
