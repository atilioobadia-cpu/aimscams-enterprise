using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Aimscams.Enterprise.Api.Accounting;

public sealed class ArrearsClassificationSchedulerOptions
{
    public bool Enabled { get; set; }
    public string TimeZoneId { get; set; } = "Africa/Dar_es_Salaam";
    public string RunAtLocalTime { get; set; } = "01:00";
}

public sealed class ArrearsClassificationSchedulerHostedService(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    TimeProvider clock,
    ILogger<ArrearsClassificationSchedulerHostedService> logger) : BackgroundService
{
    private readonly ArrearsClassificationSchedulerOptions options = ReadOptions(configuration);

    public static ArrearsClassificationSchedulerOptions ReadOptions(IConfiguration configuration)
    {
        var section = configuration.GetSection("ArrearsClassification");
        return new ArrearsClassificationSchedulerOptions
        {
            Enabled = section.GetValue("Enabled", false),
            TimeZoneId = section.GetValue("TimeZoneId", "Africa/Dar_es_Salaam") ?? "Africa/Dar_es_Salaam",
            RunAtLocalTime = section.GetValue("RunAtLocalTime", "01:00") ?? "01:00"
        };
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.Enabled)
        {
            logger.LogInformation("Arrears classification scheduler is disabled by configuration.");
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
                var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
                var service = scope.ServiceProvider.GetRequiredService<ArrearsClassificationService>();
                var institutions = await db.OrganisationSettings.AsNoTracking()
                    .Select(o => o.InstitutionId).Distinct().ToListAsync(stoppingToken);
                var asOf = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime);
                foreach (var instId in institutions)
                {
                    var count = await service.ClassifyAsync(instId, asOf, stoppingToken);
                    logger.LogInformation("Arrears classification for {Institution}: {Count} loans classified.", instId, count);
                }
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Arrears classification execution failed.");
            }
        }
    }
}