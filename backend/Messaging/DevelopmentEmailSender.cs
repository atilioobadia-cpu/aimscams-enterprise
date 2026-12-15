using Microsoft.Extensions.Logging;

namespace Aimscams.Enterprise.Api.Messaging;

public sealed class DevelopmentEmailSender(ILogger<DevelopmentEmailSender> logger) : IEmailSender
{
    public Task SendAsync(string recipient, string subject, string body, CancellationToken cancellationToken, string? htmlBody = null)
    {
        logger.LogWarning("Development email (not sent). Recipient={Recipient}; Subject={Subject}; Body={Body}", recipient, subject, body);
        return Task.CompletedTask;
    }
}
