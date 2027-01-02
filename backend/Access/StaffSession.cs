namespace Aimscams.Enterprise.Api.Access;

public enum SessionState
{
    Active,
    Locked,
    ReauthenticationRequired,
    Expired
}

/// <summary>
/// Server-side record of an authenticated session. The cookie carries only the
/// session identifier; idle and absolute expiry are evaluated here.
/// </summary>
public sealed class StaffSession
{
    public static readonly TimeSpan InactivityLimit = TimeSpan.FromHours(24);
    public static readonly TimeSpan AbsoluteLifetimeLimit = TimeSpan.FromDays(7);
    public const int UnlockAttemptLimit = 1;

    private StaffSession() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset LastSeenAt { get; private set; }
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset? ReauthenticatedAt { get; private set; }
    public int UnlockAttempts { get; private set; }
    public bool Revoked { get; private set; }
    public Guid Version { get; private set; }

    public static StaffSession Create(Guid userId, DateTimeOffset now)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("A user is required.", nameof(userId));
        }

        return new StaffSession
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            CreatedAt = now,
            LastSeenAt = now,
            ExpiresAt = now + InactivityLimit,
            Version = Guid.NewGuid()
        };
    }

    public SessionState Evaluate(DateTimeOffset now) =>
        Revoked || now >= ExpiresAt || now >= CreatedAt + AbsoluteLifetimeLimit
            ? SessionState.Expired
            : SessionState.Active;

    public void Touch(DateTimeOffset now)
    {
        if (Evaluate(now) == SessionState.Active)
        {
            var absoluteExpiry = CreatedAt + AbsoluteLifetimeLimit;
            var slidingExpiry = now + InactivityLimit;
            LastSeenAt = now;
            ExpiresAt = slidingExpiry < absoluteExpiry ? slidingExpiry : absoluteExpiry;
        }
    }

    public void Unlock(DateTimeOffset now)
    {
        LastSeenAt = now;
        ReauthenticatedAt = now;
        UnlockAttempts = 0;
        Version = Guid.NewGuid();
    }

    public bool RegisterFailedUnlock()
    {
        UnlockAttempts++;
        Version = Guid.NewGuid();
        if (UnlockAttempts >= UnlockAttemptLimit)
        {
            Revoked = true;
            return false;
        }

        return true;
    }

    public void Revoke()
    {
        Revoked = true;
        Version = Guid.NewGuid();
    }
}
