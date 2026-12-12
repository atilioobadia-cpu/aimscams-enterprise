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
        var settings = EmailRuntimeConfiguration.ReadSmtpSettings(configuration);

        var emailValidator = new EmailAddressAttribute();
        if (string.IsNullOrWhiteSpace(recipient) || !emailValidator.IsValid(recipient) ||
            !emailValidator.IsValid(settings.Sender) || string.IsNullOrWhiteSpace(subject) ||
            subject.Contains('\r') || subject.Contains('\n') || body is null)
        {
            throw new ArgumentException("Invalid email message.");
        }

        var message = new MimeMessage();
        message.From.Add(MailboxAddress.Parse(settings.Sender));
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
        await client.ConnectAsync(settings.Host, settings.Port, SecureSocketOptions.StartTls, cancellationToken);
        await client.AuthenticateAsync(settings.Username, settings.Password, cancellationToken);
        await client.SendAsync(message, cancellationToken);

        // SMTP has accepted the message at this point. A QUIT/disconnect failure
        // must not turn that accepted send into a reported delivery failure.
        try
        {
            await client.DisconnectAsync(true, cancellationToken);
        }
        catch (Exception)
        {
            // Dispose closes the connection; acceptance remains the send result.
        }
    }
}
