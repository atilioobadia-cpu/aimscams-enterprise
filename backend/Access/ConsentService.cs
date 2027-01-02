using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed class ConsentService(EnterpriseDbContext db, TimeProvider clock)
{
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
        var now = clock.GetUtcNow();
        var record = new ConsentRecord
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            InstitutionId = institutionId,
            ConsentType = consentType.Trim().ToLowerInvariant(),
            Granted = true,
            ConsentVersion = version,
            GrantedAt = now,
            IpAddress = ipAddress,
            UserAgent = userAgent
        };
        db.ConsentRecords.Add(record);
        await db.SaveChangesAsync(cancellationToken);
        return record;
    }

    public async Task<bool> RevokeAsync(Guid userId, Guid consentId, CancellationToken cancellationToken)
    {
        var record = await db.ConsentRecords
            .SingleOrDefaultAsync(c => c.Id == consentId && c.UserId == userId, cancellationToken);
        if (record is null || !record.Granted || record.RevokedAt is not null)
            return false;

        record.Granted = false;
        record.RevokedAt = clock.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<bool> HasConsentAsync(Guid userId, string consentType, CancellationToken cancellationToken)
    {
        return await db.ConsentRecords.AsNoTracking()
            .AnyAsync(c => c.UserId == userId && c.ConsentType == consentType.Trim().ToLowerInvariant() && c.Granted && c.RevokedAt == null, cancellationToken);
    }
}