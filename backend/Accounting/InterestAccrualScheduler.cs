using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace Aimscams.Enterprise.Api.Accounting;

/// <summary>
/// Configuration for the automated interest accrual scheduler. The scheduler is
/// disabled unless <see cref="Enabled"/> is explicitly true and every required
/// value validates. Nothing is enabled by default.
/// </summary>
public sealed class InterestAccrualSchedulerOptions
{
    public bool Enabled { get; set; }
    public string TimeZoneId { get; set; } = "Africa/Dar_es_Salaam";
    /// <summary>Local time of day in 24-hour HH:mm form.</summary>
    public string RunAtLocalTime { get; set; } = "23:30";
    public int MaxRetries { get; set; } = 3;
    public int RetryDelaySeconds { get; set; } = 60;
    /// <summary>Run a catch-up pass on start when the scheduled time passed while the host was down.</summary>
    public bool RunOnStartupIfMissed { get; set; } = true;
}

public static class InterestAccrualScheduler
{
    /// <summary>Returns null when the configuration is valid, otherwise a message safe to log.</summary>
    public static string? Validate(InterestAccrualSchedulerOptions options)
    {
        if (!options.Enabled) return null;
        if (string.IsNullOrWhiteSpace(options.TimeZoneId))
            return "InterestAccrual:TimeZoneId is required when the scheduler is enabled.";
        if (!TimeOnly.TryParseExact(options.RunAtLocalTime, "HH:mm", out _))
            return "InterestAccrual:RunAtLocalTime must be a 24-hour HH:mm value when the scheduler is enabled.";
        try
        {
            _ = TimeZoneInfo.FindSystemTimeZoneById(options.TimeZoneId);
        }
        catch (TimeZoneNotFoundException)
        {
            return $"InterestAccrual:TimeZoneId '{options.TimeZoneId}' is not known to this host.";
        }
        catch (InvalidTimeZoneException)
        {
            return $"InterestAccrual:TimeZoneId '{options.TimeZoneId}' is invalid on this host.";
        }
        if (options.MaxRetries is < 0 or > 10)
            return "InterestAccrual:MaxRetries must be between 0 and 10.";
        if (options.RetryDelaySeconds is < 0 or > 3600)
            return "InterestAccrual:RetryDelaySeconds must be between 0 and 3600.";
        return null;
    }

    /// <summary>
    /// Computes the next UTC instant at which the scheduler should run. Exposed so
    /// the scheduling arithmetic can be verified without waiting.
    /// </summary>
    public static DateTimeOffset NextRunUtc(
        DateTimeOffset nowUtc, InterestAccrualSchedulerOptions options)
    {
        var zone = TimeZoneInfo.FindSystemTimeZoneById(options.TimeZoneId);
        var nowLocal = TimeZoneInfo.ConvertTime(nowUtc, zone);
        var runAt = TimeOnly.ParseExact(options.RunAtLocalTime, "HH:mm");
        var candidate = nowLocal.Date.Add(runAt.ToTimeSpan());
        if (candidate <= nowLocal.DateTime) candidate = candidate.AddDays(1);

        var unspecified = DateTime.SpecifyKind(candidate, DateTimeKind.Unspecified);
        // Tanzania has no daylight saving time, but a misconfigured zone may. For
        // a skipped local time, run at the next valid local instant instead.
        while (zone.IsInvalidTime(unspecified)) unspecified = unspecified.AddMinutes(30);
        var offset = zone.GetUtcOffset(unspecified);
        return new DateTimeOffset(unspecified, offset).ToUniversalTime();
    }

    public static TimeSpan TimeUntilNextRun(
        DateTimeOffset nowUtc, InterestAccrualSchedulerOptions options, out DateTimeOffset nextUtc)
    {
        nextUtc = NextRunUtc(nowUtc, options);
        var delay = nextUtc - nowUtc;
        return delay < TimeSpan.Zero ? TimeSpan.Zero : delay;
    }
}

/// <summary>
/// Runs automated accrual for every institution that has enabled and validated
/// posting configuration. A PostgreSQL advisory lock serialises scheduled runs
/// per institution so a restart or a second host cannot double-post, and each
/// loan posting is itself idempotent by source reference.
/// </summary>
public sealed class InterestAccrualSchedulerHostedService(
    IServiceScopeFactory scopeFactory,
    IConfiguration configuration,
    TimeProvider clock,
    ILogger<InterestAccrualSchedulerHostedService> logger) : BackgroundService
{
    private readonly InterestAccrualSchedulerOptions options = ReadOptions(configuration);

    public static InterestAccrualSchedulerOptions ReadOptions(IConfiguration configuration)
    {
        var section = configuration.GetSection("InterestAccrual");
        return new InterestAccrualSchedulerOptions
        {
            Enabled = section.GetValue("Enabled", false),
            TimeZoneId = section.GetValue("TimeZoneId", "Africa/Dar_es_Salaam") ?? "Africa/Dar_es_Salaam",
            RunAtLocalTime = section.GetValue("RunAtLocalTime", "23:30") ?? "23:30",
            MaxRetries = section.GetValue("MaxRetries", 3),
            RetryDelaySeconds = section.GetValue("RetryDelaySeconds", 60),
            RunOnStartupIfMissed = section.GetValue("RunOnStartupIfMissed", true)
        };
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var validationError = InterestAccrualScheduler.Validate(options);
        if (validationError is not null)
        {
            logger.LogError(
                "Automated interest accrual scheduler configuration is invalid and no run will start: {Error}",
                validationError);
            return;
        }
        if (!options.Enabled)
        {
            logger.LogInformation(
                "Automated interest accrual scheduler is disabled by configuration; no run will start.");
            return;
        }

        if (options.RunOnStartupIfMissed)
        {
            try
            {
                await CatchUpIfMissedAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                return;
            }
            catch (Exception exception)
            {
                logger.LogError(exception, "Automated interest accrual catch-up after restart failed.");
            }
        }

        while (!stoppingToken.IsCancellationRequested)
        {
            var delay = InterestAccrualScheduler.TimeUntilNextRun(clock.GetUtcNow(), options, out var nextUtc);
            logger.LogInformation(
                "Next automated interest accrual run is scheduled for {NextRunUtc:o} (in {Delay}).",
                nextUtc, delay);
            try
            {
                await Task.Delay(delay, clock, stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }

            try
            {
                await RunOnceAsync(stoppingToken);
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception exception)
            {
                logger.LogError(exception, "Automated interest accrual scheduled run failed.");
            }
        }
    }

    /// <summary>One scheduled pass across all configured institutions. Public for verification.</summary>
    public async Task RunOnceAsync(CancellationToken cancellationToken)
    {
        var zone = TimeZoneInfo.FindSystemTimeZoneById(options.TimeZoneId);
        var asOfDate = DateOnly.FromDateTime(TimeZoneInfo.ConvertTime(clock.GetUtcNow(), zone).DateTime);

        List<Guid> institutionIds;
        using (var discoveryScope = scopeFactory.CreateScope())
        {
            var db = discoveryScope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
            institutionIds = await db.AccrualPostingSettings.AsNoTracking()
                .Where(settings => settings.Enabled)
                .OrderBy(settings => settings.InstitutionId)
                .Select(settings => settings.InstitutionId)
                .ToListAsync(cancellationToken);
        }

        if (institutionIds.Count == 0)
        {
            logger.LogWarning(
                "Automated interest accrual scheduler found no institution with enabled posting configuration; nothing was accrued.");
            return;
        }

        foreach (var institutionId in institutionIds)
        {
            await RunForInstitutionAsync(institutionId, asOfDate, cancellationToken);
        }
    }

    private async Task RunForInstitutionAsync(
        Guid institutionId, DateOnly asOfDate, CancellationToken cancellationToken)
    {
        await using var lockHandle = await ScheduledRunLock.TryAcquireAsync(
            scopeFactory, institutionId, cancellationToken);
        if (lockHandle is null)
        {
            logger.LogWarning(
                "Automated interest accrual for institution {InstitutionId} was skipped because another scheduled run holds the lock.",
                institutionId);
            return;
        }

        var attempts = 0;
        while (true)
        {
            attempts++;
            try
            {
                using var runScope = scopeFactory.CreateScope();
                var service = runScope.ServiceProvider.GetRequiredService<AutomatedInterestAccrualService>();
                var result = await service.RunAsync(
                    institutionId, asOfDate, null, "Scheduled", cancellationToken);

                if (result.Status is "Failed")
                    throw new InvalidOperationException(result.Error ?? "The accrual run failed.");

                if (result.Status is "BlockedConfiguration")
                {
                    logger.LogError(
                        "Automated interest accrual for institution {InstitutionId} was blocked configuration: {Error}",
                        institutionId, result.Error);
                    return;
                }

                if (result.Status is "CompletedWithErrors")
                {
                    logger.LogError(
                        "Automated interest accrual for institution {InstitutionId} completed with {Failed} loan failures; run {RunId}. Manual review is required.",
                        institutionId, result.LoansFailed, result.RunId);
                }
                else
                {
                    logger.LogInformation(
                        "Automated interest accrual for institution {InstitutionId} completed: {Accrued} loans, {Amount} minor units, run {RunId}.",
                        institutionId, result.LoansAccrued, result.AccruedMinorUnits, result.RunId);
                }
                return;
            }
            catch (OperationCanceledException) when (cancellationToken.IsCancellationRequested)
            {
                throw;
            }
            catch (Exception exception)
            {
                if (attempts > options.MaxRetries)
                {
                    logger.LogError(
                        exception,
                        "Automated interest accrual for institution {InstitutionId} failed after {Attempts} attempts; an operator must review the run history.",
                        institutionId, attempts);
                    return;
                }
                logger.LogWarning(
                    exception,
                    "Automated interest accrual for institution {InstitutionId} failed on attempt {Attempt} of {MaxAttempts}; retrying.",
                    institutionId, attempts, options.MaxRetries + 1);
                await Task.Delay(TimeSpan.FromSeconds(options.RetryDelaySeconds), clock, cancellationToken);
            }
        }
    }

    private async Task CatchUpIfMissedAsync(CancellationToken cancellationToken)
    {
        var zone = TimeZoneInfo.FindSystemTimeZoneById(options.TimeZoneId);
        var nowLocal = TimeZoneInfo.ConvertTime(clock.GetUtcNow(), zone);
        var today = DateOnly.FromDateTime(nowLocal.DateTime);
        var scheduledTodayLocal = nowLocal.Date.Add(TimeOnly.ParseExact(options.RunAtLocalTime, "HH:mm").ToTimeSpan());
        if (nowLocal.DateTime < scheduledTodayLocal) return;

        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var institutionIds = await db.AccrualPostingSettings.AsNoTracking()
            .Where(settings => settings.Enabled)
            .Select(settings => settings.InstitutionId)
            .ToListAsync(cancellationToken);
        if (institutionIds.Count == 0) return;

        var completedToday = await db.InterestAccrualJobRuns.AsNoTracking()
            .Where(run => run.TriggerSource == "Scheduled" && run.AsOfDate == today &&
                (run.Status == "Completed" || run.Status == "CompletedWithErrors" || run.Status == "BlockedConfiguration"))
            .Select(run => run.InstitutionId)
            .Distinct()
            .ToListAsync(cancellationToken);
        var missing = institutionIds.Except(completedToday).ToList();
        if (missing.Count == 0) return;

        logger.LogWarning(
            "Automated interest accrual catch-up is running for {Count} institution(s) that missed today's scheduled pass.",
            missing.Count);
        foreach (var institutionId in missing)
        {
            await RunForInstitutionAsync(institutionId, today, cancellationToken);
        }
    }
}

/// <summary>
/// Holds a PostgreSQL session advisory lock for the lifetime of a scheduled run.
/// On non-PostgreSQL providers (unit tests) the lock is a no-op, because those
/// providers cannot run concurrent writers anyway.
/// </summary>
public sealed class ScheduledRunLock : IAsyncDisposable
{
    private readonly IServiceScope? scope;
    private readonly EnterpriseDbContext? db;
    private readonly NpgsqlConnection? connection;
    private readonly string key;
    private readonly bool isPostgres;

    private ScheduledRunLock(IServiceScope? scope, EnterpriseDbContext? db, NpgsqlConnection? connection, string key, bool isPostgres)
    {
        this.scope = scope;
        this.db = db;
        this.connection = connection;
        this.key = key;
        this.isPostgres = isPostgres;
    }

    public static async Task<ScheduledRunLock?> TryAcquireAsync(
        IServiceScopeFactory scopeFactory, Guid institutionId, CancellationToken cancellationToken)
    {
        var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<EnterpriseDbContext>();
        var key = $"interest-accrual:{institutionId:N}";

        if (!db.Database.IsRelational() ||
            !string.Equals(db.Database.ProviderName, "Npgsql.EntityFrameworkCore.PostgreSQL", StringComparison.Ordinal))
        {
            return new ScheduledRunLock(scope, db, null, key, false);
        }

        var baseConnectionString = db.Database.GetConnectionString()
            ?? throw new InvalidOperationException("The accrual database connection string is unavailable.");
        var builder = new NpgsqlConnectionStringBuilder(baseConnectionString) { Pooling = false };
        var connection = new NpgsqlConnection(builder.ConnectionString);
        await connection.OpenAsync(cancellationToken);
        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT pg_try_advisory_lock(hashtextextended(@key, 0))";
        command.Parameters.Add(new NpgsqlParameter("key", key));
        var acquired = await command.ExecuteScalarAsync(cancellationToken) is true;
        if (!acquired)
        {
            await connection.DisposeAsync();
            scope.Dispose();
            return null;
        }
        return new ScheduledRunLock(scope, db, connection, key, true);
    }

    public async ValueTask DisposeAsync()
    {
        try
        {
            if (isPostgres && connection is not null && connection.State == System.Data.ConnectionState.Open)
            {
                await using var command = connection.CreateCommand();
                command.CommandText = "SELECT pg_advisory_unlock(hashtextextended(@key, 0))";
                command.Parameters.Add(new NpgsqlParameter("key", key));
                await command.ExecuteScalarAsync();
            }
        }
        catch (Exception)
        {
            // The connection closes on dispose, which releases the session lock.
        }
        finally
        {
            if (connection is not null) await connection.DisposeAsync();
            if (db is not null) await db.DisposeAsync();
            scope?.Dispose();
        }
    }
}
