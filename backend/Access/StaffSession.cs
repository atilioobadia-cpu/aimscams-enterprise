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
    public static readonly TimeSpan LockAfter = TimeSpan.FromMinutes(3);
    public static readonly TimeSpan ReauthenticateAfter = TimeSpan.FromMinutes(10);
    public static readonly TimeSpan Lifetime = TimeSpan.FromHours(8);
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
            ExpiresAt = now + Lifetime,
            Version = Guid.NewGuid()
        };
    }

    public SessionState Evaluate(DateTimeOffset now)
    {
        if (Revoked || now >= ExpiresAt)
        {
            return SessionState.Expired;
        }

        var idle = now - LastSeenAt;
        if (idle >= ReauthenticateAfter)
        {
            return SessionState.ReauthenticationRequired;
        }

        return idle >= LockAfter ? SessionState.Locked : SessionState.Active;
    }

    public void Touch(DateTimeOffset now)
    {
        if (Evaluate(now) == SessionState.Active)
        {
            LastSeenAt = now;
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
