using Aimscams.Enterprise.Api.Accounting;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Monitoring;

public sealed record OperationalStatus(
    bool DatabaseReachable,
    long DatabaseLatencyMs,
    int RecentAccrualFailures,
    int RecentAccrualBlocked,
    bool BackupStale,
    string? BackupStatusMessage,
    DateTimeOffset CheckedAtUtc);

public sealed class OperationalMonitoringService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<OperationalStatus> GetStatusAsync(CancellationToken cancellationToken)
    {
        var checkedAt = clock.GetUtcNow();
        bool dbReachable = false;
        long latencyMs = -1;
        try
        {
            var sw = System.Diagnostics.Stopwatch.StartNew();
            dbReachable = await db.Database.CanConnectAsync(cancellationToken);
            sw.Stop();
            if (dbReachable) latencyMs = sw.ElapsedMilliseconds;
        }
        catch
        {
            dbReachable = false;
        }

        int accrualFailures = 0;
        int accrualBlocked = 0;
        try
        {
            var since = checkedAt.AddDays(-1);
            var runs = await db.InterestAccrualJobRuns.AsNoTracking()
                .Where(r => r.StartedAt >= since)
                .ToListAsync(cancellationToken);
            accrualFailures = runs.Count(r => r.Status is "Failed" or "CompletedWithErrors");
            accrualBlocked = runs.Count(r => r.Status == "BlockedConfiguration");
        }
        catch
        {
            // Table may not exist in all environments; ignore.
        }

        // Backup freshness: check the local backup log if present.
        bool backupStale = false;
        string? backupMessage = null;
        try
        {
            var logPath = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "AIMSCAMS-Enterprise", "backup.log");
            if (File.Exists(logPath))
            {
                var lines = await File.ReadAllLinesAsync(logPath, cancellationToken);
                var last = lines.LastOrDefault(l => l.Contains("[INFO]") || l.Contains("[ERROR]"));
                if (last is not null && last.Contains("[ERROR]"))
                {
                    backupStale = true;
                    backupMessage = "Last backup log entry indicates an error.";
                }
                else
                {
                    backupMessage = "Backup log present.";
                }
            }
            else
            {
                backupMessage = "No backup log found (backups may not be configured on this host).";
            }
        }
        catch (Exception ex)
        {
            backupMessage = $"Could not read backup log: {ex.Message}";
        }

        return new OperationalStatus(
            dbReachable, latencyMs, accrualFailures, accrualBlocked,
            backupStale, backupMessage, checkedAt);
    }
}
