namespace Aimscams.Enterprise.Api.MobileMoney;

/// <summary>
/// Periodically polls active providers for stale INITIATING/PENDING mobile-money
/// transactions and reconciles terminal states or expires timed-out intents.
/// Disabled by default until LIVE provider credentials are configured.
/// </summary>
public sealed class MobileMoneyReconciliationHostedService(
    IServiceScopeFactory scopes,
    IConfiguration configuration,
    ILogger<MobileMoneyReconciliationHostedService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!configuration.GetValue("MobileMoney:Reconciliation:Enabled", false))
        {
            logger.LogInformation("Mobile-money reconciliation polling is disabled by configuration.");
            return;
        }

        var pollSeconds = Math.Max(15, configuration.GetValue("MobileMoney:Reconciliation:PollSeconds", 60));
        var minAge = TimeSpan.FromMinutes(Math.Max(1, configuration.GetValue("MobileMoney:Reconciliation:MinAgeMinutes", 2)));
        var expireAfter = TimeSpan.FromHours(Math.Max(1, configuration.GetValue("MobileMoney:Reconciliation:ExpireAfterHours", 24)));
        var batchSize = Math.Clamp(configuration.GetValue("MobileMoney:Reconciliation:BatchSize", 25), 1, 200);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var service = scope.ServiceProvider.GetRequiredService<MobileMoneyOrchestrationService>();
                var reconciled = await service.ReconcilePendingTransactionsAsync(batchSize, minAge, expireAfter, stoppingToken);
                if (reconciled > 0)
                {
                    logger.LogInformation("Reconciled {Count} pending mobile-money transaction(s).", reconciled);
                }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Error reconciling pending mobile-money transactions.");
            }

            await Task.Delay(TimeSpan.FromSeconds(pollSeconds), stoppingToken);
        }
    }
}
