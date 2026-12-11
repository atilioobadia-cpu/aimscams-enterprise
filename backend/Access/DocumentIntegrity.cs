using System.Security.Cryptography;

namespace Aimscams.Enterprise.Api.Access;

public static class DocumentIntegrity
{
    public static string ComputeSha256(byte[] fileData) =>
        Convert.ToHexString(SHA256.HashData(fileData)).ToLowerInvariant();

    public static bool MatchesSha256(byte[] fileData, string? expectedSha256)
    {
        if (string.IsNullOrWhiteSpace(expectedSha256)) return false;
        try
        {
            var expected = Convert.FromHexString(expectedSha256);
            return CryptographicOperations.FixedTimeEquals(SHA256.HashData(fileData), expected);
        }
        catch (FormatException)
        {
            return false;
        }
    }
}
