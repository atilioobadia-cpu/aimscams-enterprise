using Aimscams.Enterprise.Api.Auditing;
using Aimscams.Enterprise.Api.Security;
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

        if ((input.ContentBase64?.Length ?? 0) > UploadSecurityValidator.MaxBase64Length)
            return ClientProfileDepthResult.Fail("Document exceeds maximum allowed size of 10 MB.", 413);

        byte[] bytes;
        try
        {
            bytes = Convert.FromBase64String(input.ContentBase64 ?? "");
        }
        catch (FormatException)
        {
            return ClientProfileDepthResult.Fail("ContentBase64 is not valid base64.");
        }

        var validation = UploadSecurityValidator.ValidateDocument(input.FileName, input.ContentType, bytes);
        if (!validation.Success)
            return ClientProfileDepthResult.Fail(validation.Error ?? "Invalid document.", validation.StatusCode);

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
            FileName = validation.SanitizedFileName,
            ContentType = validation.CanonicalContentType,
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
