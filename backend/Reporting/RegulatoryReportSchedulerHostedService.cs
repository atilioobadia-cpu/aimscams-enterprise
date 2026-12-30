using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Aimscams.Enterprise.Api.Reporting;

public sealed class RegulatoryReportSchedulerHostedService(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    TimeProvider clock,
    ILogger<RegulatoryReportSchedulerHostedService> logger) : BackgroundService
{
    private readonly RegulatoryReportSchedulerOptions options = ReadOptions(configuration);

    public static RegulatoryReportSchedulerOptions ReadOptions(IConfiguration configuration)
    {
        var section = configuration.GetSection("RegulatoryReporting");
        return new RegulatoryReportSchedulerOptions
        {
            Enabled = section.GetValue("Enabled", false),
            TimeZoneId = section.GetValue("TimeZoneId", "Africa/Dar_es_Salaam") ?? "Africa/Dar_es_Salaam",
            RunAtLocalTime = section.GetValue("RunAtLocalTime", "02:00") ?? "02:00",
            ReportCodes = section.GetSection("ReportCodes").Get<string[]>() ?? ["MSP01"]
        };
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.Enabled)
        {
            logger.LogInformation("Regulatory report scheduler is disabled by configuration.");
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
                var generator = scope.ServiceProvider.GetRequiredService<RegulatoryReportGenerationService>();
                var institutions = await db.OrganisationSettings.AsNoTracking()
                    .Select(o => o.InstitutionId).Distinct().ToListAsync(stoppingToken);
                foreach (var instId in institutions)
                {
                    var count = await generator.GenerateAsync(instId, options.ReportCodes, stoppingToken);
                    logger.LogInformation("Regulatory reports for {Institution}: {Count} generated.", instId, count);
                }
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Regulatory report generation failed.");
            }
        }
    }
}