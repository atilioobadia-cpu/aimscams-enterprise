using Microsoft.Extensions.Logging;

namespace Aimscams.Enterprise.Api.Monitoring;

public interface IAlertProvider
{
    string Name { get; }
    Task SendAsync(string subject, string body, CancellationToken cancellationToken);
}

public sealed class LogAlertProvider(ILogger<LogAlertProvider> logger) : IAlertProvider
{
    public string Name => "log";
    public Task SendAsync(string subject, string body, CancellationToken cancellationToken)
    {
        logger.LogWarning("ALERT [{Subject}]: {Body}", subject, body);
        return Task.CompletedTask;
    }
}

public sealed class AlertDispatcher(IEnumerable<IAlertProvider> providers, ILogger<AlertDispatcher> logger)
{
    private readonly Dictionary<string, DateTimeOffset> _lastSent = new();
    private static readonly TimeSpan SuppressionWindow = TimeSpan.FromMinutes(15);

    public async Task DispatchAsync(string subject, string body, CancellationToken cancellationToken)
    {
        var key = subject;
        if (_lastSent.TryGetValue(key, out var last) && DateTimeOffset.UtcNow - last < SuppressionWindow)
        {
            logger.LogDebug("Alert '{Subject}' suppressed (within suppression window).", subject);
            return;
        }

        foreach (var provider in providers)
        {
            try
            {
                await provider.SendAsync(subject, body, cancellationToken);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "Alert provider '{Provider}' failed to send alert '{Subject}'.", provider.Name, subject);
            }
        }
        _lastSent[key] = DateTimeOffset.UtcNow;
    }
}
