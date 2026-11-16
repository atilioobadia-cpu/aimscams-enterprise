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
            return ChallengeIssueResult.Throttled;
        }

        var (challenge, code) = EmailChallenge.Create(user.Id, purpose, Key.Value, now);
        this.db.EmailChallenges.Add(challenge);
        await this.db.SaveChangesAsync(cancellationToken);

        var (subject, body) = purpose == "password-reset"
            ? ("CAMS password reset code",
               $"Your CAMS password reset code is:\n\n    {code}\n\nIt expires in three minutes.\n\n" +
               "If you did not request a reset, ignore this message.")
            : ("CAMS sign-in code",
               $"Your CAMS sign-in code is:\n\n    {code}\n\nIt expires in three minutes.");

        try
        {
            await this.mailer.SendAsync(user.Email, subject, body, cancellationToken);
        }
        catch (Exception error) when (error is not OperationCanceledException)
        {
            this.logger.LogWarning(
                "OTP delivery failed for user {UserId} purpose {Purpose}: {ErrorType}: {ErrorMessage}",
                user.Id, purpose, error.GetType().Name, error.Message);
            this.db.EmailChallenges.Remove(challenge);
            await this.db.SaveChangesAsync(cancellationToken);
            return ChallengeIssueResult.Undeliverable;
        }

        return new ChallengeIssueResult(challenge, code, false, false);
    }
}
