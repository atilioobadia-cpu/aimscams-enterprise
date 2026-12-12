using System.Diagnostics;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Backup;

public sealed class BackupService(EnterpriseDbContext db, TimeProvider clock, IConfiguration configuration)
{
    public async Task<BackupExecutionRecord> RunAsync(Guid? userId, string triggerSource, CancellationToken cancellationToken)
    {
        var record = new BackupExecutionRecord
        {
            Id = Guid.NewGuid(),
            StartedAt = clock.GetUtcNow(),
            DatabaseName = configuration.GetValue("Backup:Database", "aimscams_enterprise_dev") ?? "aimscams_enterprise_dev",
            TriggeredByUserId = userId,
            TriggerSource = triggerSource
        };
        db.Set<BackupExecutionRecord>().Add(record);
        await db.SaveChangesAsync(cancellationToken);

        try
        {
            var pgDump = configuration.GetValue("Backup:PgDumpPath", @"C:\Program Files\PostgreSQL\17\bin\pg_dump.exe");
            var backupDir = configuration.GetValue("Backup:Directory",
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "AIMSCAMS-Enterprise", "backups"));
            Directory.CreateDirectory(backupDir);

            var host = configuration.GetValue("Backup:Host", "127.0.0.1");
            var port = configuration.GetValue("Backup:Port", 55440);
            var user = configuration.GetValue("Backup:Username", "enterprise_admin");
            var password = configuration.GetValue("Backup:Password", "");

            var timestamp = clock.GetUtcNow().ToString("yyyyMMdd_HHmmss");
            var filePath = Path.Combine(backupDir, $"{record.DatabaseName}_{timestamp}.dump");
            record.FilePath = filePath;

            var psi = new ProcessStartInfo(pgDump!,
                $"-h {host} -p {port} -U {user} -d {record.DatabaseName} -Fc -f \"{filePath}\"")
            {
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };
            psi.Environment["PGPASSWORD"] = password;

            using var process = Process.Start(psi)!;
            var stderr = await process.StandardError.ReadToEndAsync(cancellationToken);
            await process.WaitForExitAsync(cancellationToken);

            if (process.ExitCode != 0)
                throw new InvalidOperationException($"pg_dump exited with code {process.ExitCode}: {stderr}");

            // Verify read-back.
            var pgRestore = configuration.GetValue("Backup:PgRestorePath", @"C:\Program Files\PostgreSQL\17\bin\pg_restore.exe");
            var verifyPsi = new ProcessStartInfo(pgRestore!, $"-l \"{filePath}\"")
            {
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };
            using var verifyProcess = Process.Start(verifyPsi)!;
            await verifyProcess.WaitForExitAsync(cancellationToken);
            if (verifyProcess.ExitCode != 0)
                throw new InvalidOperationException("pg_restore --list rejected the dump.");

            var fileInfo = new FileInfo(filePath);
            record.FileSizeBytes = fileInfo.Length;

            using var sha = System.Security.Cryptography.SHA256.Create();
            using var stream = File.OpenRead(filePath);
            var hash = await sha.ComputeHashAsync(stream, cancellationToken);
            record.Sha256 = Convert.ToHexString(hash);

            record.Status = "Succeeded";
            record.CompletedAt = clock.GetUtcNow();
        }
        catch (Exception ex)
        {
            record.Status = "Failed";
            record.Error = ex.Message;
            record.CompletedAt = clock.GetUtcNow();
        }

        await db.SaveChangesAsync(cancellationToken);
        return record;
    }

    public async Task<IReadOnlyList<BackupExecutionRecord>> GetHistoryAsync(CancellationToken cancellationToken)
    {
        return await db.Set<BackupExecutionRecord>()
            .AsNoTracking()
            .OrderByDescending(r => r.StartedAt)
            .Take(50)
            .ToListAsync(cancellationToken);
    }
}
