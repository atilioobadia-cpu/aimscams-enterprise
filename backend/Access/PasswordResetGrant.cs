using System.Security.Cryptography;
using System.Text;

namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Single-use, short-lived grant issued only after a password-reset code has been
/// verified. The opaque token is returned once and stored as a hash.
/// </summary>
public sealed class PasswordResetGrant
{
    public static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(10);

    private PasswordResetGrant() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public byte[] TokenHash { get; private set; } = [];
    public DateTimeOffset ExpiresAt { get; private set; }
    public bool Consumed { get; private set; }
    public Guid Version { get; private set; }

    public static (PasswordResetGrant Grant, string Token) Create(Guid userId, DateTimeOffset now)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("A user is required.", nameof(userId));
        }

        var grant = new PasswordResetGrant
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            ExpiresAt = now + Lifetime,
            Version = Guid.NewGuid()
        };
        var token = grant.Id.ToString("N") + "." +
            Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
                .TrimEnd('=').Replace('+', '-').Replace('/', '_');
        grant.TokenHash = Hash(token);
        return (grant, token);
    }

    public bool CanConsume(string? token, DateTimeOffset now) =>
        !Consumed && now < ExpiresAt && !string.IsNullOrWhiteSpace(token) &&
        CryptographicOperations.FixedTimeEquals(TokenHash, Hash(token));

    public bool TryConsume(string? token, DateTimeOffset now)
    {
        if (!CanConsume(token, now))
        {
            return false;
        }

        Consumed = true;
        Version = Guid.NewGuid();
        return true;
    }

    public static Guid? ReadGrantId(string? token)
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

    private static byte[] Hash(string token) => SHA256.HashData(Encoding.UTF8.GetBytes(token));
}
