namespace Aimscams.Enterprise.Api.Access;

/// <summary>
/// Versioned KYC/profile document for a client with SHA-256 tamper evidence
/// and explicit current-version tracking.
/// </summary>
public sealed class ClientDocumentVersion
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid ClientId { get; set; }
    public string DocumentType { get; set; } = ""; // NIDA | TIN | PASSPORT | PHOTO | SIGNATURE | OTHER
    public string FileName { get; set; } = "";
    public string ContentType { get; set; } = "application/octet-stream";
    public int VersionNumber { get; set; }
    public bool IsCurrent { get; set; } = true;
    public string Sha256Checksum { get; set; } = "";
    public long SizeBytes { get; set; }
    public string? StoragePath { get; set; }
    public string VerificationStatus { get; set; } = "PENDING"; // PENDING | VERIFIED | REJECTED
    public Guid? VerifiedByUserId { get; set; }
    public DateTimeOffset? VerifiedAt { get; set; }
    public string? Notes { get; set; }
    public Guid UploadedByUserId { get; set; }
    public DateTimeOffset UploadedAt { get; set; } = DateTimeOffset.UtcNow;
}

/// <summary>
/// Beneficiary / next-of-kin record for a member. Total allocation across active
/// records for a client must not exceed 100%.
/// </summary>
public sealed class ClientNextOfKin
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid ClientId { get; set; }
    public string FullName { get; set; } = "";
    public string Relationship { get; set; } = "";
    public string? Phone { get; set; }
    public string? NationalId { get; set; }
    public string? Address { get; set; }
    public decimal AllocationPercent { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
    public DateTimeOffset UpdatedAt { get; set; } = DateTimeOffset.UtcNow;
}

/// <summary>
/// Audit batch record for Tanzania Credit Reference Bureau (CRB) submissions.
/// </summary>
public sealed class CrbExportBatch
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public DateOnly AsOfDate { get; set; }
    public string Format { get; set; } = "JSON"; // JSON | CSV
    public int RecordCount { get; set; }
    public string Sha256Checksum { get; set; } = "";
    public Guid GeneratedByUserId { get; set; }
    public DateTimeOffset GeneratedAt { get; set; } = DateTimeOffset.UtcNow;
}
