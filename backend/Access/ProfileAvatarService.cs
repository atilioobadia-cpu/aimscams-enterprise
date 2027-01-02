using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Security;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record AvatarUploadOutcome(
    bool Ok,
    string? Error = null,
    int StatusCode = StatusCodes.Status200OK,
    string? AvatarUrl = null);

public sealed record AvatarData(
    byte[] Bytes,
    string ContentType,
    DateTimeOffset UpdatedAtUtc);

public sealed class ProfileAvatarService(
    EnterpriseDbContext db,
    TimeProvider clock)
{
    public const long MaxAvatarSizeBytes = 2L * 1024 * 1024; // 2 MB

    private static readonly byte[] PngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];

    public static string? DetectSafeImageContentType(byte[] bytes)
    {
        if (bytes.Length >= 8 && bytes.AsSpan(0, 8).SequenceEqual(PngSignature))
        {
            return "image/png";
        }

        if (bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
        {
            return "image/jpeg";
        }

        if (bytes.Length >= 12 &&
            bytes[0] == (byte)'R' && bytes[1] == (byte)'I' && bytes[2] == (byte)'F' && bytes[3] == (byte)'F' &&
            bytes[8] == (byte)'W' && bytes[9] == (byte)'E' && bytes[10] == (byte)'B' && bytes[11] == (byte)'P')
        {
            return "image/webp";
        }

        return null;
    }

    public async Task<AvatarUploadOutcome> UploadAsync(
        Guid targetUserId,
        Guid institutionId,
        Guid actorUserId,
        IFormFile? file,
        string urlBase,
        CancellationToken cancellationToken)
    {
        if (file is null || file.Length == 0)
        {
            return new AvatarUploadOutcome(false, "Please select an image file to upload.", StatusCodes.Status400BadRequest);
        }

        if (string.Equals(file.ContentType, "image/svg+xml", StringComparison.OrdinalIgnoreCase) ||
            file.FileName.EndsWith(".svg", StringComparison.OrdinalIgnoreCase) ||
            file.FileName.EndsWith(".svgz", StringComparison.OrdinalIgnoreCase))
        {
            return new AvatarUploadOutcome(false, "SVG images are not allowed. Upload a PNG, JPEG, or WebP photo.", StatusCodes.Status400BadRequest);
        }

        var (bytes, error, statusCode) = await UploadSecurityValidator.ReadBoundedFormFileAsync(
            file, MaxAvatarSizeBytes, cancellationToken);
        if (bytes is null)
        {
            return new AvatarUploadOutcome(false, error ?? "Could not read image file.", statusCode);
        }

        var contentType = DetectSafeImageContentType(bytes);
        if (contentType is null)
        {
            return new AvatarUploadOutcome(
                false,
                "Unsupported or invalid image format. Upload a valid PNG, JPEG, or WebP photo (max 2 MB).",
                StatusCodes.Status400BadRequest);
        }

        var now = clock.GetUtcNow();
        var existing = await db.StaffUserAvatars
            .SingleOrDefaultAsync(a => a.UserId == targetUserId, cancellationToken);
        if (existing is null)
        {
            db.StaffUserAvatars.Add(new StaffUserAvatar
            {
                UserId = targetUserId,
                InstitutionId = institutionId,
                ContentType = contentType,
                ImageBytes = bytes,
                UpdatedAtUtc = now
            });
        }
        else
        {
            existing.InstitutionId = institutionId;
            existing.ContentType = contentType;
            existing.ImageBytes = bytes;
            existing.UpdatedAtUtc = now;
        }

        db.AuditEvents.Add(AuditEvent.Record(
            institutionId,
            actorUserId,
            "profile-avatar-updated",
            "success",
            "staff-profile",
            now,
            entityType: "StaffUser",
            entityId: targetUserId.ToString()));

        await db.SaveChangesAsync(cancellationToken);
        var url = $"{urlBase}?v={now.ToUnixTimeMilliseconds()}";
        return new AvatarUploadOutcome(true, AvatarUrl: url);
    }

    public async Task<bool> DeleteAsync(
        Guid targetUserId,
        Guid institutionId,
        Guid actorUserId,
        CancellationToken cancellationToken)
    {
        var existing = await db.StaffUserAvatars
            .SingleOrDefaultAsync(
                a => a.UserId == targetUserId && a.InstitutionId == institutionId,
                cancellationToken);
        if (existing is null)
        {
            return false;
        }

        var now = clock.GetUtcNow();
        db.StaffUserAvatars.Remove(existing);
        db.AuditEvents.Add(AuditEvent.Record(
            institutionId,
            actorUserId,
            "profile-avatar-removed",
            "success",
            "staff-profile",
            now,
            entityType: "StaffUser",
            entityId: targetUserId.ToString()));
        await db.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<AvatarData?> GetAsync(
        Guid targetUserId,
        Guid institutionId,
        CancellationToken cancellationToken)
    {
        var avatar = await db.StaffUserAvatars
            .AsNoTracking()
            .Where(a => a.UserId == targetUserId && a.InstitutionId == institutionId)
            .Select(a => new AvatarData(a.ImageBytes, a.ContentType, a.UpdatedAtUtc))
            .SingleOrDefaultAsync(cancellationToken);
        return avatar;
    }

    public Task<DateTimeOffset?> GetUpdatedAtAsync(
        Guid targetUserId,
        CancellationToken cancellationToken) =>
        db.StaffUserAvatars
            .AsNoTracking()
            .Where(a => a.UserId == targetUserId)
            .Select(a => (DateTimeOffset?)a.UpdatedAtUtc)
            .FirstOrDefaultAsync(cancellationToken);
}
