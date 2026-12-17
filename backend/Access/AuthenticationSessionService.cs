using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;

namespace Aimscams.Enterprise.Api.Access;

public sealed record SessionSnapshot(
    bool Authenticated,
    SessionState State,
    DateTimeOffset ServerTime,
    DateTimeOffset LastSeenAt,
    DateTimeOffset ExpiresAt,
    int IdleSeconds,
    int SecondsUntilExpiry,
    string? UserId,
    string? Name,
    string? Email);

/// <summary>
/// Issues and revokes server-side sessions and reports the authoritative idle state
/// that the screen-lock and reauthentication rules depend on.
/// </summary>
public sealed class AuthenticationSessionService(
    IHttpContextAccessor httpContextAccessor,
    EnterpriseDbContext db,
    TimeProvider clock)
{
    public const string SessionIdClaim = "sid";

    public static Guid? ReadSessionId(ClaimsPrincipal principal) =>
        principal.Identity is ClaimsIdentity identity &&
        Guid.TryParse(identity.FindFirst(SessionIdClaim)?.Value, out var id) &&
        id != Guid.Empty
            ? id
            : null;

    public async Task<StaffSession> IssueAsync(
        StaffUser user, bool mfaAssured, CancellationToken cancellationToken)
    {
        var context = httpContextAccessor.HttpContext
            ?? throw new InvalidOperationException("A request context is required.");
        var now = clock.GetUtcNow();

        // Rotate: any session attached to the request cookie is invalidated first so
        // a pre-authentication identifier can never become an authenticated session.
        await RevokeCurrentAsync(cancellationToken);

        var session = StaffSession.Create(user.Id, now);
        db.StaffSessions.Add(session);
        await db.SaveChangesAsync(cancellationToken);

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.UserName ?? user.Email ?? ""),
            new(ClaimTypes.Email, user.Email ?? ""),
            new(SessionIdClaim, session.Id.ToString()),
            new("amr", mfaAssured ? "mfa" : "pwd")
        };

        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        var principal = new ClaimsPrincipal(identity);
        await context.SignInAsync(
            CookieAuthenticationDefaults.AuthenticationScheme,
            principal,
            new AuthenticationProperties
            {
                IsPersistent = true,
                AllowRefresh = true
            });

        return session;
    }

    public async Task<StaffSession?> CurrentAsync(CancellationToken cancellationToken)
    {
        var principal = httpContextAccessor.HttpContext?.User;
        if (principal is null || ReadSessionId(principal) is not { } id)
        {
            return null;
        }

        return await db.StaffSessions.SingleOrDefaultAsync(item => item.Id == id, cancellationToken);
    }

    public async Task<SessionSnapshot?> SnapshotAsync(CancellationToken cancellationToken)
    {
        var session = await CurrentAsync(cancellationToken);
        if (session is null)
        {
            return null;
        }

        var principal = httpContextAccessor.HttpContext?.User;
        var identity = principal?.Identity as ClaimsIdentity;
        var now = clock.GetUtcNow();
        var idle = now - session.LastSeenAt;
        var state = session.Evaluate(now);
        return new SessionSnapshot(
            state != SessionState.Expired,
            state,
            now,
            session.LastSeenAt,
            session.ExpiresAt,
            (int)Math.Max(0, idle.TotalSeconds),
            (int)Math.Max(0, Math.Ceiling((session.ExpiresAt - now).TotalSeconds)),
            identity?.FindFirst(ClaimTypes.NameIdentifier)?.Value,
            identity?.FindFirst(ClaimTypes.Name)?.Value,
            identity?.FindFirst(ClaimTypes.Email)?.Value);
    }

    public async Task TouchAsync(StaffSession session, DateTimeOffset now, CancellationToken cancellationToken)
    {
        session.Touch(now);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            // Another request already refreshed the session; the idle window is not
            // shortened by losing this write.
            db.Entry(session).State = EntityState.Detached;
        }
    }

    public async Task<bool> RegisterFailedUnlockAsync(
        StaffSession session, CancellationToken cancellationToken)
    {
        var remaining = session.RegisterFailedUnlock();
        await db.SaveChangesAsync(cancellationToken);
        return remaining;
    }

    public async Task UnlockAsync(
        StaffSession session, DateTimeOffset now, CancellationToken cancellationToken)
    {
        session.Unlock(now);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task LogoutAsync(CancellationToken cancellationToken)
    {
        await RevokeCurrentAsync(cancellationToken);
        var context = httpContextAccessor.HttpContext;
        if (context is not null)
        {
            try
            {
                await context.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            }
            catch
            {
                // SignOut may fail if the auth scheme is not registered or the
                // response has already started; revocation above is the important part.
            }
        }
    }

    public async Task RevokeAllForUserAsync(
        Guid userId, CancellationToken cancellationToken)
    {
        var sessions = await db.StaffSessions
            .Where(item => item.UserId == userId && !item.Revoked)
            .ToListAsync(cancellationToken);
        foreach (var session in sessions)
        {
            session.Revoke();
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task RevokeCurrentAsync(CancellationToken cancellationToken)
    {
        var session = await CurrentAsync(cancellationToken);
        if (session is not null && !session.Revoked)
        {
            session.Revoke();
            await db.SaveChangesAsync(cancellationToken);
        }
    }
}
