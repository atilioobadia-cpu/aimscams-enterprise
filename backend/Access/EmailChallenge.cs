using System.Globalization;
using System.Security.Cryptography;
using System.Text;

namespace Aimscams.Enterprise.Api.Access;

public sealed class EmailChallenge
{
    private EmailChallenge() { }

    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public string Purpose { get; private set; } = "";
    public byte[] Verifier { get; private set; } = [];
    public DateTimeOffset CreatedAt { get; private set; }
    public DateTimeOffset ExpiresAt { get; private set; }
    public int Attempts { get; private set; }
    public bool Consumed { get; private set; }
    public Guid Version { get; private set; }

    public static (EmailChallenge Challenge, string Code) Create(
        Guid userId, string purpose, byte[] key, DateTimeOffset now)
    {
        ValidateKey(key);
        if (userId == Guid.Empty || purpose is not ("sign-in" or "password-reset"))
            throw new ArgumentException("A valid user and purpose are required.");

        var challenge = new EmailChallenge
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            Purpose = purpose,
            CreatedAt = now,
            ExpiresAt = now.AddMinutes(5),
            Version = Guid.NewGuid()
        };
        var code = RandomNumberGenerator.GetInt32(1_000_000).ToString("D6", CultureInfo.InvariantCulture);
        challenge.Verifier = challenge.CalculateVerifier(code, key);
        return (challenge, code);
    }

    public bool TryConsume(string? code, byte[] key, DateTimeOffset now)
    {
        ValidateKey(key);
        if (Consumed || Attempts >= 5 || now >= ExpiresAt)
            return false;

        Attempts++;
        Version = Guid.NewGuid();
        if (code is null || code.Length != 6 || code.Any(c => c is < '0' or > '9'))
            return false;

        if (!CryptographicOperations.FixedTimeEquals(Verifier, CalculateVerifier(code, key)))
            return false;

        Consumed = true;
        return true;
    }

    public void Invalidate()
    {
        if (Consumed)
        {
            return;
        }

        Consumed = true;
        Version = Guid.NewGuid();
    }

    private byte[] CalculateVerifier(string code, byte[] key) =>
        HMACSHA256.HashData(key, Encoding.UTF8.GetBytes($"{Id:N}:{UserId:N}:{Purpose}:{code}"));

    private static void ValidateKey(byte[] key)
    {
        if (key is null || key.Length < 32)
            throw new ArgumentException("A key of at least 32 bytes is required.", nameof(key));
    }
}
