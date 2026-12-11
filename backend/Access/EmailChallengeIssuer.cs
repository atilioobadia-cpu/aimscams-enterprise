using System.Text.Encodings.Web;
using System.Diagnostics;
using Aimscams.Enterprise.Api.Messaging;
using Microsoft.EntityFrameworkCore;

// Resolve IEmailSender to our custom interface, not ASP.NET Identity's generic one
using IEmailSender = Aimscams.Enterprise.Api.Messaging.IEmailSender;

namespace Aimscams.Enterprise.Api.Access;

public sealed record ChallengeIssueResult(EmailChallenge? Challenge, string? Code, bool RateLimited, bool DeliveryFailed)
{
    public static ChallengeIssueResult Throttled { get; } = new(null, null, true, false);
    public static ChallengeIssueResult Undeliverable { get; } = new(null, null, false, true);
}

/// <summary>
/// Creates email OTP challenges with per-account rate limits and delivers the code.
/// The code is never logged or persisted in clear text.
/// </summary>
public sealed class EmailChallengeIssuer
{
    private readonly EnterpriseDbContext db;
    private readonly IEmailSender mailer;
    private readonly ILogger<EmailChallengeIssuer> logger;

    public EmailChallengeIssuer(
        EnterpriseDbContext db,
        EmailChallengeKey key,
        IEmailSender mailer,
        ILogger<EmailChallengeIssuer> logger)
    {
        this.db = db;
        this.Key = key;
        this.mailer = mailer;
        this.logger = logger;
    }

    public EmailChallengeKey Key { get; }
    public static readonly TimeSpan MinimumInterval = TimeSpan.FromSeconds(60);
    public const int MaximumPerHour = 10;

    public async Task<ChallengeIssueResult> IssueAsync(
        StaffUser user, string purpose, DateTimeOffset now, CancellationToken cancellationToken)
    {
        if (user.Email is null)
        {
            return ChallengeIssueResult.Undeliverable;
        }

        var windowStart = now - TimeSpan.FromHours(1);
        var recent = await this.db.EmailChallenges
            .Where(item => item.UserId == user.Id && item.Purpose == purpose && item.CreatedAt > windowStart)
            .Select(item => item.CreatedAt)
            .ToListAsync(cancellationToken);

        if (recent.Count >= MaximumPerHour || recent.Any(created => now - created < MinimumInterval))
        {
            this.logger.LogWarning(
                "OTP request throttled. Flow {Flow}; correlation {CorrelationId}; category rate-limited.",
                purpose, CorrelationId());
            return ChallengeIssueResult.Throttled;
        }

        var (challenge, code) = EmailChallenge.Create(user.Id, purpose, Key.Value, now);
        this.db.EmailChallenges.Add(challenge);
        await this.db.SaveChangesAsync(cancellationToken);
        var correlationId = CorrelationId();
        this.logger.LogInformation(
            "OTP challenge persisted. Flow {Flow}; correlation {CorrelationId}.",
            purpose, correlationId);
        var email = CreateOtpEmail(purpose, code);

        try
        {
            this.logger.LogInformation(
                "OTP email send started. Flow {Flow}; correlation {CorrelationId}.",
                purpose, correlationId);
            await this.mailer.SendAsync(user.Email, email.Subject, email.TextBody, cancellationToken, email.HtmlBody);
        }
        catch (Exception error) when (error is not OperationCanceledException)
        {
            this.logger.LogWarning(
                "OTP email was not accepted by SMTP. Flow {Flow}; correlation {CorrelationId}; category {Category}; detail {Detail}.",
                purpose, correlationId,
                EmailRuntimeConfiguration.FailureCategory(error),
                EmailRuntimeConfiguration.FailureDetail(error));
            this.db.EmailChallenges.Remove(challenge);
            await this.db.SaveChangesAsync(cancellationToken);
            return ChallengeIssueResult.Undeliverable;
        }

        var superseded = await this.db.EmailChallenges
            .Where(item => item.UserId == user.Id && item.Purpose == purpose &&
                item.Id != challenge.Id && !item.Consumed)
            .ToListAsync(cancellationToken);
        foreach (var previous in superseded)
        {
            previous.Invalidate();
        }
        if (superseded.Count > 0)
        {
            await this.db.SaveChangesAsync(cancellationToken);
        }

        this.logger.LogInformation(
            "OTP email accepted by SMTP. Flow {Flow}; correlation {CorrelationId}.",
            purpose, correlationId);
        return new ChallengeIssueResult(challenge, code, false, false);
    }

    private static string CorrelationId() =>
        Activity.Current?.TraceId.ToString() ?? Guid.NewGuid().ToString("N");

    private static (string Subject, string TextBody, string HtmlBody) CreateOtpEmail(string purpose, string code)
    {
        var isPasswordReset = purpose == "password-reset";
        var codeLabel = isPasswordReset ? "Password Reset Code" : "Two-Factor Authentication Code";
        var subjectTitle = isPasswordReset
            ? "Password Reset Code for Your Account"
            : "Two-Factor Authentication Code for Your Account";
        var action = isPasswordReset ? "reset your password" : "complete the sign-in process";
        var notRequested = isPasswordReset
            ? "If you did not request a password reset, you can ignore this email."
            : "If you did not request this code, you can ignore this email.";
        var reference = Guid.NewGuid().ToString("N")[..8].ToUpperInvariant();
        var subject = $"{subjectTitle} (Ref {reference})";
        var textBody = $"Dear Recipient,\n\n" +
            $"Please use the following code to {action}.\n\n" +
            $"{codeLabel}: {code}\n\n" +
            "This code expires in five minutes. Never share it with anyone.\n\n" +
            $"{notRequested}\n\n" +
            "Regards,\nMafanikio Team";

        var safeCode = HtmlEncoder.Default.Encode(code);
        var safeCodeLabel = HtmlEncoder.Default.Encode(codeLabel);
        var safeAction = HtmlEncoder.Default.Encode(action);
        var safeNotRequested = HtmlEncoder.Default.Encode(notRequested);
        var htmlBody = $"""
            <!doctype html>
            <html lang="en">
            <body style="margin:0;background:#f3f4f6;color:#1f2937;font-family:Arial,Helvetica,sans-serif;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f3f4f6;padding:24px 12px;">
                <tr><td align="center">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;">
                    <tr><td style="padding:28px 24px;">
                      <p style="margin:0 0 20px;font-size:16px;">Dear Recipient,</p>
                      <p style="margin:0 0 22px;font-size:16px;line-height:1.6;">Please use the following code to {safeAction}.</p>
                      <p style="margin:0 0 20px;font-size:16px;"><strong>{safeCodeLabel}:</strong><br />
                        <span style="display:inline-block;margin-top:10px;color:#111827;font-size:28px;font-weight:700;letter-spacing:5px;">{safeCode}</span>
                      </p>
                      <p style="margin:0 0 18px;font-size:14px;line-height:1.6;">This code expires in five minutes. Never share it with anyone.</p>
                      <p style="margin:0 0 22px;font-size:14px;line-height:1.6;">{safeNotRequested}</p>
                      <p style="margin:0;font-size:14px;line-height:1.6;">Regards,<br /><strong>Mafanikio Team</strong></p>
                    </td></tr>
                  </table>
                </td></tr>
              </table>
            </body>
            </html>
            """;

        return (subject, textBody, htmlBody);
    }
}
