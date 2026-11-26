using System.ComponentModel.DataAnnotations;
using MailKit.Net.Smtp;
using MailKit.Security;
using MimeKit;

namespace Aimscams.Enterprise.Api.Messaging;

public sealed class SmtpEmailSender(IConfiguration configuration) : IEmailSender
{
    public async Task SendAsync(
        string recipient,
        string subject,
        string body,
        CancellationToken cancellationToken,
        string? htmlBody = null)
    {
        var host = configuration["Email:SmtpHost"];
        var port = configuration["Email:SmtpPort"];
        var sender = configuration["Email:Sender"];
        var username = configuration["Email:Username"];
        var password = configuration["Email:Password"];
        if (string.IsNullOrWhiteSpace(host) || !int.TryParse(port, out var parsedPort) ||
            parsedPort is < 1 or > 65535 || string.IsNullOrWhiteSpace(sender) ||
            string.IsNullOrWhiteSpace(username) || string.IsNullOrEmpty(password))
        {
            throw new InvalidOperationException("Email delivery is not configured.");
        }

        var emailValidator = new EmailAddressAttribute();
        if (string.IsNullOrWhiteSpace(recipient) || !emailValidator.IsValid(recipient) ||
            !emailValidator.IsValid(sender) || string.IsNullOrWhiteSpace(subject) ||
            subject.Contains('\r') || subject.Contains('\n') || body is null)
        {
            throw new ArgumentException("Invalid email message.");
        }

        var message = new MimeMessage();
        message.From.Add(MailboxAddress.Parse(sender));
        message.To.Add(MailboxAddress.Parse(recipient));
        message.Subject = subject;
        message.MessageId = MimeKit.Utils.MimeUtils.GenerateMessageId();
        message.InReplyTo = null;
        message.References.Clear();

        var bodyBuilder = new BodyBuilder { TextBody = body };
        if (!string.IsNullOrWhiteSpace(htmlBody))
        {
            bodyBuilder.HtmlBody = htmlBody;
        }
        message.Body = bodyBuilder.ToMessageBody();

        using var client = new SmtpClient();
        await client.ConnectAsync(host, parsedPort, SecureSocketOptions.StartTls, cancellationToken);
        await client.AuthenticateAsync(username, password, cancellationToken);
        await client.SendAsync(message, cancellationToken);
        await client.DisconnectAsync(true, cancellationToken);
    }
}
