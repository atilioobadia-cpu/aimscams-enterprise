namespace Aimscams.Enterprise.Api.Access;

public sealed class LoanApplicationDocument
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid ApplicationId { get; set; }
    public string DocumentType { get; set; } = "";
    public string FileName { get; set; } = "";
    public string? Comments { get; set; }
    public byte[]? FileData { get; set; }
    public string? ContentType { get; set; }
    public DateTimeOffset UploadedAt { get; set; } = DateTimeOffset.UtcNow;
    public int Version { get; set; } = 1;
    public string? Sha256 { get; set; }
}

public sealed class LoanApplicationNote
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid ApplicationId { get; set; }
    public string AuthorName { get; set; } = "";
    public string Note { get; set; } = "";
    public DateTimeOffset CreatedAt { get; set; } = DateTimeOffset.UtcNow;
}

public sealed class LoanApplicationStageHistory
{
    public Guid Id { get; set; }
    public Guid InstitutionId { get; set; }
    public Guid ApplicationId { get; set; }
    public string Stage { get; set; } = "";
    public string Decision { get; set; } = "";
    public string? Note { get; set; }
    public int? Score { get; set; }
    public string ActorName { get; set; } = "";
    public DateTimeOffset OccurredAt { get; set; } = DateTimeOffset.UtcNow;
}
