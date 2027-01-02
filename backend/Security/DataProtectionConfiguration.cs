using System.Security.Cryptography.X509Certificates;
using Microsoft.AspNetCore.DataProtection;

namespace Aimscams.Enterprise.Api.Security;

/// <summary>
/// Configures cross-platform ASP.NET Core DataProtection key persistence and
/// encryption-at-rest (X.509 PKCS#12 certificate on Linux/Windows, DPAPI fallback
/// on Windows local environments).
/// </summary>
public static class DataProtectionConfiguration
{
    public const string ApplicationName = "AIMSCAMS Enterprise";

    public static void Configure(
        IServiceCollection services,
        IConfiguration configuration,
        IHostEnvironment environment)
    {
        var keyRingPath = configuration["DataProtection:KeyRingPath"];
        var certPath = configuration["DataProtection:CertificatePath"];
        var certPassword = configuration["DataProtection:CertificatePassword"];

        if (string.IsNullOrWhiteSpace(keyRingPath) && string.IsNullOrWhiteSpace(certPath))
            return;

        var dp = services.AddDataProtection()
            .SetApplicationName(ApplicationName);

        if (!string.IsNullOrWhiteSpace(keyRingPath))
        {
            Directory.CreateDirectory(keyRingPath);
            dp.PersistKeysToFileSystem(new DirectoryInfo(keyRingPath));
        }

        if (!string.IsNullOrWhiteSpace(certPath))
        {
            if (!File.Exists(certPath))
                throw new FileNotFoundException(
                    $"Configured DataProtection certificate was not found at '{certPath}'.", certPath);

            var cert = X509CertificateLoader.LoadPkcs12FromFile(
                certPath,
                certPassword,
                X509KeyStorageFlags.EphemeralKeySet);
            dp.ProtectKeysWithCertificate(cert);
            return;
        }

        if (OperatingSystem.IsWindows())
        {
            dp.ProtectKeysWithDpapi();
            return;
        }

        Console.Error.WriteLine(
            $"[{environment.EnvironmentName}] WARNING: DataProtection:KeyRingPath is configured on a non-Windows host without DataProtection:CertificatePath. " +
            "Configure an X.509 PKCS#12 certificate (DataProtection__CertificatePath) or verify LUKS full-disk encryption to protect key-ring XML files at rest.");
    }
}
