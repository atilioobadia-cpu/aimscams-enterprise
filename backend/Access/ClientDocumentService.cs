using Aimscams.Enterprise.Api.Auditing;
using Microsoft.EntityFrameworkCore;

namespace Aimscams.Enterprise.Api.Access;

public sealed record UploadClientDocumentRequest(
    string DocumentType,
    string FileName,
    string ContentBase64,
    string? ContentType = null,
    string? Notes = null);

public sealed record VerifyClientDocumentRequest(
    bool Approved,
    string? Notes = null);

public sealed record AddClientNextOfKinRequest(
    string FullName,
    string Relationship,
    string? Phone,
    string? NationalId,
    string? Address,
    decimal AllocationPercent);

public sealed record ClientProfileDepthResult(
    bool Success,
    string? Error,
    int StatusCode,
    object? Data = null)
{
    public static ClientProfileDepthResult Ok(object? data = null, int statusCode = 200) =>
        new(true, null, statusCode, data);
    public static ClientProfileDepthResult Fail(string error, int statusCode = 400) =>
        new(false, error, statusCode);
}

public sealed class ClientDocumentService(EnterpriseDbContext db, TimeProvider clock)
{
    public async Task<(IReadOnlyList<ClientDocumentVersion>? Rows, string? Error, int StatusCode)> ListDocumentsAsync(
        BranchScope scope, Guid clientId, CancellationToken cancellationToken)
    {
        var client = await db.Clients.AsNoTracking()
            .SingleOrDefaultAsync(c => c.Id == clientId && c.InstitutionId == scope.InstitutionId, cancellationToken);
        if (client is null) return (null, "Client not found.", 404);
        if (client.BranchId is { } b && !scope.Allows(b))
            return (null, "Client is outside your granted branch scope.", 403);

        var rows = await db.ClientDocumentVersions.AsNoTracking()
            .Where(d => d.InstitutionId == scope.InstitutionId && d.ClientId == clientId)
            .OrderBy(d => d.DocumentType)
            .ThenByDescending(d => d.VersionNumber)
            .ToListAsync(cancellationToken);
        return (rows, null, 200);
    }

    public async Task<ClientProfileDepthResult> UploadDocumentVersionAsync(
        BranchScope scope, Guid clientId, UploadClientDocumentRequest input, CancellationToken cancellationToken)
    {
        var client = await db.Clients.AsNoTracking()
            .SingleOrDefaultAsync(c => c.Id == clientId && c.InstitutionId == scope.InstitutionId, cancellationToken);
        if (client is null) return ClientProfileDepthResult.Fail("Client not found.", 404);
        if (client.BranchId is { } b && !scope.Allows(b))
            return ClientProfileDepthResult.Fail("Client is outside your granted branch scope.", 403);

        if (string.IsNullOrWhiteSpace(input.DocumentType) || string.IsNullOrWhiteSpace(input.FileName))
            return ClientProfileDepthResult.Fail("DocumentType and FileName are required.");

        // Sanitize file name: strip path components and validate against safe characters
        var sanitizedFileName = Path.GetFileName(input.FileName.Trim());
        if (string.IsNullOrWhiteSpace(sanitizedFileName) || sanitizedFileName.IndexOfAny(Path.GetInvalidFileNameChars()) >= 0)
            return ClientProfileDepthResult.Fail("FileName contains invalid characters.");

        byte[] bytes;
        try
        {
            bytes = Convert.FromBase64String(input.ContentBase64 ?? "");
        }
        catch (FormatException)
        {
            return ClientProfileDepthResult.Fail("ContentBase64 is not valid base64.");
        }
        if (bytes.Length == 0)
            return ClientProfileDepthResult.Fail("Document content cannot be empty.");

        // File size limit: 10 MB
        const long maxFileSizeBytes = 10 * 1024 * 1024;
        if (bytes.Length > maxFileSizeBytes)
            return ClientProfileDepthResult.Fail("Document exceeds maximum allowed size of 10 MB.");

        // File type validation: allowlist of permitted MIME types with magic bytes verification
        var declaredType = string.IsNullOrWhiteSpace(input.ContentType) ? "application/octet-stream" : input.ContentType.Trim().ToLowerInvariant();
        var allowedTypes = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "application/pdf",
            "image/jpeg",
            "image/png",
            "image/gif",
            "application/msword",
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            "application/vnd.ms-excel",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            "text/plain",
            "text/csv"
        };
        if (!allowedTypes.Contains(declaredType))
            return ClientProfileDepthResult.Fail($"Content type '{declaredType}' is not allowed. Permitted types: PDF, JPEG, PNG, GIF, DOC, DOCX, XLS, XLSX, TXT, CSV.");

        // Magic bytes verification for common types
        if (!VerifyMagicBytes(bytes, declaredType))
            return ClientProfileDepthResult.Fail("File content does not match the declared content type.");

        var docType = input.DocumentType.Trim().ToUpperInvariant();
        var existing = await db.ClientDocumentVersions
            .Where(d => d.InstitutionId == scope.InstitutionId && d.ClientId == clientId && d.DocumentType == docType)
            .ToListAsync(cancellationToken);

        var nextVersion = existing.Count == 0 ? 1 : existing.Max(d => d.VersionNumber) + 1;
        foreach (var prior in existing.Where(d => d.IsCurrent))
            prior.IsCurrent = false;

        var now = clock.GetUtcNow();
        var hash = DocumentIntegrity.ComputeSha256(bytes);
        var version = new ClientDocumentVersion
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            ClientId = clientId,
            DocumentType = docType,
            FileName = sanitizedFileName,
            ContentType = declaredType,
            VersionNumber = nextVersion,
            IsCurrent = true,
            Sha256Checksum = hash,
            SizeBytes = bytes.LongLength,
            VerificationStatus = "PENDING",
            Notes = input.Notes?.Trim(),
            UploadedByUserId = scope.UserId,
            UploadedAt = now
        };
        db.ClientDocumentVersions.Add(version);
        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "client-document-uploaded", "success", "client-document-service", now,
            "ClientDocumentVersion", version.Id.ToString(), $"{docType} v{nextVersion} sha256={hash[..12]}"));
        await db.SaveChangesAsync(cancellationToken);
        return ClientProfileDepthResult.Ok(version, 201);
    }

    /// <summary>
    /// Verifies file magic bytes match the declared content type.
    /// </summary>
    private static bool VerifyMagicBytes(byte[] bytes, string contentType)
    {
        if (bytes.Length < 4) return false;

        return contentType.ToLowerInvariant() switch
        {
            "application/pdf" => bytes[0] == 0x25 && bytes[1] == 0x50 && bytes[2] == 0x44 && bytes[3] == 0x46, // %PDF
            "image/jpeg" => bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF, // JPEG
            "image/png" => bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47, // PNG
            "image/gif" => bytes[0] == 0x47 && bytes[1] == 0x49 && bytes[2] == 0x46, // GIF
            "text/plain" or "text/csv" => true, // Text files have no magic bytes
            "application/msword" => bytes[0] == 0xD0 && bytes[1] == 0xCF && bytes[2] == 0x11 && bytes[3] == 0xE0, // OLE
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document" or
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" or
            "application/vnd.ms-excel" => bytes[0] == 0x50 && bytes[1] == 0x4B, // ZIP (OOXML)
            _ => true // Allow types without known magic bytes
        };
    }

    public async Task<ClientProfileDepthResult> VerifyDocumentAsync(
        BranchScope scope, Guid clientId, Guid documentId, VerifyClientDocumentRequest input, CancellationToken cancellationToken)
    {
        var client = await db.Clients.AsNoTracking()
            .SingleOrDefaultAsync(c => c.Id == clientId && c.InstitutionId == scope.InstitutionId, cancellationToken);
        if (client is null) return ClientProfileDepthResult.Fail("Client not found.", 404);
        if (client.BranchId is { } b && !scope.Allows(b))
            return ClientProfileDepthResult.Fail("Client is outside your granted branch scope.", 403);

        var document = await db.ClientDocumentVersions.SingleOrDefaultAsync(
            d => d.Id == documentId && d.ClientId == clientId && d.InstitutionId == scope.InstitutionId, cancellationToken);
        if (document is null) return ClientProfileDepthResult.Fail("Document version not found.", 404);

        var now = clock.GetUtcNow();
        document.VerificationStatus = input.Approved ? "VERIFIED" : "REJECTED";
        document.VerifiedByUserId = scope.UserId;
        document.VerifiedAt = now;
        if (!string.IsNullOrWhiteSpace(input.Notes))
            document.Notes = input.Notes.Trim();

        db.AuditEvents.Add(AuditEvent.Record(
            scope.InstitutionId, scope.UserId, "client-document-verified", "success", "client-document-service", now,
            "ClientDocumentVersion", document.Id.ToString(), document.VerificationStatus));
        await db.SaveChangesAsync(cancellationToken);
        return ClientProfileDepthResult.Ok(document);
    }

    public async Task<(IReadOnlyList<ClientNextOfKin>? Rows, string? Error, int StatusCode)> ListNextOfKinAsync(
        BranchScope scope, Guid clientId, CancellationToken cancellationToken)
    {
        var client = await db.Clients.AsNoTracking()
            .SingleOrDefaultAsync(c => c.Id == clientId && c.InstitutionId == scope.InstitutionId, cancellationToken);
        if (client is null) return (null, "Client not found.", 404);
        if (client.BranchId is { } b && !scope.Allows(b))
            return (null, "Client is outside your granted branch scope.", 403);

        var rows = await db.ClientNextOfKins.AsNoTracking()
            .Where(n => n.InstitutionId == scope.InstitutionId && n.ClientId == clientId && n.IsActive)
            .OrderByDescending(n => n.AllocationPercent)
            .ToListAsync(cancellationToken);
        return (rows, null, 200);
    }

    public async Task<ClientProfileDepthResult> AddNextOfKinAsync(
        BranchScope scope, Guid clientId, AddClientNextOfKinRequest input, CancellationToken cancellationToken)
    {
        var client = await db.Clients.AsNoTracking()
            .SingleOrDefaultAsync(c => c.Id == clientId && c.InstitutionId == scope.InstitutionId, cancellationToken);
        if (client is null) return ClientProfileDepthResult.Fail("Client not found.", 404);
        if (client.BranchId is { } b && !scope.Allows(b))
            return ClientProfileDepthResult.Fail("Client is outside your granted branch scope.", 403);

        if (string.IsNullOrWhiteSpace(input.FullName) || string.IsNullOrWhiteSpace(input.Relationship))
            return ClientProfileDepthResult.Fail("FullName and Relationship are required.");
        if (input.AllocationPercent <= 0 || input.AllocationPercent > 100)
            return ClientProfileDepthResult.Fail("AllocationPercent must be between 0 and 100.");

        var currentTotal = await db.ClientNextOfKins.AsNoTracking()
            .Where(n => n.InstitutionId == scope.InstitutionId && n.ClientId == clientId && n.IsActive)
            .SumAsync(n => n.AllocationPercent, cancellationToken);
        if (currentTotal + input.AllocationPercent > 100m)
            return ClientProfileDepthResult.Fail($"Total next-of-kin allocation would exceed 100% (current: {currentTotal}%).");

        var now = clock.GetUtcNow();
        var record = new ClientNextOfKin
        {
            Id = Guid.NewGuid(),
            InstitutionId = scope.InstitutionId,
            ClientId = clientId,
            FullName = input.FullName.Trim(),
            Relationship = input.Relationship.Trim(),
            Phone = input.Phone?.Trim(),
            NationalId = input.NationalId?.Trim(),
            Address = input.Address?.Trim(),
            AllocationPercent = input.AllocationPercent,
            IsActive = true,
            CreatedAt = now,
            UpdatedAt = now
        };
        db.ClientNextOfKins.Add(record);
        await db.SaveChangesAsync(cancellationToken);
        return ClientProfileDepthResult.Ok(record, 201);
    }

    public async Task<ClientProfileDepthResult> RemoveNextOfKinAsync(
        BranchScope scope, Guid clientId, Guid nokId, CancellationToken cancellationToken)
    {
        var record = await db.ClientNextOfKins.SingleOrDefaultAsync(
            n => n.Id == nokId && n.ClientId == clientId && n.InstitutionId == scope.InstitutionId && n.IsActive,
            cancellationToken);
        if (record is null) return ClientProfileDepthResult.Fail("Next-of-kin record not found.", 404);

        record.IsActive = false;
        record.UpdatedAt = clock.GetUtcNow();
        await db.SaveChangesAsync(cancellationToken);
        return ClientProfileDepthResult.Ok(new { removed = true, id = nokId });
    }
}
