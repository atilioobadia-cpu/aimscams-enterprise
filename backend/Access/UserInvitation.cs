using System.Security.Cryptography;
using System.Text;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Single-use invitation issued when an administrator creates a staff user.
/// The opaque token is returned once and stored as a hash.
/// </summary>
public sealed class UserInvitation
{
    public static readonly TimeSpan Lifetime = TimeSpan.FromDays(7);

    private UserInvitation() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public byte[] TokenHash { get; private set; } = [];
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset ExpiresAt { get; private set; }
    public DateTimeOffset? ConsumedAt { get; private set; }
    public Guid Version { get; private set; }

    public static (UserInvitation Invitation, string Token) Create(Guid userId, DateTimeOffset now)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("A user is required.", nameof(userId));
        }

        var invitation = new UserInvitation
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            CreatedAt = now,
            ExpiresAt = now + Lifetime,
            Version = Guid.NewGuid()
        };

        var token = invitation.Id.ToString("N") + "." +
            Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
                .TrimEnd('=').Replace('+', '-').Replace('/', '_');
        invitation.TokenHash = SHA256.HashData(Encoding.UTF8.GetBytes(token));
        return (invitation, token);
    }

    public bool MatchesUnconsumed(string? token, DateTimeOffset now)
    {
        if (ConsumedAt is not null || now >= ExpiresAt || string.IsNullOrWhiteSpace(token))
        {
            return false;
        }

        return CryptographicOperations.FixedTimeEquals(TokenHash, SHA256.HashData(Encoding.UTF8.GetBytes(token)));
    }

    public bool TryConsume(string? token, DateTimeOffset now)
    {
        if (!MatchesUnconsumed(token, now))
        {
            return false;
        }

        ConsumedAt = now;
        Version = Guid.NewGuid();
        return true;
    }

    public void Revoke(DateTimeOffset now)
    {
        if (ConsumedAt is not null) return;
        ConsumedAt = now;
        Version = Guid.NewGuid();
    }

    public static Guid? ReadInvitationId(string? token)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            return null;
        }

        var separator = token.IndexOf('.', StringComparison.Ordinal);
        return separator == 32 && Guid.TryParseExact(token[..32], "N", out var id) && id != Guid.Empty
            ? id
            : null;
    }
}
