using System.Security.Cryptography;
using System.Security.Cryptography.X509Certificates;
using Aimscams.Enterprise.Api.Access;
using Aimscams.Enterprise.Api.Security;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Metadata;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting.Internal;

namespace Aimscams.Enterprise.Api.Tests;

public sealed class Wave7DeploymentAndDbHardeningTests
{
    private static string RepoRoot()
    {
        var dir = new DirectoryInfo(AppContext.BaseDirectory);
        while (dir is not null && !File.Exists(Path.Combine(dir.FullName, "deploy", "linux", "deploy.sh")))
            dir = dir.Parent;
        return dir?.FullName ?? throw new DirectoryNotFoundException("Could not locate repository root.");
    }

    // -------------------------------------------------------------------------
    // SEC-22: Cross-Platform DataProtection X.509 Certificate Encryption
    // -------------------------------------------------------------------------

    [Fact]
    public void SEC22_DataProtection_encrypts_keys_with_x509_certificate_and_roundtrips()
    {
        var tempDir = Path.Combine(Path.GetTempPath(), $"aimscams-dp-{Guid.NewGuid():N}");
        Directory.CreateDirectory(tempDir);
        try
        {
            var keyRingDir = Path.Combine(tempDir, "keys");
            var certPath = Path.Combine(tempDir, "dp.pfx");
            const string certPassword = "ephemeral-test-password";

            using (var rsa = RSA.Create(2048))
            {
                var req = new CertificateRequest("CN=AIMSCAMS-Wave7-Test", rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
                using var selfSigned = req.CreateSelfSigned(DateTimeOffset.UtcNow.AddDays(-1), DateTimeOffset.UtcNow.AddDays(30));
                File.WriteAllBytes(certPath, selfSigned.Export(X509ContentType.Pfx, certPassword));
            }

            var services = new ServiceCollection();
            var config = new ConfigurationBuilder()
                .AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["DataProtection:KeyRingPath"] = keyRingDir,
                    ["DataProtection:CertificatePath"] = certPath,
                    ["DataProtection:CertificatePassword"] = certPassword,
                })
                .Build();
            var env = new HostingEnvironment { EnvironmentName = "Production" };

            DataProtectionConfiguration.Configure(services, config, env);
            using var provider = services.BuildServiceProvider();
            var dp = provider.GetRequiredService<IDataProtectionProvider>();
            var protector = dp.CreateProtector("Wave7Test");

            var protectedValue = protector.Protect("sensitive-provider-secret");
            Assert.NotEqual("sensitive-provider-secret", protectedValue);
            Assert.Equal("sensitive-provider-secret", protector.Unprotect(protectedValue));

            var keyFiles = Directory.GetFiles(keyRingDir, "key-*.xml");
            Assert.NotEmpty(keyFiles);
            var xml = File.ReadAllText(keyFiles[0]);
            Assert.Contains("encryptedKey", xml, StringComparison.OrdinalIgnoreCase);
            Assert.Contains("decryptor", xml, StringComparison.OrdinalIgnoreCase);
        }
        finally
        {
            if (Directory.Exists(tempDir))
                Directory.Delete(tempDir, recursive: true);
        }
    }

    [Fact]
    public void SEC22_DataProtection_throws_when_configured_certificate_missing()
    {
        var services = new ServiceCollection();
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["DataProtection:CertificatePath"] = Path.Combine(Path.GetTempPath(), $"missing-{Guid.NewGuid():N}.pfx"),
            })
            .Build();
        var env = new HostingEnvironment { EnvironmentName = "Production" };

        Assert.Throws<FileNotFoundException>(() => DataProtectionConfiguration.Configure(services, config, env));
    }

    // -------------------------------------------------------------------------
    // SEC-25: Duplicate CK_StaffUser_Institution Constraint Removed
    // -------------------------------------------------------------------------

    [Fact]
    public void SEC25_StaffUser_keeps_original_institution_check_and_drops_duplicate()
    {
        var options = new DbContextOptionsBuilder<EnterpriseDbContext>()
            .UseInMemoryDatabase($"wave7-{Guid.NewGuid():N}")
            .Options;
        using var db = new EnterpriseDbContext(options);

        var designTimeModel = db.GetService<IDesignTimeModel>().Model;
        var entity = designTimeModel.FindEntityType(typeof(StaffUser))!;
        var names = entity.GetCheckConstraints().Select(c => c.Name).ToList();
        Assert.Contains("CK_StaffUser_InstitutionId", names);
        Assert.DoesNotContain("CK_StaffUser_Institution", names);
    }

    // -------------------------------------------------------------------------
    // SEC-23 & SEC-24: Deployment Backup Encryption & Role Privilege Audits
    // -------------------------------------------------------------------------

    [Fact]
    public void SEC23_SEC24_Deployment_scripts_encrypt_pre_migration_backups_and_audit_roles()
    {
        var root = RepoRoot();
        var deploySh = File.ReadAllText(Path.Combine(root, "deploy", "linux", "deploy.sh"));
        var backupSh = File.ReadAllText(Path.Combine(root, "deploy", "linux", "backup.sh"));
        var setupSh = File.ReadAllText(Path.Combine(root, "deploy", "linux", "setup.sh"));

        Assert.Contains("Backup__EncryptionPassphrase", deploySh);
        Assert.Contains("--cipher-algo AES256", deploySh);
        Assert.Contains("AIMSCAMS_REQUIRE_ENCRYPTED_BACKUP", deploySh);
        Assert.Contains("UNENCRYPTED", deploySh);

        Assert.Contains("AIMSCAMS_REQUIRE_ENCRYPTED_BACKUP", backupSh);
        Assert.Contains("UNENCRYPTED", backupSh);

        Assert.Contains("rolsuper OR rolcreatedb OR rolcreaterole OR rolbypassrls", setupSh);
        Assert.Contains("pg_has_role('aimscams_app', 'aimscams_migrator', 'MEMBER')", setupSh);
        Assert.Contains("pg_has_role('aimscams_app', 'aimscams_bootstrap_operator', 'MEMBER')", setupSh);
        Assert.Contains("rolcanlogin", setupSh);
    }
}
