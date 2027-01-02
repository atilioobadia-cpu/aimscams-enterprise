using System.Diagnostics;
using System.Security.Cryptography;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record PasswordResetTimingOptions(int MinOpaqueDelayMs = 120, int MaxOpaqueDelayMs = 200);

public sealed record PasswordResetStartResult(bool RateLimited, bool DeliveryFailed, bool NotFound, Guid ChallengeId = default)
{
    public static PasswordResetStartResult Accepted(Guid challengeId) => new(false, false, false, challengeId);
    public static PasswordResetStartResult Throttled => new(true, false, false, Guid.NewGuid());
    public static PasswordResetStartResult Undeliverable => new(false, true, false, Guid.NewGuid());
    public static PasswordResetStartResult AccountNotFound => new(false, false, true, Guid.NewGuid());
}

public sealed record PasswordResetVerificationResult(
    bool Accepted,
    Guid? GrantId = null,
    string? Token = null,
    DateTimeOffset? LockedUntil = null,
    int RetryAfterSeconds = 0);

public sealed record PasswordResetCompletionResult(
    bool Accepted, string? Error = null, DateTimeOffset? LockedUntil = null, int RetryAfterSeconds = 0);

/// <summary>
/// Registered-email OTP driven password recovery. The reset token is single-use and
/// invalidates itself as soon as the password is replaced.
/// </summary>
public sealed class PasswordResetService(
    UserManager<StaffUser> users,
    EnterpriseDbContext db,
    AccountSecurityService security,
    EmailChallengeIssuer issuer,
    TimeProvider clock,
    PasswordResetTimingOptions? timingOptions = null)
{
    private readonly PasswordResetTimingOptions _timingOptions = timingOptions ?? new PasswordResetTimingOptions();

    private async Task ApplyOpaqueFloorDelayAsync(long startedTimestamp, CancellationToken cancellationToken)
    {
        if (_timingOptions.MaxOpaqueDelayMs <= 0)
            return;

        var min = Math.Max(0, Math.Min(_timingOptions.MinOpaqueDelayMs, _timingOptions.MaxOpaqueDelayMs));
        var max = Math.Max(min, _timingOptions.MaxOpaqueDelayMs);
        var targetMs = min == max ? min : RandomNumberGenerator.GetInt32(min, max + 1);
        var remaining = TimeSpan.FromMilliseconds(targetMs) - Stopwatch.GetElapsedTime(startedTimestamp);
        if (remaining > TimeSpan.Zero)
        {
            await Task.Delay(remaining, cancellationToken);
        }
    }

    public async Task<PasswordResetStartResult> StartAsync(
        string email, CancellationToken cancellationToken)
    {
        var started = Stopwatch.GetTimestamp();
        var now = clock.GetUtcNow();
        var user = await users.FindByEmailAsync((email ?? "").Trim());
        if (user is null)
        {
            // Return an opaque challenge identifier and floor delay so response
            // shape and latency do not enumerate accounts.
            await ApplyOpaqueFloorDelayAsync(started, cancellationToken);
            return PasswordResetStartResult.AccountNotFound;
        }
        if (user.IsDisabled || !user.EmailConfirmed || !user.LockoutEnabled)
        {
            await ApplyOpaqueFloorDelayAsync(started, cancellationToken);
            return PasswordResetStartResult.Accepted(Guid.NewGuid());
        }

        var lockout = await security.ReadAsync(user.Id, now, cancellationToken);
        if (lockout.IsLocked)
        {
            await ApplyOpaqueFloorDelayAsync(started, cancellationToken);
            return PasswordResetStartResult.Accepted(Guid.NewGuid());
        }

        var issued = await issuer.IssueAsync(user, "password-reset", now, cancellationToken);
        if (issued.RateLimited)
        {
            return PasswordResetStartResult.Throttled;
        }

        if (issued.DeliveryFailed || issued.Challenge is null)
        {
            return PasswordResetStartResult.Undeliverable;
        }

        return PasswordResetStartResult.Accepted(issued.Challenge.Id);
    }

    public async Task<PasswordResetVerificationResult> VerifyAsync(
        Guid challengeId, string code, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var challenge = await db.EmailChallenges.FindAsync([challengeId], cancellationToken);
        if (challenge is null || challenge.Consumed ||
            challenge.Purpose != "password-reset" || challenge.Attempts >= 5)
        {
            return new PasswordResetVerificationResult(false);
        }

        var user = await users.FindByIdAsync(challenge.UserId.ToString());
        if (user is null || user.IsDisabled || !user.EmailConfirmed || !user.LockoutEnabled)
        {
            return new PasswordResetVerificationResult(false);
        }

        var lockout = await security.ReadAsync(user.Id, now, cancellationToken);
        if (lockout.IsLocked)
        {
            return new PasswordResetVerificationResult(
                false, null, null, lockout.LockedUntil, lockout.RetryAfterSeconds(now));
        }

        if (now >= challenge.ExpiresAt)
        {
            return new PasswordResetVerificationResult(false);
        }

        var verifier = new EmailChallengeVerifier(db);
        var accepted = await verifier.VerifyAsync(
            challengeId, challenge.UserId, "password-reset", code,
            issuer.Key.Value, now, cancellationToken);
        if (!accepted)
        {
            var failure = await security.RegisterFailureAsync(
                user.Id, AuthFactor.Otp, now, cancellationToken);
            return failure.IsLocked
                ? new PasswordResetVerificationResult(
                    false, null, null, failure.LockedUntil, failure.RetryAfterSeconds(now))
                : new PasswordResetVerificationResult(false);
        }

        await security.RegisterSuccessAsync(user.Id, AuthFactor.Otp, now, cancellationToken);

        var (grant, token) = PasswordResetGrant.Create(user.Id, now);
        db.PasswordResetGrants.Add(grant);
        await db.SaveChangesAsync(cancellationToken);

        return new PasswordResetVerificationResult(true, grant.Id, token);
    }

    public async Task<PasswordResetCompletionResult> CompleteAsync(
        string token, string newPassword, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow();
        var grantId = PasswordResetGrant.ReadGrantId(token);
        if (grantId is null)
        {
            return new PasswordResetCompletionResult(false);
        }

        var grant = await db.PasswordResetGrants
            .SingleOrDefaultAsync(item => item.Id == grantId.Value, cancellationToken);
        if (grant is null || !grant.CanConsume(token, now))
        {
            return new PasswordResetCompletionResult(false);
        }

        var user = await users.FindByIdAsync(grant.UserId.ToString());
        if (user is null || user.IsDisabled || !user.EmailConfirmed || !user.LockoutEnabled)
        {
            return new PasswordResetCompletionResult(false);
        }

        var lockout = await security.ReadAsync(user.Id, now, cancellationToken);
        if (lockout.IsLocked)
        {
            return new PasswordResetCompletionResult(
                false, null, lockout.LockedUntil, lockout.RetryAfterSeconds(now));
        }

        var identityToken = await users.GeneratePasswordResetTokenAsync(user);
        var result = await users.ResetPasswordAsync(user, identityToken, newPassword);
        if (!result.Succeeded)
        {
            // The grant is consumed only after the password is accepted, so a
            // rejected password leaves the reset token usable for a retry.
            return new PasswordResetCompletionResult(
                false, string.Join(" ", result.Errors.Select(error => error.Description)));
        }

        grant.TryConsume(token, now);
        await users.UpdateSecurityStampAsync(user);
        await security.ClearFailureCountersAsync(user.Id, now, cancellationToken);
        var activeSessions = await db.StaffSessions
            .Where(item => item.UserId == user.Id && !item.Revoked)
            .ToListAsync(cancellationToken);
        foreach (var session in activeSessions)
        {
            session.Revoke();
        }
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            // A concurrent completion consumed this grant first. The tracked
            // entity is stale, so this attempt must not report success.
            return new PasswordResetCompletionResult(false);
        }

        return new PasswordResetCompletionResult(true);
    }
}
