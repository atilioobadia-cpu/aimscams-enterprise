namespace Aimscams.Enterprise.Api.Access;

public enum AuthFactor
{
    Password,
    Otp
}

public enum LockoutOutcomeKind
{
    Allowed,
    LockedNow,
    AlreadyLocked
}

public sealed record LockoutOutcome(
    LockoutOutcomeKind Kind,
    DateTimeOffset? LockedUntil,
    int EscalationLevel,
    int FailedAttempts,
    int PasswordFailures = 0,
    int OtpFailures = 0)
{
    public bool IsLocked => Kind != LockoutOutcomeKind.Allowed;

    public int RetryAfterSeconds(DateTimeOffset now) =>
        LockedUntil is { } until && until > now
            ? (int)Math.Ceiling((until - now).TotalSeconds)
            : 0;
}

/// <summary>
/// Persistent, server-owned authentication failure state for a single account.
/// Password and OTP failures are counted independently; the escalation level that
/// drives lockout duration is shared by both factors.
/// </summary>
public sealed class AccountSecurityState
{
    public const int FailureLimit = 5;
    public static readonly TimeSpan EscalationResetWindow = TimeSpan.FromHours(24);

    private AccountSecurityState() { }

    public Guid UserId { get; private set; }
    public int PasswordFailures { get; private set; }
    public int OtpFailures { get; private set; }
    public int EscalationLevel { get; private set; }
    public DateTimeOffset? LockedUntil { get; private set; }
    public DateTimeOffset? LastFailureAt { get; private set; }
    public Guid Version { get; private set; }

    public static AccountSecurityState Create(Guid userId)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("A user is required.", nameof(userId));
        }

        return new AccountSecurityState { UserId = userId, Version = Guid.NewGuid() };
    }

    /// <summary>
    /// Durations are defined by the agreed policy: the first lockout lasts five
    /// minutes, the second six minutes, and every later lockout adds three minutes.
    /// </summary>
    public static TimeSpan LockDuration(int escalationLevel) => escalationLevel switch
    {
        <= 0 => TimeSpan.Zero,
        1 => TimeSpan.FromMinutes(5),
        _ => TimeSpan.FromMinutes(6 + (3 * (escalationLevel - 2)))
    };

    public bool IsLockedOut(DateTimeOffset now) => LockedUntil is { } until && until > now;

    public int FailedAttempts(AuthFactor factor) =>
        factor == AuthFactor.Password ? PasswordFailures : OtpFailures;

    /// <summary>
    /// Documented escalation reset policy: an account returns to the initial
    /// threshold after a full <see cref="EscalationResetWindow"/> without any failed
    /// attempt. A successful sign-in alone never clears escalation history.
    /// </summary>
    public void ApplyDecay(DateTimeOffset now)
    {
        if (EscalationLevel > 0 &&
            (LastFailureAt is null || now - LastFailureAt.Value >= EscalationResetWindow))
        {
            EscalationLevel = 0;
            LockedUntil = null;
        }
    }

    public LockoutOutcome RegisterFailure(AuthFactor factor, DateTimeOffset now)
    {
        ApplyDecay(now);

        if (IsLockedOut(now))
        {
            return new LockoutOutcome(
                LockoutOutcomeKind.AlreadyLocked, LockedUntil, EscalationLevel, FailedAttempts(factor),
                PasswordFailures, OtpFailures);
        }

        LastFailureAt = now;
        Version = Guid.NewGuid();

        if (EscalationLevel >= 1)
        {
            // Once an account has been locked, the next failed attempt after the
            // lock expires immediately advances to the next duration step.
            return Escalate();
        }

        if (factor == AuthFactor.Password)
        {
            PasswordFailures++;
        }
        else
        {
            OtpFailures++;
        }

        if (FailedAttempts(factor) >= FailureLimit)
        {
            return Escalate();
        }

        return new LockoutOutcome(
            LockoutOutcomeKind.Allowed, LockedUntil, EscalationLevel, FailedAttempts(factor),
            PasswordFailures, OtpFailures);
    }

    public LockoutOutcome RegisterSuccess(AuthFactor factor, DateTimeOffset now)
    {
        ApplyDecay(now);
        Version = Guid.NewGuid();

        if (factor == AuthFactor.Password)
        {
            PasswordFailures = 0;
        }
        else
        {
            OtpFailures = 0;
        }

        return new LockoutOutcome(
            LockoutOutcomeKind.Allowed, LockedUntil, EscalationLevel, FailedAttempts(factor),
            PasswordFailures, OtpFailures);
    }

    /// <summary>
    /// A completed password reset proves control of the registered mailbox, so the
    /// failure counters are cleared. Escalation history is deliberately retained.
    /// </summary>
    public void ClearFailureCounters(DateTimeOffset now)
    {
        ApplyDecay(now);
        PasswordFailures = 0;
        OtpFailures = 0;
        LastFailureAt = null;
        Version = Guid.NewGuid();
    }

    private LockoutOutcome Escalate()
    {
        EscalationLevel++;
        LockedUntil = LastFailureAt!.Value + LockDuration(EscalationLevel);
        PasswordFailures = 0;
        OtpFailures = 0;
        return new LockoutOutcome(
            LockoutOutcomeKind.LockedNow, LockedUntil, EscalationLevel, 0,
            PasswordFailures, OtpFailures);
    }
}
