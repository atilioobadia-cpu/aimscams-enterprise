namespace Aimscams.Enterprise.Api.Messaging;

public interface IEmailSender
{
    Task SendAsync(
        string recipient,
        string subject,
        string body,
        CancellationToken cancellationToken,
        string? htmlBody = null);
}