using Aimscams.Enterprise.Api.Auditing;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed class ConsentService(EnterpriseDbContext db, TimeProvider clock)
{
    public static readonly IReadOnlySet<string> AllowedConsentTypes = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "data-processing",
        "marketing",
        "third-party-sharing",
        "cookies-essential",
        "cookies-analytics",
    };

    public async Task<IReadOnlyList<ConsentRecord>> GetConsentsAsync(Guid userId, CancellationToken cancellationToken)
    {
        return await db.ConsentRecords.AsNoTracking()
            .Where(c => c.UserId == userId)
            .OrderByDescending(c => c.GrantedAt)
            .ToListAsync(cancellationToken);
    }

    public async Task<ConsentRecord> GrantAsync(
        Guid userId, Guid institutionId, string consentType, string version,
        string? ipAddress, string? userAgent, CancellationToken cancellationToken)
    {
        var normalizedType = (consentType ?? "").Trim().ToLowerInvariant();
        if (!AllowedConsentTypes.Contains(normalizedType))
            throw new ArgumentException($"Unsupported consent type '{consentType}'.");

        var normalizedVersion = string.IsNullOrWhiteSpace(version) ? "1.0" : version.Trim();
        if (normalizedVersion.Length > 32)
            normalizedVersion = normalizedVersion[..32];

        var safeIp = string.IsNullOrWhiteSpace(ipAddress) ? null : ipAddress.Trim();
        if (safeIp is { Length: > 64 }) safeIp = safeIp[..64];

        var safeAgent = string.IsNullOrWhiteSpace(userAgent) ? null : userAgent.Trim();
        if (safeAgent is { Length: > 256 }) safeAgent = safeAgent[..256];

        var now = clock.GetUtcNow();
        var record = new ConsentRecord
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            InstitutionId = institutionId,
            ConsentType = normalizedType,
            Granted = true,
            ConsentVersion = normalizedVersion,
            GrantedAt = now,
            IpAddress = safeIp,
            UserAgent = safeAgent
        };
        db.ConsentRecords.Add(record);
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId, userId, "consent-granted", "success", "consent-service", now,
            "ConsentRecord", record.Id.ToString(), $"{normalizedType}:v{normalizedVersion}"));
        await db.SaveChangesAsync(cancellationToken);
        return record;
    }

    public async Task<bool> RevokeAsync(Guid userId, Guid consentId, CancellationToken cancellationToken)
    {
        var record = await db.ConsentRecords
            .SingleOrDefaultAsync(c => c.Id == consentId && c.UserId == userId, cancellationToken);
        if (record is null || !record.Granted || record.RevokedAt is not null)
            return false;

        var now = clock.GetUtcNow();
        record.Granted = false;
        record.RevokedAt = now;
        db.AuditEvents.Add(AuditEvent.Record(
            record.InstitutionId, userId, "consent-revoked", "success", "consent-service", now,
            "ConsentRecord", record.Id.ToString(), $"{record.ConsentType}:v{record.ConsentVersion}"));
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<bool> HasConsentAsync(Guid userId, string consentType, CancellationToken cancellationToken)
    {
        return await db.ConsentRecords.AsNoTracking()
            .AnyAsync(c => c.UserId == userId && c.ConsentType == consentType.Trim().ToLowerInvariant() && c.Granted && c.RevokedAt == null, cancellationToken);
    }
}