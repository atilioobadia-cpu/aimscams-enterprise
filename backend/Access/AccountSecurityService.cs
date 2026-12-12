using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Single server-side authority for account lockout. Every authentication entry
/// point must call this service so password and OTP attempts share one policy.
/// </summary>
public sealed class AccountSecurityService(EnterpriseDbContext db)
{
    private const int MaxConcurrencyRetries = 3;

    public async Task<LockoutOutcome> ReadAsync(
        Guid userId, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        var state = await db.AccountSecurityStates
            .AsNoTracking()
            .SingleOrDefaultAsync(item => item.UserId == userId, cancellationToken);
        if (state is null)
        {
            return new LockoutOutcome(LockoutOutcomeKind.Allowed, null, 0, 0);
        }

        state.ApplyDecay(now);
        return new LockoutOutcome(
            state.IsLockedOut(now) ? LockoutOutcomeKind.AlreadyLocked : LockoutOutcomeKind.Allowed,
            state.LockedUntil,
            state.EscalationLevel,
            state.FailedAttempts(AuthFactor.Password) + state.FailedAttempts(AuthFactor.Otp),
            state.PasswordFailures,
            state.OtpFailures);
    }

    public Task<LockoutOutcome> RegisterFailureAsync(
        Guid userId, AuthFactor factor, DateTimeOffset now, CancellationToken cancellationToken = default) =>
        MutateAsync(userId, state => state.RegisterFailure(factor, now), cancellationToken);

    public Task<LockoutOutcome> RegisterSuccessAsync(
        Guid userId, AuthFactor factor, DateTimeOffset now, CancellationToken cancellationToken = default) =>
        MutateAsync(userId, state => state.RegisterSuccess(factor, now), cancellationToken);

    public async Task ClearFailureCountersAsync(
        Guid userId, DateTimeOffset now, CancellationToken cancellationToken = default)
    {
        await MutateAsync(userId, state =>
        {
            state.ClearFailureCounters(now);
            return new LockoutOutcome(LockoutOutcomeKind.Allowed, state.LockedUntil, state.EscalationLevel, 0);
        }, cancellationToken);
    }

    private async Task<LockoutOutcome> MutateAsync(
        Guid userId, Func<AccountSecurityState, LockoutOutcome> mutate, CancellationToken cancellationToken)
    {
        for (var attempt = 0; attempt < MaxConcurrencyRetries; attempt++)
        {
            // Each retry starts from a clean change tracker entry so the row is
            // re-read with the server copy before the decision is applied again.
            var tracked = db.ChangeTracker.Entries<AccountSecurityState>()
                .FirstOrDefault(entry => entry.Entity.UserId == userId);
            if (tracked is not null)
            {
                await tracked.ReloadAsync(cancellationToken);
            }

            var state = await db.AccountSecurityStates
                .SingleOrDefaultAsync(item => item.UserId == userId, cancellationToken);
            if (state is null)
            {
                state = AccountSecurityState.Create(userId);
                db.AccountSecurityStates.Add(state);
            }

            var outcome = mutate(state);
            try
            {
                await db.SaveChangesAsync(cancellationToken);
                return outcome;
            }
            catch (DbUpdateConcurrencyException)
            {
                if (attempt == MaxConcurrencyRetries - 1)
                {
                    throw;
                }
            }
        }

        throw new InvalidOperationException("Account security state could not be updated.");
    }
}
