using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Aimscams.Enterprise.Api.Access;

public sealed class StandingInstructionSchedulerOptions
{
    public bool Enabled { get; set; }
    public string TimeZoneId { get; set; } = "Africa/Dar_es_Salaam";
    public string RunAtLocalTime { get; set; } = "02:00";
}

public sealed class StandingInstructionSchedulerHostedService(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    TimeProvider clock,
    ILogger<StandingInstructionSchedulerHostedService> logger) : BackgroundService
{
    private readonly StandingInstructionSchedulerOptions options = ReadOptions(configuration);

    public static StandingInstructionSchedulerOptions ReadOptions(IConfiguration configuration)
    {
        var section = configuration.GetSection("StandingInstructions");
        return new StandingInstructionSchedulerOptions
        {
            Enabled = section.GetValue("Enabled", false),
            TimeZoneId = section.GetValue("TimeZoneId", "Africa/Dar_es_Salaam") ?? "Africa/Dar_es_Salaam",
            RunAtLocalTime = section.GetValue("RunAtLocalTime", "02:00") ?? "02:00"
        };
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!options.Enabled)
        {
            logger.LogInformation("Standing instruction scheduler is disabled by configuration.");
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
                var service = scope.ServiceProvider.GetRequiredService<StandingInstructionExecutionService>();
                var institutions = await db.OrganisationSettings.AsNoTracking()
                    .Select(o => o.InstitutionId).Distinct().ToListAsync(stoppingToken);
                foreach (var instId in institutions)
                {
                    var count = await service.ExecuteAsync(instId, stoppingToken);
                    logger.LogInformation("Standing instructions for {Institution}: {Count} executed.", instId, count);
                }
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Standing instruction execution failed.");
            }
        }
    }
}
